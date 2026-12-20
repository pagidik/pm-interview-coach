// Optional Playwright checks. Synthetic microphone, ephemeral profile, no remote traffic.
'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const bank = require('../questions.js');

const origin = 'https://coach.test';
const files = new Set(['index.html', 'bank.css', 'practice.html', 'practice.css',
  'questions.js', 'practice-core.js', 'practice.js']);
const output = process.env.COACH_SCREENSHOTS;
const storageKey = 'pmcoach_rehearsals_v1';
const widthOK = () => document.documentElement.scrollWidth <= window.innerWidth;
const fakeKey = 'sample-only';

async function capture(page, name) {
  if (output) await page.screenshot({path: path.join(output, name + '.png'), fullPage: true});
}

async function main() {
  const browser = await chromium.launch({
    channel: process.env.COACH_CHANNEL || undefined,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
           '--disable-background-networking']
  });
  const errors = [];
  const calls = [];
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 850}, serviceWorkers: 'block'});
    page.setDefaultTimeout(7000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', d => d.accept());
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const file = url.pathname.slice(1);
      if (url.origin === origin && files.has(file)) {
        return route.fulfill({path: path.resolve(__dirname, '..', file)});
      }
      if (url.href === 'https://api.anthropic.com/v1/messages') {
        if (request.method() === 'OPTIONS') {
          return route.fulfill({status:204, headers:{
            'access-control-allow-origin': origin, 'access-control-allow-methods':'POST',
            'access-control-allow-headers':'*'
          }});
        }
        assert.equal(request.headers()['x-api-key'], fakeKey);
        calls.push(request.postDataJSON());
        const text = calls.length === 1 ? '**Score: 8/10**\nUse <numbers>.' : '["One?","Two?","Three?"]';
        return route.fulfill({json:{content:[{text}]},headers:{'access-control-allow-origin':origin}});
      }
      errors.push('Unexpected request to ' + url.origin);
      return route.abort();
    });

    const go = file => page.goto(origin + '/' + file);
    const click = id => page.locator('#' + id).click();
    const value = id => page.locator('#' + id).innerText();
    const stored = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), storageKey);

    await go('index.html');
    assert.equal(await page.locator('.q-card').count(), bank.length);
    for (const q of bank) {
      assert.equal(await page.locator('#panel-' + q.id + ' a').getAttribute('href'), 'practice.html?q=' + q.id);
    }
    await page.evaluate(() => localStorage.setItem('pmcoach_v2', JSON.stringify({
      background: 'Fictional bookshop', apiKey:'old-example', done:{ps2:true},
      answers: {ta1:'a < b & c'}, activeQuestion:'ta1', category:'technical'
    })));
    await page.reload();
    assert.equal(await page.locator('#ans-ta1').inputValue(), 'a < b & c');
    assert.equal(await page.locator('.q-card').count(),5);
    await page.locator('#ans-ta1').fill('A written draft & <example>');
    await click('mark-ta1');
    assert.match(await value('progressLabel'), /^2 \/ 20/);
    await page.reload();
    assert.equal(await page.locator('#ans-ta1').inputValue(), 'A written draft & <example>');
    assert.equal(calls.length, 0);
    await page.locator('#panel-ta1 .rehearse').click();
    assert.equal(await value('prompt'), bank[5].question);
    await click('choose');
    await page.selectOption('#categoryFilter', 'behavioral');
    assert.equal(await page.locator('#rows .row').count(), 5);
    await page.locator('#rows button').first().click();
    assert.equal(await value('prompt'), bank[10].question);
    assert.equal(new URL(page.url()).searchParams.get('q'), 'bl1');

    await page.clock.install();
    await page.locator('[data-seconds="60"]').click();
    await click('start');
    await page.clock.fastForward(6200);
    await click('pause');
    const frozen = await value('time');
    await page.clock.fastForward(120000);
    assert.equal(await value('time'), frozen);
    await click('pause');
    await page.fill('#notes', 'Private note stays in this session');
    await page.clock.fastForward(63000);
    await page.waitForFunction(() => document.querySelector('#start').textContent === 'Start follow-up');
    assert.equal(await value('prompt'), bank[10].probe);
    await click('start');
    await page.fill('#notes','A second note');
    await page.clock.fastForward(60000);
    await page.locator('#reviewTitle').waitFor();
    await page.check('#checklist input:first-child >> nth=0');
    await page.fill('#improve', 'Explain what changed.');
    await click('save');
    assert.equal(await page.locator('#checklist .change').count(),0);
    const first = (await stored())[0];
    assert.deepEqual(first.times, [60, 60]);
    assert.deepEqual(first.notes, ['', '']);
    assert.equal(first.next, 'Explain what changed.');
    assert.equal(first.id, 'bl1');
    await capture(page,'review-wide');
    const pdf = await page.pdf({format: 'A4'});
    assert.equal(pdf.subarray(0,4).toString(), '%PDF');
    assert.match(await value('printNext'), /Explain what changed/);
    await click('retry');
    assert.match(await value('previous'), /Explain what changed/);
    await click('start');
    await page.fill('#notes', 'Context first');
    await click('end');
    await click('start');
    await page.fill('#notes','An outcome');
    await click('end');
    assert.match(await value('comparison'), /1\/3 checked/);
    await page.check('#include');
    for (const el of await page.locator('#checklist input').all()) await el.check();
    await click('save');
    assert.match(await value('receipt'), /1\/3 last time.*3\/3 checked/);
    assert.equal(await page.locator('#checklist .change.added').count(),2);
    assert.equal(await page.locator('#checklist .change.kept').count(),1);
    assert.match(await value('receipt'),/2 newly checked/);
    assert.deepEqual((await stored())[0].notes, ['Context first','An outcome']);
    await click('next');
    assert.notEqual(await value('prompt'), bank[10].question);
    await page.reload();
    await click('history');
    assert.equal(await page.locator('#rows .row').count(), 2);
    await page.locator('#transfer summary').click();
    const exportFile = async () => {
      const [file] = await Promise.all([page.waitForEvent('download'), click('exportReviews')]);
      return fs.readFileSync(await file.path(), 'utf8');
    };
    const anonymous = await exportFile();
    assert.doesNotMatch(anonymous, /Context first|Explain what changed|Fictional bookshop|old-example/);
    await page.check('#withText');
    const backup = await exportFile();
    assert.match(backup, /Context first/);
    assert.equal(await page.isChecked('#withText'),false);
    const importFile = async (data, expected) => {
      await page.setInputFiles('#reviewFile', {name:'review.json',mimeType:'application/json',buffer:Buffer.from(data)});
      await page.waitForFunction(s=>document.getElementById('transferStatus').textContent.includes(s),expected);
    };
    await importFile('{"invalid":42}', 'Choose a valid');
    assert.equal((await stored()).length, 2);
    await importFile(anonymous,'No new reviews');
    await page.locator('#rows details summary').first().click();
    assert.match(await value('rows'), /Context first/);
    await page.getByRole('button', {name:/Delete review/}).first().click();
    assert.equal((await stored()).length, 1);
    assert.equal(await page.locator('#rows .change-summary').count(),0);
    await importFile(backup,'Added 1 review');
    assert.equal(await page.locator('#rows .change-summary').count(),1);
    assert.deepEqual((await stored())[0].notes,['Context first','An outcome']);
    assert.equal((await stored()).length, 2);
    await page.getByRole('button', {name:/Delete review/}).first().click();
    await click('closePanel');
    assert.equal(calls.length, 0);
    console.log('PASS bank, existing drafts, selection, timing, expiry, history, retry and deletion');

    await go('index.html');
    await click('cat-behavioral');
    assert.match(await value('rehearsalCount'), /1 of 5 rehearsed/);
    assert.match(await page.locator('#startRehearsal').getAttribute('href'), /q=bl2/);
    await click('cat-technical');
    await click('toggle-ta1');
    console.log('PASS PDF, private export, restore, duplicates and category progress');
    await click('keyBadge');
    assert.equal(await page.inputValue('#userBg'), 'Fictional bookshop');
    await page.fill('#apiKeyInput', fakeKey);
    await page.fill('#modelInput','test-model');
    await page.getByRole('button',{name:'Save settings'}).click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pmcoach_v2')).apiKey), undefined);
    await page.locator('#panel-ta1 .btn-ghost').click();
    await page.locator('#fb-ta1 .score').waitFor();
    assert.match(await value('fb-ta1'), /Use <numbers>/);
    assert.equal(calls[0].model, 'test-model');
    await click('cat-generate');
    await page.fill('#genCompany','Bookshop');
    await page.fill('#genRole','PM');
    await page.locator('#genView .btn-primary').click();
    await page.waitForFunction(()=>document.querySelectorAll('.gen-q-item').length === 3);
    assert.equal(calls.length, 2);
    assert.ok(!JSON.stringify(calls).includes('Context first'));
    await page.reload();
    await click('keyBadge');
    assert.equal(await page.inputValue('#apiKeyInput'),'');
    await page.keyboard.press('Escape');
    console.log('PASS simulated AI calls, settings, session-only key, isolated rehearsal notes');
    // Swap one check for another. The identical total must not hide the change.
    await go('practice.html?q=bl1');
    await page.clock.fastForward(3000);
    for (let turn=0; turn<2; turn++) {
      await click('start');
      await page.clock.fastForward(18000);
      await click('end');
    }
    await page.locator('#checklist input').nth(1).check();
    await click('save');
    assert.match(await value('receipt'), /Same total · 1 newly checked · 1 to revisit/);
    assert.deepEqual(await page.locator('#checklist .change').allTextContents(),
      ['To revisit','Newly checked','Unchecked both times']);
    assert.equal(await page.isVisible('#improve'), false);
    await capture(page,'compared-wide');
    await page.setViewportSize({width:390, height:844});
    await click('history');
    await page.locator('#rows details summary').first().click();
    assert.deepEqual(await page.locator('#rows .change').allTextContents(),
      ['To revisit','Newly checked','Unchecked both times']);
    assert.equal(await page.locator('#rows .row').last().locator('.change').count(),0);
    assert.equal(await page.locator('#picker').evaluate(p=>p.scrollWidth<=p.clientWidth),true);
    if (output) await page.screenshot({path:path.join(output,'compared-mobile.png')});
    await page.setViewportSize({width:320, height:740});
    assert.equal(await page.locator('#picker').evaluate(p=>p.scrollWidth<=p.clientWidth),true);
    await page.getByRole('button', {name:/Delete review/}).last().click();
    assert.equal(await page.locator('#rows .change-summary').count(),0);
    await page.locator('#rows details summary').first().click();
    assert.equal(await page.locator('#rows .change').count(),0);
    await click('closePanel');
    await page.waitForFunction(() => document.querySelector('#comparison').hidden);
    assert.equal(await page.locator('#checklist .change').count(),0);
    assert.doesNotMatch(await value('receipt'), /last time/);
    await click('history');
    await page.getByRole('button', {name:/Delete review/}).click();
    await page.keyboard.press('Escape');
    await page.getByText('Removed from history').waitFor();
    assert.equal(await page.evaluate(widthOK),true);
    await click('retry');
    await page.fill('#notes','Do not clear my draft');
    await click('history');
    await page.locator('#transfer summary').click();
    await importFile(backup, 'Added 2 reviews');
    await page.getByRole('button', {name:/Delete review/}).first().click();
    await click('closePanel');
    await page.locator('#previous').waitFor();
    assert.match(await value('previous'), /Explain what changed/);
    assert.equal(await page.inputValue('#notes'), 'Do not clear my draft');
    await click('history');
    await page.getByRole('button', {name:/Delete review/}).first().click();
    await click('closePanel');
    await page.locator('#previous').waitFor({state:'hidden'});
    assert.equal(await page.inputValue('#notes'), 'Do not clear my draft');
    console.log('PASS retry comparisons, equal scores, mobile, import and deletion');
    await page.close();

    // Use a fresh clock and Chromium's generated audio for MediaRecorder.
    const mic = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
    mic.setDefaultTimeout(8000);
    mic.on('pageerror', error => errors.push(error.message));
    mic.on('dialog', d=>d.accept());
    await mic.route('**/*', route => {
      const url = new URL(route.request().url());
      const file = url.pathname.slice(1);
      if(url.origin === origin && files.has(file)) return route.fulfill({path:path.resolve(__dirname,'..',file)});
      errors.push('Unexpected recording request to ' + url.origin);
      return route.abort();
    });
    await mic.addInitScript(() => {
      window.tracks = [];
      const getStream = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async opts=>{
        const stream = await getStream(opts);
        window.tracks.push(...stream.getTracks());
        return stream;
      };
    });
    await mic.goto(origin + '/practice.html');
    assert.equal(await mic.evaluate(()=>window.tracks.length), 0);
    await mic.check('#mic');
    for (const i of [0,1]) {
      await mic.click('#start');
      await mic.waitForFunction(()=>document.querySelector('#state').textContent==='Recording');
      await mic.waitForTimeout(650);
      await mic.click('#pause');
      await mic.click('#pause');
      await mic.waitForTimeout(520);
      await mic.click('#end');
      await mic.waitForFunction(()=>window.tracks.every(t=>t.readyState === 'ended'));
      assert.equal(await mic.evaluate(()=>window.tracks.length), i+1);
    }
    await mic.locator('#reviewTitle').waitFor();
    assert.equal(await mic.locator('audio').count(), 2);
    await mic.locator('audio').first().evaluate(audio => audio.play());
    await mic.waitForFunction(()=>document.querySelector('audio').currentTime>0);
    const [download] = await Promise.all([mic.waitForEvent('download'),mic.locator('#takes a').first().click()]);
    assert.ok(fs.statSync(await download.path()).size > 200);
    await mic.click('#save');
    assert.equal(await mic.evaluate(k=>localStorage.getItem(k).includes('blob:'),storageKey),false);
    assert.equal(await mic.evaluate(widthOK),true);
    await capture(mic,'review-mobile');
    await mic.click('#retry');
    assert.equal(await mic.locator('audio').count(),0);
    console.log('PASS two synthetic recordings, pause, playback, download and microphone release');

    await mic.evaluate(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new Error('permission denied'));});
    await mic.check('#mic');
    await mic.click('#start');
    await mic.locator('#notice').waitFor();
    assert.equal(await mic.isChecked('#mic'), false);
    await mic.click('#start');
    await mic.click('#reset');
    await mic.evaluate(()=>{
      navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{
        window.grantLate=()=>resolve({getTracks:()=>[{stop:()=>{window.wasStopped=true;}}]});
      });
    });
    await mic.check('#mic');
    await mic.click('#start');
    await mic.click('#cancel');
    await mic.evaluate(()=>window.grantLate());
    await mic.waitForFunction(()=>window.wasStopped);
    assert.equal(await mic.innerText('#state'),'Ready');
    await mic.evaluate(()=>localStorage.setItem('pmcoach_rehearsals_v1','broken'));
    await mic.reload();
    await mic.locator('#storageWarning').waitFor();
    for(const turn of [0,1]) {await mic.click('#start'); await mic.click('#end');}
    await mic.click('#save');
    assert.match(await mic.innerText('#receipt'), /tab only/);
    assert.equal(await mic.evaluate(k=>localStorage.getItem(k),storageKey),'broken');
    console.log('PASS denied microphone, cancelled permission request, corrupt storage fallback');

    for (const width of [320,390,740,820,1280]) {
      await mic.setViewportSize({width,height:840});
      await mic.goto(origin+'/index.html');
      await mic.click('#toggle-ps1');
      assert.ok(await mic.evaluate(widthOK), 'question bank at ' + width);
      await mic.click('#keyBadge');
      assert.ok(await mic.evaluate(widthOK), 'settings at ' + width);
      await mic.keyboard.press('Escape');
      await mic.goto(origin+'/practice.html?q=sm5');
      assert.ok(await mic.evaluate(widthOK),'timer at ' + width);
      await mic.click('#history');
      await mic.locator('#transfer summary').click();
      assert.equal(await mic.locator('#picker').evaluate(p=>p.scrollWidth<=p.clientWidth),true);
      await mic.keyboard.press('Escape');
      await mic.click('#choose');
      assert.equal(await mic.locator('#picker').evaluate(p=>p.scrollWidth<=p.clientWidth),true);
      await mic.keyboard.press('Escape');
    }
    console.log('PASS responsive pages, settings and question picker');
    assert.deepEqual(errors,[]);
    assert.equal(calls.length,2);
  } finally {
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
