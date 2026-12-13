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

// Exercise the relationships screen readers use. Spoken feedback still needs a live audit.
async function keyboardAccessibility(page) {
  async function activeOption(control, name) {
    assert.equal(await control.evaluate(el => el === document.activeElement), true);
    assert.equal(await control.getAttribute('aria-expanded'), 'true');
    const list = page.locator('#' + await control.getAttribute('aria-controls'));
    const option = list.getByRole('option', { name, exact: true });
    const id = await option.getAttribute('id');
    assert.ok(id && await option.isVisible());
    assert.equal(await control.getAttribute('aria-activedescendant'), id);
  }

  await page.goto(url + '/components/command/');
  const command = page.locator('#demo-command-standalone').getByRole('combobox', { name: 'Search commands' });
  await command.press('ArrowDown');
  await activeOption(command, 'Search Emoji');
  await command.press('ArrowDown');
  await activeOption(command, /^Profile/); // Skip the disabled Calculator.
  await command.fill('no such command');
  assert.equal(await command.getAttribute('aria-activedescendant'), null);

  for (const [slug, root, name, option, value] of [
    ['select', '#select-demo', 'Fruit', 'Apple', 'apple'],
    ['combobox', '#framework-combobox', 'Select a framework', 'SvelteKit', 'SvelteKit'],
  ]) {
    await page.goto(url + '/components/' + slug + '/');
    const example = page.locator(root);
    const control = example.getByRole('combobox', { name });
    await control.press(slug === 'select' ? 'Enter' : 'ArrowDown');
    await control.press('ArrowDown');
    await activeOption(control, option);
    await control.press('Enter');
    assert.equal(await example.locator('input[type=hidden]').inputValue(), value);
    await control.press('ArrowDown');
    await control.press('Escape');
    assert.equal(await control.getAttribute('aria-expanded'), 'false');
    assert.equal(await control.getAttribute('aria-activedescendant'), null);
    assert.equal(await control.evaluate(el => el === document.activeElement), true);
    assert.equal(await example.locator('input[type=hidden]').inputValue(), value);
  }

  await page.goto(url + '/components/tabs/');
  const tabs = page.locator('#demo-tabs-with-panels');
  await tabs.getByRole('tab', { name: 'Account' }).press('ArrowRight');
  const selected = tabs.getByRole('tab', { selected: true });
  assert.equal(await selected.innerText(), 'Password');
  assert.equal(await selected.evaluate(el => el === document.activeElement), true);
  const panel = tabs.getByRole('tabpanel', { name: 'Password' });
  assert.equal(await panel.getAttribute('id'), await selected.getAttribute('aria-controls'));
  assert.equal(await tabs.getByRole('tabpanel').count(), 1);
}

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
      const alert = form.getByRole('alert').filter({ hasText: 'Choose an answer' });
      await alert.waitFor();
      assert.equal(await alert.getAttribute('id'), await step.getAttribute('aria-describedby'));
      assert.equal(await step.locator('input').first().evaluate(el => el === document.activeElement), true);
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
      if (name === 'multiple' || name === 'freeform') assert.equal(await form.getByRole('alert').count(), 0);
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
  const snippets = async slug => (await (await page.request.get(url + '/components/' + slug + '.md')).text())
    .split(/^```html\s*$/m).slice(1).map(block => block.split(/^```\s*$/m)[0]);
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
    const calendar = (await snippets('calendar')).find(s => s.includes('id="calendar-range-demo"'));
    await page.goto(url + '/components/calendar/');
    const code = await page.locator('pre').filter({ hasText: 'id="calendar-range-demo"' }).textContent();
    assert.equal(code.trim(), calendar.trim(), 'Calendar Code tab matches its Markdown export');
    await load(code, 'flatpickr', 'basecoat', 'picker');
    assert.equal(await page.locator('#calendar-range-demo > input').evaluate(input => input._flatpickr.config.mode), 'range');
    const charts = (await snippets('chart')).filter(s => s.includes('<canvas id="chart-example-'));
    assert.equal(charts.length, 7);
    await load(charts.join('\n'), 'chartjs', 'basecoat', 'chart');
    assert.deepEqual(await page.locator('canvas').evaluateAll(nodes => nodes.map(node => {
      const chart = Chart.getChart(node);
      return chart.data.datasets[0].data.length && chart.config.type;
    })), ['line', 'bar', 'line', 'line', 'bar', 'doughnut', 'radar']);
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

const engines = { chromium, firefox, webkit };
for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
  const browser = await engines[name].launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const test of [copiedExamples, datePickerHistory, keyboardAccessibility, questionnaires, scrollers]) {
      await test(page);
      assert.deepEqual(errors, []);
      console.log(name, test.name, 'passed');
    }
  } finally { await browser.close(); }
}
