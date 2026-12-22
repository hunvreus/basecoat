// Run against a freshly built docs preview, e.g. BASECOAT_DOCS_URL=http://localhost:4321.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const url = process.env.BASECOAT_DOCS_URL;
if (!url) throw new Error('Set BASECOAT_DOCS_URL to the local docs preview.');
const examples = {
  demo: 'Agent plan saved', multiple: 'Context selected', freeform: 'Approach selected',
  skip: 'Agent brief submitted', shortcuts: 'Next action selected', validation: 'Agent response configured',
  controlled: 'Agent workflow configured', resume: 'Draft updated', conditional: 'Execution plan saved',
  'navigation-state': 'Permissions saved', progress: 'Pull request plan ready', animated: 'Agent workflow saved',
  card: 'Agent task created', dialog: 'Clarification sent',
};

// Keep the example clear of the sticky site header before sending pointer input.
const centerExample = locator => locator.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));

async function questionnaires(page) {
  await page.goto(url + '/components/questionnaire/');
  assert.equal(await page.locator('form.questionnaire').count(), Object.keys(examples).length);
  for (const [name, title] of Object.entries(examples)) {
    const form = page.locator('#questionnaire-' + name);
    const step = form.locator('fieldset:visible');
    const submit = form.locator('[type=submit]');
    if (name === 'dialog') await page.getByRole('button', { name: 'Open clarification' }).click();
    if (name !== 'dialog') await centerExample(form);
    if (name === 'resume') {
      assert.equal(await step.getAttribute('name'), 'step-verification');
      await form.locator('[type=reset]').click();
      await page.getByText('Saved answers restored', { exact: true }).waitFor();
    }
    if (name === 'navigation-state') assert.equal(await form.locator('[data-next]').isDisabled(), true);
    if (name === 'multiple' || name === 'freeform') {
      await submit.click();
      await form.getByRole('alert').filter({ hasText: 'Choose an answer' }).waitFor();
      assert.equal(await page.locator('#toaster h2').filter({ hasText: title }).count(), 0);
    }
    if (name === 'demo') {
      await form.locator('[data-next]').click();
      assert.equal(await step.getAttribute('name'), 'step-direction');
    }
    if (name === 'shortcuts') {
      await form.locator('select').selectOption('numbers');
      await step.locator('input').first().press('2');
      assert.equal(await step.locator('input').nth(1).isChecked(), true);
    }
    for (let i = 0; i < 8; i++) {
      const skip = form.locator('[data-skip]:visible');
      if (name === 'skip' && await skip.count()) { await skip.click(); continue; }
      if (name === 'freeform') await step.locator('[name=approach-text]').fill('Verify the changes');
      else if (name === 'conditional' && i === 0) await step.locator('[value=cloud]').check();
      else if (name === 'validation' && i === 1) await step.locator('[value=public]').check();
      else if (name !== 'shortcuts') {
        const choices = step.locator('input:is([type=checkbox],[type=radio])');
        if (await choices.count()) await choices.first().check();
        if (name === 'multiple') await choices.last().check();
      }
      if (await submit.isVisible()) {
        await submit.click();
        if (name === 'validation' && i === 1) {
          await form.getByRole('alert').waitFor();
          await step.locator('[value=complete]').check();
          await form.locator('[data-next]').click();
          await submit.click();
        }
        break;
      }
      const oldName = await step.getAttribute('name');
      await form.locator('[data-next]').click();
      await form.locator('fieldset[name="' + oldName + '"]').waitFor({ state: 'hidden' });
      assert.ok(await step.evaluate(el => el.contains(document.activeElement)), name + ' moves focus');
      if (name === 'controlled' && i === 0) {
        await form.locator('[data-previous]').click();
        assert.equal(await step.getAttribute('name'), oldName);
        await form.locator('[data-next]').click();
      }
    }
    const toast = page.locator('#toaster li').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
    await toast.waitFor();
    if (name === 'multiple') assert.match(await toast.innerText(), /source, history/);
    if (name === 'freeform') assert.match(await toast.innerText(), /Verify the changes/);
    if (name === 'skip') assert.match(await toast.innerText(), /Skipped/);
    if (name === 'dialog') assert.equal(await page.locator('#brief-dialog').isVisible(), false);
  }
}

async function scrollers(page) {
  await page.goto(url + '/components/message-scroller/');
  const cards = page.locator('div[id^="conversation-"]').filter({ has: page.locator('[role=log]') });
  assert.equal(await cards.count(), 11);
  for (const card of await cards.all()) {
    await centerExample(card);
    const variant = (await card.getAttribute('id')).slice('conversation-'.length);
    const log = card.getByRole('log');
    const viewport = log.locator('..');
    const before = await log.locator(':scope > *').count();
    const top = () => viewport.evaluate(el => el.scrollTop);
    const atEnd = () => viewport.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop <= 2);
    if (['demo', 'streaming', 'context', 'animation', 'anchoring'].includes(variant)) {
      if (variant === 'context') {
        await card.getByRole('slider').fill('100');
        assert.equal(await card.locator('output').textContent(), '100px');
      }
      if (variant === 'animation') await card.locator('select').selectOption('Scale Fade');
      if (variant === 'anchoring') await card.getByText('Assistant', { exact: true }).click();
      await card.locator('[data-send]').click();
      if (variant === 'anchoring') await card.locator('[data-send]').click();
      if (variant === 'streaming') {
        await page.waitForFunction(() => {
          const v = document.querySelector('#conversation-streaming [role=log]').parentElement;
          return v.scrollTop > 20;
        });
        assert.ok(await atEnd());
        await viewport.evaluate(el => { el.scrollTop = 0; });
      }
      await log.locator(':scope[aria-busy=true]').waitFor({ state: 'hidden' });
      assert.ok(await log.locator('article').count() >= 2, variant);
      if (variant === 'streaming') {
        assert.equal(await top(), 0, 'reading position survives streaming');
        await card.getByRole('button', { name: 'Scroll to latest message' }).click();
        assert.ok(await atEnd());
      }
      await card.locator('[data-reset]').click();
      assert.equal(await log.locator(':scope > *').count(), before, variant);
    } else if (variant === 'group' || variant === 'history') {
      const first = log.locator(':scope > :first-child');
      const initialText = await first.textContent();
      const initialTop = await first.evaluate(el => el.getBoundingClientRect().top - el.parentElement.parentElement.getBoundingClientRect().top);
      await card.locator('[data-action]').click();
      assert.ok(await log.locator(':scope > *').count() > before);
      if (variant === 'group') await card.locator('[data-action]').click();
      else {
        const kept = await log.locator(':scope > *').evaluateAll((rows, text) => {
          const el = rows.find(el => el.textContent === text);
          return el.getBoundingClientRect().top - el.parentElement.parentElement.getBoundingClientRect().top;
        }, initialText);
        assert.ok(Math.abs(kept - initialTop) <= 2, 'prepend preserves the reader');
      }
      await card.locator('[data-reset]').click();
      assert.equal(await log.locator(':scope > *').count(), before);
    } else if (variant === 'opening') {
      await card.getByText('start', { exact: true }).click();
      assert.equal(await top(), 0);
      await card.getByText('end', { exact: true }).click();
      assert.ok(await atEnd());
      await card.getByText('last-anchor', { exact: true }).click();
      assert.ok(await top() > 0);
    } else if (variant === 'status') {
      await viewport.evaluate(el => { el.scrollTop = el.scrollHeight; });
      await card.getByText('At the bottom. Scroll up.', { exact: true }).waitFor();
    } else {
      await viewport.evaluate(el => { el.scrollTop = el.scrollHeight; });
      assert.ok(await top() > 20, variant + ' starts below the first turn');
      await card.getByRole('button', { name: variant === 'commands' ? 'Jump to a message' : 'Open transcript outline' }).click();
      await card.locator('[data-jump]').first().click();
      await page.waitForFunction(id => {
        const turn = document.querySelector('#' + id + ' [data-message]');
        const v = turn.parentElement.parentElement;
        const padding = parseFloat(getComputedStyle(v).scrollPaddingBlockStart) || 0;
        return Math.abs(turn.getBoundingClientRect().top - v.getBoundingClientRect().top - padding) <= 2;
      }, await card.getAttribute('id'));
      if (variant === 'visibility') {
        const trigger = card.locator('.popover > button');
        assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
        await trigger.click();
        const panel = card.locator('[data-popover]');
        assert.ok(['none', 'opacity'].includes(await panel.evaluate(el => getComputedStyle(el).transitionProperty)),
          'transcript entries stay stationary while the outline opens');
        await trigger.press('Escape');
      }
    }
  }
}

async function copiedExamples(page) {
  const snippets = async slug => (await (await page.request.get(url + '/' + slug + '.md')).text())
    .matchAll(/^(`{3,})html\s*$([\s\S]*?)^\1\s*$/gm).map(match => match[2]).toArray();
  // Serve the copied HTML as a fresh document with the deferred scripts from Installation.
  const scripts = {
    flatpickr: 'site/node_modules/flatpickr/dist/flatpickr.min.js',
    basecoat: 'dist/js/basecoat.js', picker: 'dist/js/date-picker.js',
    chartjs: 'site/node_modules/chart.js/dist/chart.umd.min.js', chart: 'dist/js/chart.js',
  };
  let html;
  await page.route('**/__example/**', route => {
    const name = new URL(route.request().url()).pathname.split('/').pop();
    return name ? route.fulfill({ path: scripts[name], contentType: 'text/javascript' })
      : route.fulfill({ body: html, contentType: 'text/html' });
  });
  async function load(source, ...deps) {
    html = deps.map(name => `<script src="./${name}" defer></script>`).join('') + source;
    await page.goto(url + '/__example/');
  }
  try {
    const calendar = (await snippets('components/calendar')).find(s => s.includes('id="calendar-range-demo"'));
    await page.goto(url + '/components/calendar/');
    const code = await page.locator('pre').filter({ hasText: 'id="calendar-range-demo"' }).textContent();
    assert.equal(code.trim(), calendar.trim(), 'Calendar Code tab matches its Markdown export');
    await load(code, 'flatpickr', 'basecoat', 'picker');
    assert.equal(await page.locator('#calendar-range-demo > input').evaluate(input => input._flatpickr.config.mode), 'range');
    const charts = (await snippets('components/chart')).filter(s => s.includes('<canvas id="chart-example-'));
    assert.equal(charts.length, 7);
    await load(charts.join('\n'), 'chartjs', 'basecoat', 'chart');
    assert.deepEqual(await page.locator('canvas').evaluateAll(nodes => nodes.map(node => {
      const chart = Chart.getChart(node);
      return chart.data.datasets[0].data.length && chart.config.type;
    })), ['line', 'bar', 'line', 'line', 'bar', 'doughnut', 'radar']);

    // A Code Block initialized before the message script already owns an output.
    const [message] = await snippets('ai-elements/message');
    const [markup, script] = message.split('<script type="module">');
    await load(markup);
    await page.addScriptTag({ path: scripts.basecoat });
    await page.addScriptTag({ path: 'dist/js/code-block.js' });
    await page.evaluate(() => {
      window.basecoat.initAll();
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } });
    });
    const codeStatus = page.locator('.code-block output');
    await codeStatus.waitFor({ state: 'attached' });
    await page.addScriptTag({ type: 'module', content: script.split('</script>')[0] });
    await page.getByRole('button', { name: 'Copy reply' }).click();
    assert.equal(await page.locator('footer output').textContent(), 'Copied');
    assert.equal(await codeStatus.textContent(), '');
  } finally { await page.unroute('**/__example/**'); }

  await page.goto(url + '/components/input-otp/');
  const form = page.locator('form:has(#otp-form-input)');
  for (const value of ['1', 'ABCDEF', '012345']) {
    await form.locator('#otp-form-input').fill(value);
    await form.getByRole('button', { name: 'Verify', exact: true }).click();
    assert.equal(await form.locator('output').textContent(), value === '012345' ? 'Submitted code: 012345' : '');
  }
  await page.goto(url + '/components/date-picker/');
  await page.locator('#schedule-phrase').fill('December 15, 2026');
  await page.waitForFunction(() => document.querySelector('#schedule-value').value === '2026-12-15');
  assert.match(await page.locator('output[for="schedule-phrase"]').innerText(), /December 15, 2026/);
  await page.locator('#schedule-phrase').fill('nonsense');
  assert.ok(await page.locator('output[for="schedule-phrase"]').isHidden());
}

async function datePickerHistory(page) {
  await page.goto(url + '/components/date-picker/');
  const trigger = page.locator('#basic-trigger');
  const field = page.locator('#basic-value');
  const placeholder = await trigger.innerText();
  await trigger.click();
  await page.locator('#basic-popup .flatpickr-day:not(.prevMonthDay,.nextMonthDay,.hidden)').nth(5).click();
  assert.ok(await field.inputValue());
  await page.keyboard.press('Escape');
  await page.locator('#sidebar a[href*="/components/calendar"]').first().click();
  await page.waitForURL('**/components/calendar/');
  await page.getByRole('heading', { name: 'Calendar', exact: true, level: 1 }).waitFor();
  await page.evaluate(() => {
    window.pickerRestored = new Promise(resolve => document.addEventListener('htmx:historyRestore', () => resolve(true), { once: true }));
  });
  await page.goBack();
  await page.waitForFunction(() => window.pickerRestored);
  await page.waitForFunction(() => document.querySelector('#basic-value')?.closest('[data-date-picker-initialized]'));
  assert.equal(await field.inputValue(), '');
  assert.equal(await trigger.innerText(), placeholder);
}

async function aiElements(page) {
  await page.goto(url + '/ai-elements/prompt-input/');
  const form = page.locator('#ai-prompt-input');
  const field = form.locator('textarea');
  await form.locator('.dropdown-menu > button').first().click();
  await form.getByText('Claude Haiku 4.5', { exact: true }).click();
  await form.locator('.dropdown-menu > button').last().click();
  await form.getByText('High', { exact: true }).click();
  const selected = form.locator('[role=menuitemradio][aria-checked=true]');
  assert.deepEqual((await selected.allTextContents()).map(text => text.trim()), ['Claude Haiku 4.5', 'High']);
  for (const name of ['first.txt', 'second.txt']) {
    await form.locator('[type=file]').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from('Hi') });
  }
  const remove = form.getByRole('button', { name: 'Remove first.txt' });
  assert.ok(await remove.evaluate(button => button.getBoundingClientRect().left >=
    button.closest('li').querySelector('section').getBoundingClientRect().right));
  await remove.click();
  await field.fill('Hi');
  await field.press('Shift+Enter');
  await form.evaluate(el => {
    el.addEventListener('submit', () => {
      window.submittedPrompt = Array.from(new FormData(el), ([key, value]) => [key, value.name || value]);
    }, { capture: true, once: true });
  });
  await field.press('Enter');
  const values = await page.evaluate(() => window.submittedPrompt);
  assert.equal(values.length, 4);
  assert.deepEqual(Object.fromEntries(values), {
    files: 'second.txt', prompt: 'Hi\n', model: 'Claude Haiku 4.5', effort: 'High',
  });
  assert.equal(await field.inputValue(), '');
  assert.equal(await form.locator('li.attachment').count(), 0);
  assert.ok(await field.evaluate(el => el === document.activeElement));

  await page.goto(url + '/ai-elements/chat/');
  const chat = page.locator('#ai-chat');
  const prompt = chat.locator('textarea');
  const initial = await prompt.inputValue();
  await prompt.press('Enter');
  const command = chat.getByText('Ran rg -l basecoat.min.js templates', { exact: true });
  await command.waitFor();
  await chat.getByRole('button', { name: 'Stop', exact: true }).click();
  assert.ok(await command.isVisible());
  assert.equal(await prompt.inputValue(), initial);
  assert.match(await chat.getByRole('log').innerText(), /Stopped/);
  await chat.getByRole('button', { name: 'Reset conversation' }).click();
  await chat.locator('.empty').waitFor();
  assert.equal(await prompt.inputValue(), initial);

  const log = chat.getByRole('log');
  const snippets = [
    'window.basecoat.theme.toggle()',
    'const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches',
  ];
  for (const [index, snippet] of snippets.entries()) {
    await prompt.press('Enter');
    const block = log.locator('.code-block:has(header)').nth(index);
    await block.waitFor();
    assert.equal(await block.locator('header span').first().innerText(), 'js');
    const code = block.locator('pre[data-line-numbers] code');
    assert.equal(await code.textContent(), snippet);
    const colors = await code.locator('span[style]').evaluateAll(tokens =>
      new Set(tokens.map(token => getComputedStyle(token).color)).size);
    assert.ok(colors > 1, 'Chat JavaScript should have distinct syntax colors');
    await block.locator('button[data-copy]').click();
    await block.locator('output').filter({ hasText: /Copied|Could not copy/ }).waitFor({ state: 'attached' });
    await chat.locator('[role=log][aria-busy=false]').waitFor();
  }
  assert.equal(await log.getByText('Changes', { exact: true }).count(), 1);
  assert.equal(await log.locator('ul > li > code').count(), 3);
  await prompt.press('Enter');
  await log.getByText('12', { exact: true }).waitFor();
  const offset = await log.evaluate(el => el.lastElementChild.getBoundingClientRect().top - el.getBoundingClientRect().top);
  assert.ok(Math.abs(offset - 64) < 2, 'Keep the current question anchored below the preceding turn');
  assert.equal(await log.locator('.code-block:has(header)').count(), 2);

  await page.goto(url + '/ai-elements/chain-of-thought/');
  const research = page.locator('#ai-chain-of-thought');
  const replayResearch = research.getByRole('button', { name: 'Replay' });
  await replayResearch.click();
  await research.getByText('Researching', { exact: true }).waitFor();
  await replayResearch.waitFor();
  await research.getByText('Researched in 3 steps').click();
  assert.equal(await research.locator('details[open]').count(), 2);

  await page.goto(url + '/ai-elements/queue/');
  const queue = page.locator('#ai-queue');
  const completed = queue.locator('details').last();
  await completed.locator('summary').click();
  await queue.getByRole('button', { name: 'Replay' }).click();
  await queue.getByText('4 to do').waitFor();
  await queue.getByText('4 completed').waitFor();
  assert.equal(await completed.evaluate(el => el.open), false);

  await page.goto(url + '/ai-elements/test-results/');
  const results = page.locator('#ai-test-results');
  const replay = results.getByRole('button', { name: 'Replay' });
  await replay.click();
  await results.getByText('Running pnpm test checkout').waitFor();
  await replay.waitFor();
  await results.getByText('Expected 2 charge attempts', { exact: false }).waitFor();
}

const engines = { chromium, firefox, webkit };
for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
  const browser = await engines[name].launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const test of [copiedExamples, datePickerHistory, questionnaires, aiElements, scrollers]) {
      await test(page);
      assert.deepEqual(errors, []);
      console.log(name, test.name, 'passed');
    }
  } finally { await browser.close(); }
}
