'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const { key, maxReviews, score, dueAt, format, checklist } = Practice;
  const questionFor = id => QUESTIONS.find(q => q.id === id);
  const canRecord = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const dateLabel = value => new Date(value).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric'
  });
  function text(tag, value, className = '') {
    const el = document.createElement(tag);
    el.textContent = value;
    el.className = className;
    return el;
  }
  function action(label, onClick, className = 'text-btn') {
    const button = text('button', label, className);
    button.addEventListener('click', onClick);
    return button;
  }

  let storageOK = true;
  let reviews = [];
  let question;
  let phase = 'ready';
  let turn = 0;
  let limit = 120;
  let timer;
  let interval;
  let activeRecording;
  let request = 0;
  let rounds = [];
  let saved = null;
  let abandoned = false;

  function warnStorage() {
    storageOK = false;
    $('storageWarning').hidden = false;
    $('storageWarning').textContent = 'History is unavailable or full. New changes last only in this tab. Print your review to keep a copy.';
  }
  function readHistory() {
    if (!storageOK) return;
    try { reviews = Practice.parse(localStorage.getItem(key), QUESTIONS); }
    catch { warnStorage(); }
    $('count').textContent = reviews.length;
  }
  function writeHistory(list) {
    reviews = list.slice(0, maxReviews);
    $('count').textContent = reviews.length;
    if (!storageOK) return;
    try {
      if (reviews.length) localStorage.setItem(key, JSON.stringify(reviews));
      else localStorage.removeItem(key);
    } catch { warnStorage(); }
  }
  const queue = () => Practice.queue(QUESTIONS, reviews, Date.now());
  const previous = () => reviews.find(item => item.id === question.id);
  const seconds = () => turn === 0 ? limit : 60;
  const dirty = () => !saved && (turn > 0 || phase !== 'ready' || $('notes').value.trim() !== '');
  const hasAudio = () => rounds.some(r => r.url);
  function confirmExit() {
    if (!dirty() && !hasAudio()) return true;
    return window.confirm('Leave this rehearsal? Unsaved notes and in-memory recordings will be discarded.');
  }

  function drawTime() {
    const left = timer ? timer.left() : seconds() * 1000;
    const finalSeconds = left <= 10000 && phase !== 'ready';
    $('arc').setAttribute('stroke-dashoffset', String(1 - left / (seconds() * 1000)));
    $('time').textContent = format(left / 1000);
    $('timeLabel').textContent = phase === 'paused' ? 'paused' : 'remaining';
    document.querySelector('.dial').classList.toggle('low', finalSeconds);
  }
  function setStep(current) {
    document.querySelectorAll('#steps li').forEach((li, i) => {
      li.classList.toggle('complete', i < current);
      if (i === current) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
  }
  function message(value = '') {
    $('notice').textContent = value;
    $('notice').hidden = !value;
  }
  function controls() {
    const ready = phase === 'ready';
    const speaking = phase === 'speaking';
    const paused = phase === 'paused';
    const waiting = phase === 'requesting';
    const recording = Boolean(activeRecording);
    $('state').textContent = ({
      ready: 'Ready', requesting: 'Allow microphone', speaking: recording ? 'Recording' : 'In progress',
      paused: 'Paused', stopping: 'Finishing'
    })[phase] || '';
    $('state').classList.toggle('recording', recording && speaking);
    $('round').textContent = turn ? 'Follow-up' : 'Answer time';
    $('presets').hidden = !ready || turn !== 0;
    document.querySelectorAll('[data-seconds]').forEach(el => {
      el.setAttribute('aria-pressed', String(+el.dataset.seconds === limit));
    });
    $('choose').hidden = !ready || turn !== 0;
    $('start').hidden = !ready;
    $('start').textContent = turn ? 'Start follow-up' : 'Start answer';
    $('pause').hidden = !(speaking || paused);
    $('pause').textContent = paused ? 'Resume' : 'Pause';
    $('end').hidden = !(speaking || paused);
    $('end').textContent = turn ? 'Review answers' : 'Finish answer';
    $('cancel').hidden = !waiting;
    $('history').disabled = !ready || turn === 1;
    $('reset').hidden = !turn && ready && !$('notes').value;
    $('micLabel').hidden = !canRecord || !ready;
    $('micHelp').textContent = waiting ? 'The timer starts after permission is granted.' :
      ready && !canRecord ? 'Recording is unavailable in this browser. You can still speak aloud or type.' :
      ready && $('mic').checked ? 'Audio stays in this tab until you leave. Download it at review.' :
      recording && paused ? 'Recording paused. The microphone is still connected.' :
      recording ? 'Recording in this tab. Finish the round to release the microphone.' :
      'Microphone off. Speak aloud or type.';
    drawTime();
  }

  function showPreviousGoal() {
    const last = previous();
    $('previous').hidden = !turn && !last?.next;
    $('previous').textContent = turn ? 'Earlier question · ' + question.question : 'Last time · ' + (last?.next || '');
  }

  function showTurn() {
    timer = null;
    phase = 'ready';
    $('notes').value = '';
    $('category').textContent = question.catLabel;
    $('prompt').textContent = turn ? question.probe : question.question;
    $('hint').open = false;
    $('hint').hidden = turn === 1;
    $('hintText').textContent = question.hint;
    showPreviousGoal();
    $('explain').textContent = turn ?
      'Your first answer is complete. You have one minute for the follow-up.' :
      'A one-minute follow-up comes next. No API key needed.';
    message();
    setStep(turn);
    controls();
  }
  function changeQuestion(q, initial = false) {
    if (!initial && !confirmExit()) return;
    release();
    if ($('picker').open) $('picker').close();
    question = q;
    if (!initial) {
      // Some browsers disallow replacing a file URL. Selection still works.
      try { history.replaceState(null, '', '?q=' + q.id); } catch { /* local file */ }
    }
    turn = 0;
    rounds = [];
    saved = null;
    $('session').hidden = false;
    $('review').hidden = true;
    $('takes').replaceChildren();
    $('include').checked = false;
    $('improve').value = '';
    $('mic').checked = false;
    showTurn();
    if (!initial) focusPrompt();
  }
  function focusPrompt() {
    $('prompt').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  // No recorder, stream or audio data is written to storage. The generation
  // number invalidates late permission responses after a cancel or navigation.
  function stopTracks(stream) {
    stream?.getTracks().forEach(track => track.stop());
  }
  function release() {
    ++request;
    clearInterval(interval);
    if (activeRecording) {
      const { recorder, stream } = activeRecording;
      activeRecording = null;
      if (recorder.state !== 'inactive') recorder.stop();
      stopTracks(stream);
    }
    for (const r of rounds) if (r.url) URL.revokeObjectURL(r.url);
  }
  function record(stream) {
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    let failed = false;
    const done = new Promise(resolve => {
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onerror = () => { failed = true; };
      recorder.onstop = () => {
        stopTracks(stream);
        if (activeRecording?.recorder === recorder) {
          // The device stopped on its own. The timer and written notes still work.
          activeRecording = null;
          controls();
          message('The microphone disconnected. Continue without audio.');
        }
        resolve(!failed && chunks.length ? new Blob(chunks, { type: recorder.mimeType || chunks[0].type }) : null);
      };
    });
    recorder.start();
    return { recorder, stream, done };
  }
  async function start() {
    if (phase !== 'ready') return;
    message();
    const id = ++request;
    if ($('mic').checked && canRecord) {
      phase = 'requesting';
      controls();
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (id !== request) { stopTracks(stream); return; }
        activeRecording = record(stream);
      } catch {
        stopTracks(stream);
        if (id !== request) return;
        $('mic').checked = false;
        phase = 'ready';
        controls();
        message('Microphone unavailable. Start again without recording, or check your browser permissions.');
        $('start').focus();
        return;
      }
    }
    phase = 'speaking';
    timer = Practice.clock(seconds(), () => performance.now());
    controls();
    interval = setInterval(tick, 150);
    $('pause').focus({ preventScroll: true });
  }
  function tick() {
    if (phase !== 'speaking') return;
    drawTime();
    if (timer.left() <= 0) void finish();
  }
  function pause() {
    if (phase === 'speaking') {
      if (timer.left() === 0) { void finish(); return; }
      timer.pause();
      if (activeRecording?.recorder.state === 'recording') activeRecording.recorder.pause();
      phase = 'paused';
    } else if (phase === 'paused') {
      if (activeRecording?.recorder.state === 'paused') activeRecording.recorder.resume();
      timer.resume();
      phase = 'speaking';
    }
    controls();
  }
  async function finish() {
    if (phase !== 'speaking' && phase !== 'paused') return;
    clearInterval(interval);
    phase = 'stopping';
    timer.pause();
    const id = request;
    const entry = { time: timer.elapsed(), notes: $('notes').value.trim() };
    const capture = activeRecording;
    activeRecording = null;
    controls();
    if (capture) {
      if (capture.recorder.state !== 'inactive') capture.recorder.stop();
      stopTracks(capture.stream);
      const blob = await capture.done;
      if (id !== request) return;
      if (blob) {
        entry.url = URL.createObjectURL(blob);
        entry.extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
      } else entry.failed = true;
    }
    rounds.push(entry);
    ++turn;
    if (turn === 1) {
      showTurn();
      focusPrompt();
    } else showReview();
  }

  function describeReview(r, fullDate = false) {
    const when = fullDate ? new Date(r.date).toLocaleString() : dateLabel(r.date);
    return when + ' · ' + score(r) + '/3 checked · ' + format(r.times[0]) +
      ' answer · ' + format(r.times[1]) + ' follow-up';
  }

  const changeLabels = {
    added: 'Newly checked',
    kept: 'Checked both times',
    dropped: 'To revisit',
    missed: 'Unchecked both times'
  };

  function changeTag(change) {
    return text('small', changeLabels[change], 'change ' + change);
  }

  function changeSummary(delta) {
    const gained = delta.changes.filter(change => change === 'added').length;
    const lost = delta.changes.filter(change => change === 'dropped').length;
    if (!gained && !lost) return 'Same checklist as last time';
    const parts = [];
    if (gained === lost) parts.push('Same total');
    if (gained) parts.push(gained + ' newly checked');
    if (lost) parts.push(lost + ' to revisit');
    return parts.join(' · ');
  }

  // Recompute after a history change without resetting an answer in progress.
  function refreshComparison() {
    if (phase !== 'review') return;
    const delta = saved ? Practice.compareChecks(saved, reviews) : null;
    const last = saved ? delta && reviews.find(r => r.id === saved.id && r.date === delta.date) : previous();
    $('comparison').replaceChildren();
    $('comparison').hidden = !last;
    if (last) {
      $('comparison').append(text('h3', 'Previous attempt'), text('p', describeReview(last)));
      if (last.next) $('comparison').append(text('p', 'Your goal · ' + last.next, 'essay'));
      if (last.notes.some(Boolean)) {
        const details = document.createElement('details');
        details.append(text('summary', 'Compare written notes'));
        last.notes.forEach((note, i) => {
          if (note) details.append(text('p', (i ? 'Follow-up · ' : 'Answer · ') + note, 'essay'));
        });
        $('comparison').append(details);
      }
    }

    $('checklist').querySelector('legend').textContent = delta ? 'Since your last attempt' : 'What did you cover?';
    $('checklist').querySelectorAll('label > span').forEach((copy, i) => {
      copy.querySelector('small')?.remove();
      if (delta) copy.append(changeTag(delta.changes[i]));
      else if (last && !last.checks[i]) copy.append(text('small', ' · Missed last time', 'muted'));
    });
    if (!saved) return;
    const present = reviews.some(r => r.id === saved.id && r.date === saved.date);
    if (!present) {
      $('receipt').replaceChildren(text('h3', 'Removed from history'));
      return;
    }
    const before = last ? score(last) + '/3 last time → ' : '';
    $('receipt').replaceChildren(
      text('h3', storageOK ? 'Saved in this browser' : 'Kept for this tab only'),
      text('p', before + score(saved) + '/3 checked. Review again on ' + dateLabel(dueAt(saved)) + '.')
    );
    if (delta) $('receipt').append(text('p', changeSummary(delta), 'change-summary'));
  }

  function showReview() {
    readHistory();
    phase = 'review';
    $('history').disabled = false;
    $('session').hidden = true;
    $('review').hidden = false;
    $('reviewCategory').textContent = question.catLabel + ' / ' + question.title;
    $('reviewTitle').textContent = 'How did it go?';
    setStep(2);
    $('explain').textContent = 'Review your own answers. Nothing is scored automatically.';
    $('takes').replaceChildren();
    for (const [i, entry] of rounds.entries()) {
      const take = document.createElement('section');
      take.className = 'take';
      const meta = text('div', '', 'between');
      meta.append(text('span', i ? 'Follow-up' : 'Answer'),
        text('span', format(entry.time) + ' of ' + format(i ? 60 : limit)));
      take.append(meta, text('p', i ? question.probe : question.question));
      if (entry.notes) take.append(text('p', entry.notes, 'essay'));
      if (entry.failed) take.append(text('span', 'No audio was captured for this round.', 'muted'));
      if (entry.url) {
        const audio = document.createElement('audio');
        audio.controls = true;
        audio.src = entry.url;
        audio.setAttribute('aria-label', i ? 'Play follow-up' : 'Play answer');
        const link = text('a', 'Download ' + (i ? 'follow-up' : 'answer'));
        link.href = entry.url;
        link.download = question.id + (i ? '-follow-up.' : '-answer.') + entry.extension;
        take.append(audio, link);
      }
      $('takes').append(take);
    }
    $('audioTip').hidden = !hasAudio();
    $('includeLabel').hidden = !rounds.some(r => r.notes);
    const checks = $('checklist');
    checks.disabled = false;
    checks.replaceChildren(text('legend', 'What did you cover?'));
    checklist(question).forEach(criterion => {
      const label = text('label', '', 'inline');
      const input = document.createElement('input');
      input.type = 'checkbox';
      label.append(input, text('span', criterion));
      checks.append(label);
    });
    refreshComparison();
    $('improve').closest('.scratch').hidden = false;
    $('improve').readOnly = false;
    $('save').hidden = $('saveHelp').hidden = false;
    $('next').hidden = $('receipt').hidden = true;
    $('reviewTitle').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function save() {
    if (phase !== 'review' || saved) return;
    readHistory();
    const entry = {
      id: question.id, date: Date.now(), limit,
      times: rounds.map(r => r.time),
      notes: rounds.map(r => $('include').checked ? r.notes : ''),
      next: $('improve').value.trim(),
      checks: Array.from($('checklist').querySelectorAll('input'), el => el.checked)
    };
    writeHistory([entry, ...reviews]);
    saved = entry;
    $('improve').closest('.scratch').hidden = !entry.next;
    $('checklist').disabled = true;
    $('improve').readOnly = true;
    $('save').hidden = $('saveHelp').hidden = $('includeLabel').hidden = true;
    $('receipt').hidden = $('next').hidden = false;
    refreshComparison();
    $('explain').textContent = 'Next question prioritizes due reviews, then questions you have not tried.';
    $('reset').hidden = true;
    $('next').focus({ preventScroll: true });
  }

  function renderPicker() {
    const rows = $('rows');
    const category = $('categoryFilter').value;
    rows.replaceChildren();
    for (const {question:q, group, due} of queue()) {
      if (category !== 'all' && category !== q.cat) continue;
      const row = text('div', '', 'row');
      const status = group === 'new' ? 'New' : group === 'due' ? 'Due now' : 'Review ' + dateLabel(due);
      row.append(text('span', q.catLabel + ' · ' + status, 'muted'),
        action(q.title, () => changeQuestion(q)), text('p', q.question, 'essay'));
      rows.append(row);
    }
  }
  function renderHistory() {
    $('exportReviews').disabled = reviews.length === 0;
    const rows = $('rows');
    rows.replaceChildren();
    if (reviews.length === 0) {
      rows.append(text('p', 'No saved rehearsals yet. Finish both rounds and save your review.', 'row'));
      return;
    }
    for (const item of reviews) {
      const q = questionFor(item.id);
      const row = text('article', '', 'row');
      row.append(text('h3', q.title), text('span', describeReview(item, true), 'muted'));
      const delta = Practice.compareChecks(item, reviews);
      if (delta) row.append(text('p', changeSummary(delta), 'change-summary'));
      const details = document.createElement('details');
      details.append(text('summary', 'Review details'), text('p', q.question));
      if (item.notes[0]) details.append(text('p', item.notes[0], 'essay'));
      details.append(text('p', q.probe));
      if (item.notes[1]) details.append(text('p', item.notes[1], 'essay'));
      if (delta) {
        const date = new Date(delta.date).toLocaleString();
        details.append(text('h4', 'Compared with ' + date));
      }
      checklist(q).forEach((label, i) => {
        if (!delta) {
          details.append(text('p', (item.checks[i] ? 'Checked · ' : 'Unchecked · ') + label));
          return;
        }
        const line = text('p', label, 'check-line');
        line.append(changeTag(delta.changes[i]));
        details.append(line);
      });
      if (item.next) row.append(text('p', 'Next time · ' + item.next, 'essay'));
      const buttons = text('div', '', 'between');
      const remove = action('Delete', () => {
        if (!confirm('Delete this saved review?')) return;
        readHistory();
        writeHistory(reviews.filter(r => r.date !== item.date || r.id !== item.id));
        renderHistory();
        $('closePanel').focus({preventScroll: true});
      });
      remove.setAttribute('aria-label', 'Delete review for ' + q.title);
      buttons.append(action('Practice again', () => changeQuestion(q)), remove);
      row.append(details, buttons);
      rows.append(row);
    }
  }
  function downloadHistory() {
    readHistory();
    if (!reviews.length) { renderHistory(); return; }
    const withText = $('withText').checked;
    const data = Practice.exportHistory(reviews, QUESTIONS, withText);
    const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'interview-' + (withText ? 'with-notes' : 'progress') + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    // Let the browser start reading before the URL is invalidated.
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $('withText').checked = false;
    $('transferStatus').textContent = withText ?
      'Export includes any saved text. Keep the file private.' :
      'Export excludes your scratchpads and goals.';
  }

  async function importHistory() {
    const input = $('reviewFile');
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const status = $('transferStatus');
    if (file.size > Practice.fileLimit) {
      status.textContent = 'Choose a progress file under 4 MB. Nothing changed.';
      return;
    }
    $('importReviews').disabled = true;
    status.textContent = 'Checking progress file…';
    try {
      const raw = await file.text();
      if (!$('picker').open || $('transfer').hidden || !$('transfer').open) return;
      readHistory();
      const result = Practice.mergeHistory(reviews, raw, QUESTIONS);
      if (!result.added) {
        status.textContent = 'No new reviews in this file. Nothing changed.';
        return;
      }
      const amount = result.added === 1 ? '1 review' : result.added + ' reviews';
      const detail = result.hasText ? ' This file includes saved text.' : '';
      if (!confirm('Import ' + amount + '?' + detail + ' Existing reviews will be kept.')) {
        status.textContent = 'Import cancelled. Nothing changed.';
        return;
      }
      writeHistory(result.reviews);
      renderHistory();
      status.textContent = 'Added ' + amount + (storageOK ? ' to this browser.' : ' for this tab only.');
    } catch (error) {
      status.textContent = error instanceof RangeError ?
        'Together these exceed ' + maxReviews + ' reviews. Nothing changed.' :
        'Choose a valid PM Interview Coach progress file. Nothing changed.';
    } finally {
      $('importReviews').disabled = false;
    }
  }

  function panel(history) {
    readHistory();
    $('filters').hidden = history;
    $('transfer').hidden = !history;
    $('transfer').open = false;
    $('withText').checked = false;
    $('transferStatus').textContent = '';
    $('panelTitle').textContent = history ? 'Rehearsal history' : 'Choose a question';
    $('panelDescription').textContent = history ?
      'The latest ' + maxReviews + ' reviews stay in this browser. No recordings are stored.' :
      'Due first, then new questions. Check 0–1 items to repeat in one day, 2 in three days or all 3 in a week.';
    if (history) renderHistory();
    else {
      $('categoryFilter').value = 'all';
      renderPicker();
    }
    $('picker').showModal();
    $('picker').scrollTop = 0;
  }

  document.querySelectorAll('[data-seconds]').forEach(el => {
    el.addEventListener('click', () => {
      limit = Number(el.dataset.seconds);
      controls();
    });
  });
  $('mic').addEventListener('change', controls);
  $('notes').addEventListener('input', () => {
    if (phase === 'ready' && !turn) $('reset').hidden = !$('notes').value;
  });
  $('start').addEventListener('click', start);
  $('cancel').addEventListener('click', () => {
    ++request;
    phase = 'ready';
    $('mic').checked = false;
    controls();
    $('start').focus();
  });
  $('end').addEventListener('click', finish);
  $('pause').addEventListener('click', pause);
  $('reset').addEventListener('click', () => changeQuestion(question));
  $('retry').addEventListener('click', () => changeQuestion(question));
  $('save').addEventListener('click', save);
  $('next').addEventListener('click', () => changeQuestion(queue().find(e => e.question.id !== question.id).question));
  $('history').addEventListener('click', () => panel(true));
  $('exportReviews').addEventListener('click', downloadHistory);
  $('importReviews').addEventListener('click', () => $('reviewFile').click());
  $('reviewFile').addEventListener('change', importHistory);
  $('choose').addEventListener('click', () => panel(false));
  $('categoryFilter').addEventListener('change', renderPicker);
  $('closePanel').addEventListener('click', () => $('picker').close());
  $('picker').addEventListener('close', () => {
    if (phase === 'ready') showPreviousGoal();
    else refreshComparison();
  });
  $('print').addEventListener('click', () => window.print());
  window.addEventListener('beforeprint', () => {
    $('printNext').textContent = $('improve').value ? 'Next time · ' + $('improve').value : '';
  });
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('beforeunload', e => {
    if (dirty() || hasAudio()) { e.preventDefault(); e.returnValue = true; }
  });
  window.addEventListener('pagehide', () => { release(); abandoned = true; });
  window.addEventListener('pageshow', () => {
    if (abandoned) { abandoned = false; readHistory(); changeQuestion(question, true); }
  });
  readHistory();
  const requested = new URLSearchParams(location.search).get('q');
  changeQuestion(questionFor(requested) || queue()[0].question, true);
})();
