// Small, browser-independent rules shared by the practice screen and tests.
const Practice = (() => {
  const day = 86400000;
  const maxReviews = 80;
  const key = 'pmcoach_rehearsals_v1';
  const durations = [60, 120, 240];
  const criteria = {
    product: ['I named one user and the problem they face.', 'I chose an experiment and a success measure.'],
    technical: ['I stated my assumptions in plain language.', 'I compared the costs or risks of two choices.'],
    behavioral: ['I explained my role and a specific action I took.', 'I described the outcome and what I learned.'],
    strategy: ['I explained how I made a choice with limited resources.', 'I named the evidence that would change the decision.']
  };

  function checklist(question) {
    return [...criteria[question.cat], question.criterion];
  }

  function score(review) {
    return review.checks.filter(Boolean).length;
  }

  // A retry can gain one check and lose another with no change to its score.
  // Match by question and time so imports, deletions and interleaved questions
  // never turn an unrelated review into the baseline.
  function compareChecks(current, history) {
    let prior;
    for (const candidate of history) {
      if (candidate.id !== current.id || candidate.date >= current.date) continue;
      if (!prior || candidate.date > prior.date) prior = candidate;
    }
    if (!prior) return null;
    const changes = current.checks.map((checked, i) => {
      if (prior.checks[i]) return checked ? 'kept' : 'dropped';
      return checked ? 'added' : 'missed';
    });
    return { date: prior.date, changes };
  }

  function dueAt(review) {
    return review.date + [1, 1, 3, 7][score(review)] * day;
  }

  // Review overdue questions first, then unseen questions. An older attempt
  // must never make an already retried question immediately due again.
  function queue(questions, history, now) {
    const latest = new Map();
    for (const entry of history) {
      if (!latest.has(entry.id)) latest.set(entry.id, entry);
    }
    return questions.map(question => {
      const previous = latest.get(question.id);
      const due = previous ? dueAt(previous) : null;
      const group = due === null ? 'new' : due <= now ? 'due' : 'later';
      return { question, previous, due, group };
    }).sort((a, b) => (a.due ?? now) - (b.due ?? now) ||
      Number(b.group === 'due') - Number(a.group === 'due'));
  }

  function format(seconds) {
    const value = Math.max(0, Math.ceil(seconds));
    return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
  }

  // Compare absolute timestamps so a slow background tab cannot gain time.
  function clock(duration, now) {
    let remaining = duration * 1000;
    let start = now();
    function left() {
      return Math.max(0, remaining - (start === null ? 0 : Math.max(0, now() - start)));
    }
    return {
      left,
      elapsed: () => Math.min(duration, Math.ceil(duration - left() / 1000)),
      pause() { remaining = left(); start = null; },
      resume() { if (start === null) start = now(); }
    };
  }

  // Only keep fields belonging to a review. In particular, recording URLs
  // and the separate question bank's profile never belong in this store.
  function validate(items, questions) {
    if (!Array.isArray(items)) throw new Error('Invalid review history');
    const ids = new Set(questions.map(q => q.id));
    const pair = (v, valid) => Array.isArray(v) && v.length === 2 && v.every(valid);
    return items.map(item => {
      if (!item || !ids.has(item.id) ||
          !Number.isSafeInteger(item.date) || item.date < 0 || item.date > 8640000000000000 - 7 * day ||
          !durations.includes(item.limit) ||
          !pair(item.times, (n,i) => Number.isInteger(n) && n >= 0 && n <= (i === 0 ? item.limit : 60)) ||
          !Array.isArray(item.checks) || item.checks.length !== 3 || !item.checks.every(v => typeof v === 'boolean') ||
          !pair(item.notes, v => typeof v === 'string' && v.length <= 3000) ||
          typeof item.next !== 'string' || item.next.length > 500) {
        throw new Error('Invalid review');
      }
      const { id, date, limit, times, checks, notes, next } = item;
      return { id, date, limit, times, checks, notes, next };
    }).sort((a, b) => b.date - a.date).slice(0, maxReviews);
  }

  function parse(raw, questions) {
    return raw === null ? [] : validate(JSON.parse(raw), questions);
  }

  const fileFormat = 'pmcoach-reviews-v1';
  // Enough for 80 fully escaped pairs of scratchpads and goals.
  const fileLimit = 4 * 1024 * 1024;

  function exportHistory(history, questions, withText = false) {
    const reviews = validate(history, questions).map(review => withText ? review :
      { ...review, next: '', notes: ['', ''] });
    return JSON.stringify({ format: fileFormat, reviews });
  }

  // Never replace an existing review with one from a file, even when
  // the imported version has had its text removed for privacy.
  function mergeHistory(current, raw, questions) {
    if (raw.length > fileLimit) throw new Error('File too large');
    const file = JSON.parse(raw);
    if (file?.format !== fileFormat || !Array.isArray(file.reviews) ||
        file.reviews.length > maxReviews) throw new Error('Invalid progress file');
    const incoming = validate(file.reviews, questions);
    const identity = r => r.id + '/' + r.date;
    const seen = new Set(current.map(identity));
    const additions = incoming.filter(review => {
      if (seen.has(identity(review))) return false;
      seen.add(identity(review));
      return true;
    });
    if (current.length + additions.length > maxReviews) {
      throw new RangeError('Too many reviews to merge');
    }
    return {
      reviews: [...current, ...additions].sort((a, b) => b.date - a.date),
      added: additions.length,
      hasText: additions.some(r => r.next || r.notes.some(Boolean))
    };
  }

  return { key, maxReviews, durations, checklist, score, compareChecks, dueAt, queue, format,
    clock, parse, fileLimit, exportHistory, mergeHistory };
})();

if (typeof module !== 'undefined') module.exports = Practice;
