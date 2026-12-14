// Run after building. Pass a second dist directory to compare builds in the same browser.
// node scripts/benchmarks/components.js /tmp/previous-dist dist
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

function measure() {
  const root = document.querySelector('main');
  const results = {};
  const repeat = (count, render) => Array.from({ length: count }, (_, i) => render(i)).join('');
  // Drain the observer synchronously, including initialization and teardown.
  const flush = () => basecoat.deferMutations()();
  const render = () => { void root.offsetHeight; };
  const reset = html => {
    root.innerHTML = html;
    flush();
    render();
  };
  const sample = (name, iterations, update) => {
    const times = [];
    for (let run = -2; run < 7; run++) {
      const start = performance.now();
      for (let i = 0; i < iterations; i++) update(i);
      if (run >= 0) times.push((performance.now() - start) / iterations);
    }
    results[name] = Number(times.sort((a, b) => a - b)[3].toFixed(3));
  };

  basecoat.start();
  const fragment = document.createElement('template');
  fragment.innerHTML = repeat(250, i => `<span>Item ${i}</span>`);
  sample('Insert 250 labels', 10, () => {
    root.replaceChildren(fragment.content.cloneNode(true));
    flush();
  });

  const rows = repeat(250, i => `<tr><td>Invoice ${i}</td><td><span class="badge">Paid</span></td><td><button class="btn">Copy</button></td></tr>`);
  reset('<table class="table"><tbody></tbody></table>');
  const body = root.querySelector('tbody');
  const replaceRows = () => {
    body.innerHTML = rows;
    flush();
  };
  sample('Replace 250 rows', 4, replaceRows);
  sample('Replace 250 rows including layout', 1, () => {
    replaceRows();
    render();
  });
  sample('Rescan table for components', 15, () => basecoat.initAll());

  reset(repeat(60, i => `<div class="field"><label>Field ${i}</label><input type="text"></div><button class="btn">Submit</button>`));
  sample('Switch theme on 60 fields', 2, () => {
    document.documentElement.classList.toggle('dark');
    render();
  });

  const options = repeat(500, i => `<div role="option" id="item${i}">Product ${i}</div>`);
  const search = (name, input) => {
    const terms = ['p', 'pr', 'pro', 'prod', 'product', 'product 2'];
    sample(name, terms.length, i => {
      input.value = terms[i];
      input.dispatchEvent(new Event('input', { bubbles: true }));
      render();
    });
    if (root.querySelectorAll('[role=option][aria-hidden="false"]').length !== 111) throw Error('Unexpected search results');
  };
  reset(`<div class="command"><header><input></header><div role="listbox">${options}</div></div>`);
  const command = root.querySelector('input');
  sample('Command ArrowDown', 10, () => {
    command.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    render();
  });
  if (command.getAttribute('aria-activedescendant') !== 'item90') throw Error('Command did not advance on every key');
  search('Filter 500 commands', command);

  reset(`<div class="combobox"><input role="combobox" aria-controls="opts"><div data-popover aria-hidden="true"><div role="listbox" id="opts">${options}</div></div><input type="hidden"></div>`);
  search('Filter 500 combobox options', root.querySelector('input'));
  const products = repeat(500, i => `<div role="option" data-value="Product ${i}">Product ${i}</div>`);
  const batches = [399, 499].map(end => Array.from({ length: 100 }, (_, i) => 'Product ' + (end - i)));
  for (const name of ['select', 'combobox']) {
    const trigger = name === 'select' ? '<button><span></span></button>' : '<input role="combobox">';
    reset(`<div class="${name}">${trigger}<div data-popover aria-hidden="true"><div role="listbox" aria-multiselectable="true">${products}</div></div><input type="hidden"></div>`);
    const control = root.firstElementChild;
    sample(`Set 2 near start (${name})`, 10, i => {
      control.value = ['Product 1', 'Product ' + (i + 3)];
      flush();
    });
    const setBatch = i => {
      control.value = batches[i % 2];
      flush();
    };
    sample(`Set 100 of 500 (${name})`, 4, setBatch);
    sample(`Set 100 including layout (${name})`, 2, i => {
      setBatch(i);
      render();
    });
    sample(`Refresh 100 (${name})`, 3, () => {
      control.refresh();
      flush();
    });
    const values = batches[1];
    const expected = name === 'select' ? [...values].reverse() : values;
    if (JSON.stringify(control.value) !== JSON.stringify(expected)) throw Error('Unexpected selection order');
  }
  return results;
}

const directories = process.argv.slice(2);
const browser = await chromium.launch();
try {
  const results = {};
  for (const dir of directories.length ? directories : ['dist']) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<!doctype html><style>*{transition:none!important;animation:none!important}</style><main></main>');
    await page.addStyleTag({ path: resolve(dir, 'basecoat-nova.cdn.min.css') });
    await page.addStyleTag({ path: resolve(dir, 'typeset.cdn.min.css') });
    await page.addScriptTag({ path: resolve(dir, 'js/all.min.js') });
    const timings = await page.evaluate(measure);
    for (const [operation, ms] of Object.entries(timings)) {
      results[operation] ??= {};
      results[operation][dir] = ms;
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('Chromium, median milliseconds per operation (synchronous work, excludes paint)');
  console.table(results);
} finally {
  await browser.close();
}
