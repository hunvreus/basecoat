// Run after npm run build. Set BASECOAT_CHROMIUM_CDP to reuse an existing browser.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';

const asset = name => fileURLToPath(new URL(`../dist/${name}`, import.meta.url));
const expanded = locator => locator.getAttribute('aria-expanded');
async function load(page, markup, ...components) {
  await page.goto('about:blank');
  await page.setContent(markup);
  await page.addStyleTag({ path: asset('basecoat-sera.cdn.min.css') });
  for (const component of ['basecoat', ...components]) {
    await page.addScriptTag({ path: asset(`js/${component}.min.js`) });
  }
  await page.evaluate(() => basecoat.initAll());
}

async function dropdown(page) {
  await load(page, `<input id="before"><div class="dropdown-menu"><button>Actions</button><div data-popover>
    <div role="menu"><div role="menuitemcheckbox" aria-checked="false" id="check">Check</div>
    <div role="menuitemradio" aria-checked="false" id="radio">Radio</div></div></div></div><input id="after">`, 'dropdown-menu');
  const trigger = page.getByText('Actions');
  const menu = page.getByRole('menu');
  await trigger.click();
  assert.equal(await menu.getAttribute('aria-activedescendant'), null);
  await page.keyboard.press('ArrowDown');
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'check');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#check').getAttribute('aria-checked'), 'true');
  await trigger.press('ArrowUp');
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'radio');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#radio').getAttribute('aria-checked'), 'true');
  for (const [key, id] of [['Tab', 'after'], ['Shift+Tab', 'before']]) {
    await trigger.press('Enter');
    assert.equal(await menu.getAttribute('aria-activedescendant'), 'check');
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(() => document.activeElement.id), id);
  }
  await trigger.press('ArrowUp');
  await page.evaluate(() => {
    document.querySelector('#radio').remove();
    document.querySelector('.dropdown-menu').refresh();
  });
  assert.equal(await menu.getAttribute('aria-activedescendant'), null);
  await page.keyboard.press('Escape');
  await page.evaluate(() => basecoat.init('dropdown-menu', { force: true }));
  await trigger.click();
  assert.equal(await expanded(trigger), 'true');
  await menu.evaluate(el => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = '<button>Inside</button>';
    el.append(dialog);
    dialog.showModal();
  });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog').open);
  assert.equal(await expanded(trigger), 'true');
  await page.evaluate(() => basecoat.start());
  const root = await page.locator('.dropdown-menu').elementHandle();
  await root.evaluate(el => el.remove());
  assert.equal(await root.evaluate(el => typeof el.open), 'undefined');
}

async function contextMenu(page) {
  await load(page, `<dialog><div style="overflow:hidden;transform:translateZ(0);width:180px">
    <input id="before"><div class="context-menu"><button id="target">Actions</button>
    <div popover="manual" role="menu" hidden><div role="menuitem" hidden>Hidden</div>
    <div role="menuitemcheckbox" aria-checked="false" id="item">Visible</div><a role="menuitem" id="link" tabindex="-1" href="#docs">Docs</a></div></div><input id="after"></div></dialog>`, 'context-menu');
  await page.locator('dialog').evaluate(el => el.showModal());
  const target = page.locator('#target');
  const menu = page.getByRole('menu');
  await target.click({ button: 'right' });
  assert.equal(await menu.getAttribute('aria-activedescendant'), null);
  assert.ok(await menu.evaluate(el => el.matches(':popover-open')));
  await target.dispatchEvent('contextmenu', {
    clientX: await page.evaluate(() => innerWidth - 2),
    clientY: await page.evaluate(() => innerHeight - 2),
  });
  assert.ok(await menu.evaluate(el => {
    const r = el.getBoundingClientRect();
    return r.right <= innerWidth && r.bottom <= innerHeight &&
      el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }));
  await page.keyboard.press('ArrowDown');
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'item');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#item').getAttribute('aria-checked'), 'true');
  assert.equal(await expanded(target), 'false');
  await target.press('Shift+F10');
  await target.dispatchEvent('contextmenu', { button: 2 });
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'item');
  const link = page.locator('#link');
  assert.ok(await link.evaluate(el => !el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))));
  await link.press('ArrowUp');
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'item');
  await link.evaluate(el => {
    el.dataset.clicks = '0';
    el.addEventListener('click', event => {
      event.preventDefault();
      el.dataset.clicks = String(Number(el.dataset.clicks) + 1);
    });
  });
  await link.press('Enter');
  assert.equal(await link.getAttribute('data-clicks'), '1');
  assert.equal(await expanded(target), 'false');
  await target.press('Shift+F10');
  await link.press('Escape');
  assert.ok(await target.evaluate(el => el === document.activeElement && el.closest('dialog').open));
  await target.press('Shift+F10');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'after');
  await page.evaluate(() => {
    const el = document.querySelector('[popover]');
    el.showPopover = undefined;
    basecoat.init('context-menu', { force: true });
    // Emulate a browser that does not apply native popover visibility.
    el.removeAttribute('popover');
  });
  await target.press('Shift+F10');
  assert.ok(await menu.isVisible());
  await page.keyboard.press('Escape');
}

// Geometry with motion enabled: style packs give the panel a duration, which once made a
// zero-position probe read a mid-transition rect and left the panel at 0,0 on reopen.
async function contextMenuPosition(page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    await load(page, `<!doctype html><div class="context-menu"><div id="area" tabindex="0" aria-haspopup="menu" aria-controls="motion-menu"
      style="width:600px;height:400px;margin:20px">Area</div><div role="menu" id="motion-menu" popover="manual" hidden>
      <div role="menuitem">One</div><div role="menuitem">Two</div></div></div>`, 'context-menu');
    const menu = page.locator('#motion-menu');
    const area = page.locator('#area');
    const chromium = page.context().browser().browserType().name() === 'chromium';
    const settle = () => menu.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const geometry = () => menu.evaluate(el => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return { x: r.left, y: r.top, right: r.right, height:r.height, windowHeight:innerHeight, left: s.left, top: s.top, inlineLeft: el.style.left, inlineTop: el.style.top };
    });
    const near = (a, b) => Math.abs(a - b) <= 1;
    await menu.evaluate(el => el.addEventListener('transitionrun', () => { el.dataset.ran = 'true'; }));
    const transitions = [['style pack', ''], ['transition all', '.context-menu > [role=menu] { transition: all 200ms linear; }']];
    for (const [label, css] of transitions) {
      const tag = css ? await page.addStyleTag({ content: css }) : null;
      // Reopen while open at a new point, then after Escape at the same point.
      for (const [x, y, escape] of [[60, 50], [400, 300], [60, 50, true], [60, 50], [400, 300, true], [400, 300]]) {
        const wasClosed = await menu.evaluate(el => { delete el.dataset.ran; return el.hidden; });
        await page.mouse.click(x, y, { button: 'right' });
        const now = await geometry();
        assert.equal(now.left, now.inlineLeft, `${label}: left must not transition`);
        assert.equal(now.top, now.inlineTop, `${label}: top must not transition`);
        assert.deepEqual([now.inlineLeft, now.inlineTop], [`${x}px`, `${y}px`], `${label}: style at ${x},${y}`);
        // Confirms the check runs with the style pack's entry transition active.
        if (chromium && !css && wasClosed) await page.waitForFunction(() => document.querySelector('#motion-menu').dataset.ran === 'true', null, { timeout: 2000 });
        await settle();
        const done = await geometry();
        assert.ok(near(done.x, x) && near(done.y, y), `${label}: menu at ${done.x},${done.y}, expected ${x},${y}`);
        if (escape) await page.keyboard.press('Escape');
      }
      await page.keyboard.press('Escape');
      await tag?.evaluate(el => el.remove());
    }
    // A primary click in the target dismisses the menu without stealing focus.
    await page.mouse.click(60, 50, { button: 'right' });
    assert.equal(await area.getAttribute('aria-expanded'), 'true');
    await page.mouse.click(500, 350);
    assert.equal(await area.getAttribute('aria-expanded'), 'false');
    assert.equal(await menu.evaluate(el => el.hidden), true);
    assert.ok(await area.evaluate(el => el === document.activeElement));
    await area.evaluate(el => {
      el.addEventListener('click', () => {
        if (el.getAttribute('aria-expanded') === 'true') el.parentElement.close();
        else el.parentElement.open();
      });
    });
    await page.mouse.click(500, 350);
    assert.equal(await area.getAttribute('aria-expanded'), 'true');
    await page.mouse.click(500, 350);
    assert.equal(await area.getAttribute('aria-expanded'), 'false');

    for (const dir of ['ltr', 'rtl']) {
      await page.locator('.context-menu').evaluate((el, dir) => { el.dir = dir; }, dir);
      await area.press('Shift+F10');
      await settle();
      const anchor = await area.boundingBox();
      const done = await geometry();
      assert.ok(near(done.y, anchor.y + anchor.height), `${dir}: keyboard menu at ${done.y}, anchor bottom ${anchor.y + anchor.height}, geometry ${JSON.stringify(done)}`);
      assert.ok(dir === 'rtl' ? near(done.right, anchor.x + anchor.width) : near(done.x, anchor.x), `${dir}: keyboard menu aligned to target start`);
      await page.keyboard.press('Escape');
    }
    await page.evaluate(() => {
      document.querySelector('.context-menu').dir = 'ltr';
      const el = document.querySelector('[popover]');
      el.showPopover = undefined;
      basecoat.init('context-menu', { force: true });
      el.removeAttribute('popover');
    });
    for (const [x, y] of [[80, 70], [80, 70], [300, 200]]) {
      await page.mouse.click(x, y, { button: 'right' });
      await settle();
      const done = await geometry();
      assert.ok(near(done.x, x) && near(done.y, y), `fallback: menu at ${done.x},${done.y}, expected ${x},${y}`);
      await page.keyboard.press('Escape');
    }
  } finally {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
}

async function menubar(page) {
  await load(page, `<input id="before"><div class="menubar" role="menubar">${['File', 'Missing', 'Edit'].map(name => `
    <div role="none"><button role="menuitem" aria-controls="${name}" ${name === 'Missing' ? 'disabled' : ''}>${name}</button>
    <div data-popover role="menu" id="${name}"><div role="menuitemcheckbox" aria-checked="false" id="${name}-item">Wrap</div></div></div>`).join('')}</div><input id="after">`, 'menubar');
  const root = page.locator('.menubar');
  const file = root.getByRole('menuitem', { name: 'File', exact: true });
  const edit = root.getByRole('menuitem', { name: 'Edit', exact: true });
  for (const dir of ['ltr', 'rtl']) {
    await root.evaluate((el, dir) => { el.dir = dir; }, dir);
    await file.focus();
    await page.keyboard.press(dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
    assert.ok(await edit.evaluate(el => el === document.activeElement));
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#Edit').getAttribute('aria-activedescendant'), 'Edit-item');
    await page.keyboard.press(dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft');
    assert.ok(await page.locator('#File').evaluate(el => el === document.activeElement));
    assert.equal(await expanded(edit), 'false');
    await page.keyboard.press('Escape');
    assert.ok(await file.evaluate(el => el === document.activeElement));
  }
  await file.click();
  assert.equal(await page.locator('#File').getAttribute('aria-activedescendant'), null);
  await edit.hover();
  assert.equal(await expanded(edit), 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#Edit-item').getAttribute('aria-checked'), 'true');
  for (const [key, id] of [['Tab', 'after'], ['Shift+Tab', 'before']]) {
    await edit.press('Enter');
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(() => document.activeElement.id), id);
  }
  await edit.press('Enter');
  await edit.evaluate(el => { el.disabled = true; });
  assert.equal(await expanded(edit), 'false');
  assert.equal(await file.getAttribute('tabindex'), '0');
  // Panels sit 8px below the trigger and 4px before its start edge, as upstream.
  for (const dir of ['ltr', 'rtl']) {
    await root.evaluate((el, dir) => { el.dir = dir; }, dir);
    await file.press('Enter');
    const panel = page.locator('#File');
    await panel.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const [t, p] = await Promise.all([file, panel].map(el => el.evaluate(node => node.getBoundingClientRect().toJSON())));
    assert.ok(Math.abs(p.top - t.bottom - 8) <= 1, `${dir}: panel offset ${p.top - t.bottom}`);
    const align = dir === 'rtl' ? p.right - t.right : t.left - p.left;
    assert.ok(Math.abs(align - 4) <= 1, `${dir}: panel align offset ${align}`);
    await page.keyboard.press('Escape');
  }
}

async function resizable(page) {
  await load(page, `<div class="resizable" style="width:480px;height:300px"><section id="files"><div style="padding:24px">Files</div></section>
    <div role="separator" tabindex="0" aria-label="Files" aria-controls="files" aria-valuenow="35"></div><section>Preview</section></div>`, 'resizable');
  const handle = page.getByRole('separator');
  const root = page.locator('.resizable');
  const value = async () => Number(await handle.getAttribute('aria-valuenow'));
  assert.equal(await root.locator('section').first().evaluate(el => getComputedStyle(el).overflow), 'hidden');
  await root.evaluate(el => el.setSize(10));
  const edges = await root.evaluate(el => ({
    panel: el.firstElementChild.getBoundingClientRect().right,
    handle: el.children[1].getBoundingClientRect().left,
  }));
  assert.ok(Math.abs(edges.panel - edges.handle) < 1, 'the padded panel content is clipped at the separator');

  // Swapping either panel must leave the original handle usable.
  await root.evaluate(el => {
    for (const panel of [el.firstElementChild, el.lastElementChild]) panel.replaceWith(panel.cloneNode(true));
  });
  for (const orientation of ['vertical', 'horizontal']) {
    await handle.evaluate((el, orientation) => el.setAttribute('aria-orientation', orientation), orientation);
    for (const dir of ['ltr', 'rtl']) {
      await root.evaluate((el, dir) => { el.dir = dir; el.setSize(35); }, dir);
      await handle.press(orientation === 'horizontal' ? 'ArrowDown' : 'ArrowRight');
      assert.equal(await value(), dir === 'rtl' && orientation === 'vertical' ? 34 : 36);
      await handle.press('Home');
      assert.equal(await value(), 10);
      await handle.press('End');
      assert.equal(await value(), 90);
      await root.evaluate(el => el.setSize(50));
      const box = await handle.boundingBox();
      const axis = orientation === 'horizontal' ? 'height' : 'width';
      assert.equal(box[axis], 1);
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (orientation === 'vertical' ? 50 : 0), y + (orientation === 'horizontal' ? 50 : 0));
      await page.mouse.up();
      const result = await value();
      assert.ok(orientation === 'vertical' && dir === 'rtl' ? result < 50 : result > 50);
      assert.equal(Math.round(result * 10) / 10, result);
      const panels = await root.locator('section').evaluateAll((els, axis) => els.map(el => el.getBoundingClientRect()[axis]), axis);
      assert.ok(Math.abs(panels[0] / (panels[0] + panels[1]) * 100 - result) < 0.1);
    }
  }
  await root.evaluate(el => { el.setSize(-30); basecoat.init('resizable', { force: true }); });
  assert.equal(await value(), 10);
  await handle.press('ArrowDown');
  assert.equal(await value(), 11);
  await root.evaluate(el => {
    const inner = el.firstElementChild;
    inner.className = 'resizable';
    inner.innerHTML = '<div>A</div><div role="separator"></div><div>B</div>';
    basecoat.init('resizable');
    inner.setSize(80);
  });
  const height = await page.locator('#files').evaluate(el => el.getBoundingClientRect().height);
  assert.ok(Math.abs(height - 299 * 0.11) < 1);
}

async function combinedControls(page) {
  for (const bundle of ['all.js', 'all.min.js']) {
    await page.goto('about:blank');
    await page.setContent('<main></main>');
    await page.addStyleTag({ path: asset('basecoat-vega.cdn.min.css') });
    await page.addScriptTag({ path: asset(`js/${bundle}`) });
    await page.evaluate(() => {
      basecoat.start();
      document.querySelector('main').innerHTML = `<div class="context-menu"><button>Actions</button>
        <div role="menu" popover="manual" hidden><div role="menuitem">One</div></div></div>
        <div class="menubar" role="menubar"><div role="none"><button role="menuitem" aria-controls="list">Tools</button>
        <div id="list" role="menu" data-popover></div></div></div>
        <div class="resizable" style="width:400px;height:100px"><section>First</section><div role="separator"></div><section>Last</section></div>`;
    });
    const group = page.locator('.resizable');
    const handle = group.getByRole('separator');
    await page.locator('.context-menu button').press('Shift+F10');
    await page.keyboard.press('Escape');
    await page.getByRole('menuitem', { name: 'Tools' }).press('ArrowDown');
    assert.ok(await page.locator('#list').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Escape');
    assert.equal(await handle.getAttribute('aria-valuenow'), '50');
    if (page.context().browser().browserType().name() === 'chromium') {
      const session = await page.context().newCDPSession(page);
      const box = await handle.boundingBox();
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, x: point.x + 50 }] });
      assert.ok(Number(await handle.getAttribute('aria-valuenow')) > 50);
      await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await session.detach();
      await handle.press('Home');
      assert.equal(await handle.getAttribute('aria-valuenow'), '10');
    }
    const detached = await page.locator('main').elementHandle();
    await detached.evaluate(el => el.remove());
    assert.ok(await detached.evaluate(el => !el.querySelector('[data-basecoat-component]')));
  }
}

async function combobox(page) {
  await load(page, `<div class="combobox"><div class="input-group">
    <input role="combobox" aria-expanded="false"><button aria-haspopup="listbox">Toggle</button></div>
    <div data-popover aria-hidden="true"><div role="listbox"><div role="group"><span>Fruit</span>
    <div role="option" data-value="a">Apple</div></div></div></div><input type="hidden"></div>
    <input id="outside">`, 'combobox');
  const input = page.getByRole('combobox');
  await input.click();
  await page.getByText('Fruit', { exact: true }).click();
  assert.equal(await input.evaluate(el => document.activeElement === el), true);
  await page.getByText('Toggle').click();
  assert.equal(await expanded(input), 'false');
  await input.click();
  await page.locator('#outside').focus();
  assert.equal(await expanded(input), 'false');
}

async function multipleSelection(page) {
  await load(page, `<div class="combobox"><input role="combobox" aria-expanded="false">
    <div data-popover aria-hidden="true"><div role="listbox" aria-multiselectable="true">
    <div role="option" data-value="a">Apple</div><div role="option" data-value="b">Berry</div>
    </div></div><input type="hidden" value='["a"]'></div>`, 'combobox');
  const input = page.getByRole('combobox');
  await input.click();
  await page.getByRole('button', { name: 'Remove Apple' }).focus();
  await page.getByRole('option', { name: 'Berry' }).click();
  assert.deepEqual(JSON.parse(await page.locator('input[type=hidden]').inputValue()), ['a', 'b']);
  assert.equal(await expanded(input), 'true');
  assert.equal(await input.evaluate(el => el === document.activeElement), true);
  const chip = page.getByRole('button', { name: 'Remove Berry' });
  await chip.focus();
  await page.keyboard.press('Enter');
  assert.deepEqual(JSON.parse(await page.locator('input[type=hidden]').inputValue()), ['a']);
  assert.equal(await expanded(input), 'true');
}

async function navigation(page) {
  await load(page, `<nav class="navigation-menu"><ul><li><button aria-controls="first">First</button></li>
    <li hidden><button aria-controls="hidden-panel">Hidden</button></li><li><a href="#end">Last</a></li></ul>
    <div data-popover><section id="first"><a href="#one">A link with several words</a></section>
    <section id="hidden-panel"><a href="#two">Two</a></section></div></nav>`, 'navigation-menu');
  const first = page.getByText('First', { exact: true });
  for (const dir of ['ltr', 'rtl']) {
    await page.locator('html').evaluate((el, direction) => { el.dir = direction; }, dir);
    await first.focus();
    await page.keyboard.press(dir === 'ltr' ? 'ArrowRight' : 'ArrowLeft');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Last');
    await first.focus();
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(() => document.activeElement.closest('#first'));
    assert.equal(await page.locator('#first a').evaluate(el => el.getClientRects().length), 1);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Last');
    assert.equal(await expanded(first), 'false');
  }
  await first.click();
  await page.locator('#first a').click({ delay: 150 });
  await page.waitForFunction(() => location.hash === '#one');
  assert.equal(await expanded(first), 'false');
}

async function nestedEscape(page) {
  await load(page, `<dialog><input id="outside-nav"><nav class="navigation-menu"><ul><li><button aria-controls="panel">Menu</button></li></ul>
    <div data-popover><section id="panel"><div class="select"><button aria-expanded="false"><span>Pick</span></button>
    <div data-popover aria-hidden="true"><div role="listbox"><div role="option" data-value="a">A</div></div></div>
    <input type="hidden"></div></section></div></nav></dialog>`, 'navigation-menu', 'select');
  await page.locator('dialog').evaluate(el => el.showModal());
  const menu = page.getByText('Menu', { exact: true });
  await menu.focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.activeElement.closest('.select'));
  await page.keyboard.press('ArrowDown');
  assert.equal(await expanded(page.locator('.select > button')), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await expanded(page.locator('.select > button')), 'false');
  assert.equal(await expanded(menu), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await expanded(menu), 'false');
  assert.equal(await page.locator('dialog').evaluate(el => el.open), true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog').open);
  await page.locator('dialog').evaluate(el => el.showModal());
  await page.locator('#outside-nav').focus();
  await menu.click();
  await page.keyboard.press('Escape');
  assert.equal(await expanded(menu), 'false');
  assert.equal(await page.locator('dialog').evaluate(el => el.open), true);
}

async function hoverCard(page) {
  await load(page, `<div class="popover"><button aria-expanded="false">Outer</button><div data-popover aria-hidden="true">
    <div class="hover-card"><button data-delay="0" data-close-delay="0">Preview</button>
    <div data-popover aria-hidden="true"><a href="#link">Read more</a></div></div></div></div>`, 'popover', 'hover-card');
  const outer = page.getByText('Outer', { exact: true });
  const trigger = page.getByText('Preview', { exact: true });
  const card = page.locator('.hover-card > [data-popover]');
  await outer.focus();
  await page.keyboard.press('Enter');
  await trigger.focus();
  await page.waitForFunction(() => document.querySelector('.hover-card > div').getAttribute('aria-hidden') === 'false');
  await page.getByText('Read more').focus();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await card.getAttribute('aria-hidden'), 'false');
  await page.keyboard.press('Escape');
  assert.equal(await card.getAttribute('aria-hidden'), 'true');
  assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
  assert.equal(await expanded(outer), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await expanded(outer), 'false');
}

async function drawerKeyboard(page) {
  await load(page, '<dialog class="drawer"><article><section><textarea aria-label="Note"></textarea></section><footer><button>Save</button></footer></article></dialog>', 'drawer');
  const dialog = page.locator('dialog');
  const panel = dialog.locator('article');
  await dialog.evaluate(el => {
    // Model a keyboard that shrinks and then pans the visible part of the page.
    Object.defineProperties(visualViewport, {
      height: { value: 300, configurable: true },
      offsetTop: { value: 0, writable: true },
      scale: { value: 1, writable: true },
    });
    el.showModal();
  });
  const panelBottom = () => panel.evaluate(el => Math.round(el.getBoundingClientRect().bottom));
  assert.equal(await panelBottom(), 300);
  assert.equal(await panel.evaluate(el => getComputedStyle(el).maxHeight), '240px');
  await page.evaluate(() => {
    visualViewport.offsetTop = 40;
    visualViewport.dispatchEvent(new Event('scroll'));
  });
  assert.equal(await panelBottom(), 340);
  await page.evaluate(() => {
    visualViewport.scale = 2;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  assert.equal(await panelBottom(), await page.evaluate(() => innerHeight));
  await dialog.evaluate(el => new Promise(resolve => {
    el.addEventListener('close', resolve, { once: true });
    el.close();
  }));
  await page.evaluate(() => {
    visualViewport.scale = 1;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  assert.equal(await dialog.evaluate(el => el.style.getPropertyValue('--_drawer-bottom')), '');
}

async function otp(page) {
  await load(page, `<div class="input-otp" data-input-otp-initialized><div><div><span data-active>1</span><span>2</span></div></div>
    <input aria-invalid="true"></div>`);
  await page.addStyleTag({ content: ".input-otp span { transition: none; }" });
  for (const dark of [false, true]) {
    await page.locator('html').evaluate((el, value) => el.classList.toggle('dark', value), dark);
    const slots = page.locator('.input-otp span');
    const input = page.locator('.input-otp input');
    await input.evaluate(el => el.removeAttribute('aria-invalid'));
    const valid = await slots.first().evaluate(el => getComputedStyle(el).borderBottomColor);
    await input.evaluate(el => el.setAttribute('aria-invalid', 'true'));
    const colors = await slots.evaluateAll(slots => slots.map(el => getComputedStyle(el).borderBottomColor));
    assert.notEqual(colors[0], valid, 'invalid state changes the active border');
    assert.equal(colors[0], colors[1], 'the active slot keeps the invalid border');
  }
}

async function conditionalStyles(page) {
  await load(page, `<div class="command"><header><input placeholder="Find"></header>
    <div role="menu"><div role="separator"></div></div></div>
    <details open><summary class="trace-line">Trace</summary><div>Details</div></details>
    <div class="field" data-orientation="horizontal"><input type="checkbox"><section>Description</section></div>`);
  const separator = page.locator('[role=separator]');
  await page.locator('.command input').fill('a');
  assert.equal(await separator.evaluate(el => getComputedStyle(el).display), 'none');
  await page.locator('.command input').fill('');
  assert.notEqual(await separator.evaluate(el => getComputedStyle(el).display), 'none');
  const overflow = await page.locator('details').evaluate(el => getComputedStyle(el, '::details-content').overflowX);
  assert.equal(overflow, 'clip');
  assert.equal(await page.locator('[type=checkbox]').evaluate(el => getComputedStyle(el).marginTop), '1px');
}

for (const engine of [chromium, firefox, webkit]) {
  const endpoint = engine === chromium && process.env.BASECOAT_CHROMIUM_CDP;
  const browser = endpoint ? await chromium.connectOverCDP(endpoint) : await engine.launch();
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    for (const check of [dropdown, contextMenu, contextMenuPosition, menubar, resizable, combinedControls, combobox, multipleSelection, navigation, nestedEscape, hoverCard, drawerKeyboard, otp, conditionalStyles]) {
      await check(page);
      console.log(`${engine.name()}: ${check.name} passed`);
    }
  } finally {
    await context.close();
    if (!endpoint) await browser.close();
  }
}

// Disconnect the borrowed CDP transport when the checks finish. Its browser belongs to the caller.
if (process.env.BASECOAT_CHROMIUM_CDP) process.exit(0);
