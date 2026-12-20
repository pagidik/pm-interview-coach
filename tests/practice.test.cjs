'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../practice-core.js');
const bank = require('../questions.js');
const day = 86400000;
const now = Date.UTC(2026, 5, 15);
const review = (id = 'ps1', overrides = {}) => ({
  id, date: now, times: [80, 49], checks: [false, false, false],
  notes: ['', ''], limit: 120, next: '', ...overrides
});
const restore = value => P.parse(JSON.stringify(value), bank);

test('the original 20 draft IDs each have a specific follow-up and three checks', () => {
  assert.deepEqual(bank.map(q => q.id),
    ['ps', 'ta', 'bl', 'sm'].flatMap(prefix => [1,2,3,4,5].map(n => prefix + n)));
  for (const key of ['question', 'probe', 'criterion', 'title']) {
    assert.equal(new Set(bank.map(q => q[key])).size, bank.length);
  }
  for (const q of bank) {
    assert.equal(P.checklist(q).length, 3);
    assert.ok(P.checklist(q).every(label => label.length > 8));
  }
});

test('a delayed clock uses elapsed time, pauses once and stops at zero', () => {
  let stamp = 100;
  const clock = P.clock(60, () => stamp);
  stamp += 45990;
  assert.equal(P.format(clock.left()/1000), '0:15');
  clock.pause();
  stamp += 5000;
  clock.pause();
  stamp += 60000;
  assert.equal(clock.left(), 14010);
  clock.resume();
  stamp += 900;
  clock.resume();
  assert.equal(clock.left(), 13110);
  stamp += 600000;
  assert.equal(clock.left(), 0);
  assert.equal(clock.elapsed(), 60);
  assert.equal(P.format(-1), '0:00');
  assert.equal(P.format(120), '2:00');
});

test('self-review selects one, three or seven days', () => {
  [1,1,3,7].forEach((days, count) => {
    const checks = [0,1,2].map(n => n < count);
    assert.equal(P.dueAt(review('ps1', {checks})), now + day * days);
  });
});

test('the oldest overdue review comes first, ahead of a new question', () => {
  const history = [review('ps3'), review('ps2', {date: now - day}), review('ta1', { date: now - 3*day })];
  const items = P.queue(bank, history, now);
  assert.deepEqual(items.slice(0,3).map(e => e.question.id), ['ta1','ps2','ps1']);
  assert.deepEqual(items.slice(0,3).map(e => e.group), ['due','due','new']);
  assert.equal(items.at(-1).group, 'later');
});

test('a successful retry supersedes the old date for that question', () => {
  const history = restore([review('ps1', {date: now - 10*day}), review('ps1', {checks:[true,true,true]})]);
  const order = P.queue(bank, history, now);
  assert.equal(order[0].question.id, 'ps2');
  assert.equal(order.at(-1).due, now + 7*day);
  assert.equal(order.filter(e => e.question.id === 'ps1').length, 1);
});

test('history whitelists review fields and limits records', () => {
  const entries = Array.from({length: P.maxReviews + 5}, (_,i) => review('ps1', {
    date: now + i, notes: ['a & b', 'c'], audio: 'temporary', profile: 'sample'
  }));
  const restored = restore(entries);
  assert.equal(restored.length, P.maxReviews);
  assert.equal(restored[0].date, entries.at(-1).date);
  assert.deepEqual(restored[0].notes, ['a & b', 'c']);
  assert.equal('audio' in restored[0], false);
  assert.equal('profile' in restored[0], false);
});

test('invalid stored content cannot masquerade as a completed round', () => {
  assert.deepEqual(P.parse(null, bank), []);
  assert.throws(() => P.parse('{', bank));
  for (const data of [{id:'unknown'}, {times:[1,61]}, {limit:2}, {notes:['one']},
    {notes:['x'.repeat(3001),'']}, {date:-2}, {checks:[1,2,3]}, {next:null}]) {
    assert.throws(() => restore([review('ps1', data)]));
  }
});

test('progress is portable without personal text or settings by default', () => {
  const full = review('ps1', { next: 'private goal', notes: ['private answer', 'private follow-up'] });
  const sample = [{ ...full, profile: 'example', audio: 'blob:example', apiKey: 'example' }];
  const raw = P.exportHistory(sample, bank);
  assert.doesNotMatch(raw, /private|example|profile|audio|apiKey/);
  const imported = P.mergeHistory([], raw, bank);
  assert.equal(imported.added, 1);
  assert.equal(imported.hasText, false);
  assert.deepEqual(imported.reviews, [review()]);
  const withNotes = P.mergeHistory([], P.exportHistory(sample, bank, true), bank);
  assert.equal(withNotes.hasText, true);
  assert.deepEqual(withNotes.reviews, [full]);
});

test('merging retains local text, skips duplicates, and orders by date', () => {
  const local = [review('ps1', { next: 'keep this' })];
  const newer = review('bl2', {date: now + day});
  const older = review('ta1', {date: now - day});
  const raw = P.exportHistory([review(), newer, newer, older], bank);
  const merged = P.mergeHistory(local, raw, bank);
  assert.equal(merged.added, 2);
  assert.deepEqual(merged.reviews, [newer, local[0], older]);
  assert.equal(P.mergeHistory(merged.reviews, raw, bank).added, 0);
  assert.deepEqual(local, [review('ps1', { next: 'keep this' })]);
});

test('broken or oversized backups never evict existing reviews', () => {
  const local = [review('ta1')];
  const doc = JSON.parse(P.exportHistory([review()], bank));
  for (const invalid of ['{}', '{', 'null', JSON.stringify({...doc, format:'v0'}),
    JSON.stringify({...doc, reviews:[review(), review('fake')]}),
    JSON.stringify({...doc, reviews:Array(P.maxReviews+1).fill(review())})]) {
    assert.throws(() => P.mergeHistory(local, invalid, bank));
  }
  const large = Array.from({ length: P.maxReviews }, (_,i) => review('ps1', {date:now+i}));
  assert.throws(() => P.mergeHistory(local, P.exportHistory(large, bank), bank), RangeError);
  assert.deepEqual(local, [review('ta1')]);
});

test('equal scores can hide a new strength and a missed check', () => {
  const before = review('ps1', { date: now - day, checks: [true, true, false] });
  const after = review('ps1', { checks: [true, false, true] });
  assert.equal(P.score(before), P.score(after));
  assert.deepEqual(P.compareChecks(after, [after, before]), {
    date: before.date, changes: ['kept', 'dropped', 'added']
  });
});

test('only the closest older attempt on this question counts', () => {
  const current = review();
  const closest = review('ps1', { date: now - day, checks: [true, false, false] });
  const unrelated = [
    review('ta1', { date: now - 10, checks: [true, true, true] }),
    review('ps1', { date: now + 2, checks: [true, true, true] }),
    current
  ];
  assert.equal(P.compareChecks(current, unrelated), null);
  assert.deepEqual(P.compareChecks(current, [
    review('ps1', { date: now - 2 * day }), ...unrelated, closest
  ]), { date: closest.date, changes: ['dropped', 'missed', 'missed'] });
});

test('comparisons adapt after import or deletion without storing extra personal data', () => {
  const first = review('ps1', { date: now - day, notes: ['Example', 'Details'] });
  const last = review('ps1', { checks: [true, true, false] });
  const merged = P.mergeHistory([last], P.exportHistory([first], bank, true), bank);
  const delta = P.compareChecks(last, merged.reviews);
  assert.deepEqual(delta, { date: first.date, changes: ['added', 'added', 'missed'] });
  const afterDeletion = merged.reviews.filter(r => r.date !== first.date);
  assert.equal(P.compareChecks(last, afterDeletion), null);
  assert.equal(P.exportHistory(merged.reviews, bank).includes('Example'), false);
});
