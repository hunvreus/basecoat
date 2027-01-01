// Run after npm run build. Set BASECOAT_CHROMIUM_CDP to reuse an existing browser.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';

const asset = name => fileURLToPath(new URL(`../dist/${name}`, import.meta.url));
const expanded = locator => locator.getAttribute('aria-expanded');
// With default keyboard settings, macOS WebKit uses Option+Tab to include links.
function tabToLink(page) {
  const macWebKit = process.platform === 'darwin' && page.context().browser().browserType().name() === 'webkit';
  return page.keyboard.press(macWebKit ? 'Alt+Tab' : 'Tab');
}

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
    <div role="menu"><fieldset disabled><button role="menuitem" id="inherited-disabled">Unavailable</button></fieldset>
    <div role="menuitemcheckbox" aria-checked="false" id="check">Check</div>
    <div role="menuitemradio" aria-disabled="true" aria-checked="true" id="old-radio">Old</div>
    <div role="group"><div role="menuitemradio" aria-disabled="true" aria-checked="true" id="other-radio">Other group</div></div>
    <div role="menuitemradio" aria-checked="false" id="radio">Radio</div></div></div></div><input id="after">`, 'dropdown-menu');
  const trigger = page.getByText('Actions');
  const menu = page.locator('.dropdown-menu [role="menu"]');
  await trigger.click();
  assert.equal(await menu.getAttribute('aria-activedescendant'), null);
  await page.locator('#inherited-disabled').dispatchEvent('click');
  assert.equal(await expanded(trigger), 'true');
  await page.keyboard.press('ArrowDown');
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'check');
  await page.evaluate(() => {
    const menu = document.querySelector('.dropdown-menu [role=menu]');
    menu.insertAdjacentHTML('afterbegin', '<div role="menuitem" id="extra">Extra</div>');
    document.querySelector('.dropdown-menu').refresh();
  });
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'check');
  await page.evaluate(() => {
    document.querySelector('#check').setAttribute('aria-disabled', 'true');
    document.querySelector('.dropdown-menu').refresh();
  });
  assert.equal(await menu.getAttribute('aria-activedescendant'), null);
  assert.equal(await page.locator('#check').evaluate(el => el.classList.contains('active')), false);
  await page.evaluate(() => {
    document.querySelector('#extra').remove();
    document.querySelector('#check').removeAttribute('aria-disabled');
    document.querySelector('.dropdown-menu').refresh();
  });
  await page.keyboard.press('ArrowDown');
  await menu.dispatchEvent('mouseleave');
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'check');
  await page.locator('#check').dispatchEvent('mousemove');
  await menu.dispatchEvent('mouseleave');
  assert.equal(await menu.getAttribute('aria-activedescendant'), null);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#check').getAttribute('aria-checked'), 'true');
  await trigger.press('ArrowUp');
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'radio');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#radio').getAttribute('aria-checked'), 'true');
  assert.equal(await page.locator('#old-radio').getAttribute('aria-checked'), 'false');
  assert.equal(await page.locator('#other-radio').getAttribute('aria-checked'), 'true');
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
  await page.keyboard.press('ArrowDown');
  await page.evaluate(() => basecoat.init('dropdown-menu', { force: true }));
  assert.equal(await menu.getAttribute('aria-activedescendant'), null);
  assert.equal(await menu.locator('.active').count(), 0);
  await trigger.click();
  await menu.evaluate(el => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = '<input><button>Inside</button>';
    el.append(dialog);
    dialog.showModal();
  });
  const dialogInput = page.locator('dialog input');
  await dialogInput.press('x');
  assert.equal(await dialogInput.inputValue(), 'x');
  await page.locator('dialog button').press('Enter');
  assert.equal(await expanded(trigger), 'true');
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
  await menu.dispatchEvent('pointerleave', { pointerType: 'mouse' });
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'item');
  await menu.dispatchEvent('pointermove', { pointerType: 'mouse' });
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'item');
  await page.locator('#item').dispatchEvent('pointermove', { pointerType: 'mouse' });
  await page.keyboard.press('v');
  await menu.dispatchEvent('pointerleave', { pointerType: 'mouse' });
  assert.equal(await menu.getAttribute('aria-activedescendant'), 'item');
  await page.locator('#item').dispatchEvent('pointermove', { pointerType: 'mouse' });
  await page.keyboard.press('z');
  await menu.dispatchEvent('pointerleave', { pointerType: 'mouse' });
  assert.equal(await menu.getAttribute('aria-activedescendant'), null);
  await page.keyboard.press('ArrowDown');
  const bounds = await menu.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.keyboard.press('ArrowDown');
  const keyboardItem = await menu.getAttribute('aria-activedescendant');
  await menu.evaluate(el => {
    el.style.left = '10px';
    el.style.top = '10px';
  });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await menu.getAttribute('aria-activedescendant'), keyboardItem);
  await page.keyboard.press('Home');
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
    await load(page, `<!doctype html><div class="context-menu"><div id="area" tabindex="0" aria-controls="motion-menu"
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
    assert.equal(await menu.isVisible(), true);
    await page.mouse.click(500, 350);
    assert.equal(await menu.isVisible(), false);
    assert.equal(await area.getAttribute('aria-expanded'), null);
    assert.ok(await area.evaluate(el => el === document.activeElement));
    await area.evaluate(el => {
      el.addEventListener('click', () => {
        if (!el.nextElementSibling.hidden) el.parentElement.close();
        else el.parentElement.open();
      });
    });
    await page.mouse.click(500, 350);
    assert.equal(await menu.isVisible(), true);
    await page.mouse.click(500, 350);
    assert.equal(await menu.isVisible(), false);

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
    <div data-popover role="menu" id="${name}">
      <div role="menuitemcheckbox" aria-checked="false" id="${name}-item"><span data-indicator>✓</span><span>Wrap</span></div>
      <div role="menuitem" data-inset><span>Reload</span><kbd>⌘R</kbd></div>
    </div></div>`).join('')}</div><input id="after">`, 'menubar');
  const root = page.locator('.menubar');
  const file = root.getByRole('menuitem', { name: 'File', exact: true });
  const edit = root.getByRole('menuitem', { name: 'Edit', exact: true });
  const unavailable = root.getByRole('menuitem', { name: 'Missing', exact: true });
  await unavailable.evaluate(button => { button.disabled = false; button.setAttribute('aria-disabled', 'true'); });
  await unavailable.press('ArrowLeft');
  assert.ok(await edit.evaluate(el => el === document.activeElement));
  for (const dir of ['ltr', 'rtl']) {
    await root.evaluate((el, dir) => { el.dir = dir; }, dir);
    await file.focus();
    await page.keyboard.press(dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
    assert.ok(await edit.evaluate(el => el === document.activeElement));
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#Edit').getAttribute('aria-activedescendant'), 'Edit-item');
    await page.locator('#Edit').dispatchEvent('pointerleave', { pointerType: 'mouse' });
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
  await root.evaluate(el => { el.style.marginInline = 'auto'; });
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
    const columns = await panel.evaluate(menu => {
      const rtl = getComputedStyle(menu).direction === 'rtl';
      const edge = (selector, side) => menu.querySelector(selector).getBoundingClientRect()[side];
      const start = rtl ? 'right' : 'left';
      const checkLabel = edge('[data-indicator] + span', start);
      const markerEnd = edge('[data-indicator]', rtl ? 'left' : 'right');
      return {
        labelOffset: checkLabel - edge('[data-inset] > span', start),
        markerGap: rtl ? markerEnd - checkLabel : checkLabel - markerEnd,
        shortcutPadding: getComputedStyle(menu.querySelector('kbd')).paddingInlineStart,
      };
    });
    assert.ok(Math.abs(columns.labelOffset) <= 1, `${dir}: inset and checkbox labels must align`);
    assert.ok(columns.markerGap > 0, `${dir}: indicator must precede its label`);
    assert.equal(columns.shortcutPadding, '0px');
    await page.keyboard.press('Escape');
  }
  // Authors choose the alignment for a trigger near an edge.
  for (const dir of ['ltr', 'rtl']) {
    await root.evaluate((el, dir) => { el.dir = dir; el.querySelector('#File').dataset.align = 'end'; }, dir);
    await file.press('Enter');
    const panel = page.locator('#File');
    await panel.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const edge = dir === 'ltr' ? 'right' : 'left';
    const bounds = await Promise.all([file, panel].map(el => el.evaluate((node, edge) => node.getBoundingClientRect()[edge], edge)));
    assert.ok(Math.abs(bounds[0] - bounds[1]) <= 1);
    await page.keyboard.press('Escape');
  }
}

async function scrollableMenus(page) {
  const items = Array.from({ length: 16 }, (_, i) => `<div role="menuitem">Action ${i}</div>`).join('');
  const examples = {
    menubar: `<div class="menubar" role="menubar"><div role="none">
      <button id="trigger" role="menuitem" aria-controls="file-list">File</button>
      <div data-popover role="menu" id="file-list" style="max-height:100px">${items}</div>
    </div></div>`,
    'dropdown-menu': `<div class="dropdown-menu"><button id="trigger">Actions</button>
      <div data-popover style="max-height:100px"><div role="menu">${items}</div></div>
    </div>`,
    'context-menu': `<div class="context-menu"><div id="trigger" tabindex="0">Area</div>
      <div role="menu" popover="manual" hidden style="max-height:100px">${items}</div>
    </div>`,
  };

  async function checkSelection(label) {
    const active = await page.getByRole('menu').evaluate(menu => {
      const panel = menu.closest('[data-popover]') || menu;
      const item = document.getElementById(menu.getAttribute('aria-activedescendant'));
      if (!item) return null;
      const bounds = panel.getBoundingClientRect();
      const rect = item.getBoundingClientRect();
      return {
        label: item.textContent,
        focused: document.activeElement === menu,
        visible: rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1,
      };
    });
    assert.deepEqual(active, { label, focused: true, visible: true });
  }

  // A pending scroll event from another fixture would dismiss the context menu.
  for (const [component, markup] of Object.entries(examples)) {
    await load(page, markup, component);
    const trigger = page.locator('#trigger');
    const context = component === 'context-menu';
    await trigger.press(context ? 'Shift+F10' : 'ArrowUp');
    if (context) await page.keyboard.press('End');
    await checkSelection('Action 15');
    await page.keyboard.press('Escape');
    await trigger.press(context ? 'Shift+F10' : 'ArrowDown');
    await checkSelection('Action 0');
    await page.keyboard.press('Escape');
  }
}

async function resizableFirstPaint(page) {
  await load(page, `<div class="resizable" dir="rtl" style="width:401px;height:201px;--resizable-size:20">
    <div></div><div role="separator"></div>
    <div class="resizable" style="--resizable-size:25"><div></div><div role="separator" aria-orientation="horizontal"></div>
      <div class="resizable"><div></div><div role="separator"></div><div></div></div>
    </div></div>`);
  const sizes = () => page.locator('.resizable').evaluateAll(groups => groups.map(group => {
    const rect = group.firstElementChild.getBoundingClientRect();
    return group.children[1].getAttribute('aria-orientation') === 'horizontal' ? rect.height : rect.width;
  }));
  const before = await sizes();
  assert.deepEqual(before, [80, 50, 159.5]);
  await page.addScriptTag({ path: asset('js/resizable.min.js') });
  await page.evaluate(() => basecoat.init('resizable'));
  assert.deepEqual(await sizes(), before);
  assert.deepEqual(await page.getByRole('separator').evaluateAll(handles => handles.map(el => el.getAttribute('aria-valuenow'))), ['20', '25', '50']);
  // Without the registered CSS property, a legacy or partial stylesheet may yield arbitrary text.
  await page.evaluate(() => {
    document.querySelectorAll('style').forEach(el => el.remove());
    const root = document.createElement('div');
    root.className = 'resizable';
    root.style.setProperty('--resizable-size', 'auto');
    root.innerHTML = '<div></div><div role="separator" id="fallback-size"></div><div></div>';
    document.body.append(root);
    basecoat.init('resizable');
  });
  const fallback = page.locator('#fallback-size');
  assert.equal(await fallback.getAttribute('aria-valuenow'), '50');
  await fallback.press('ArrowRight');
  assert.equal(await fallback.getAttribute('aria-valuenow'), '55');
}

async function resizable(page) {
  await load(page, `<div class="resizable" style="width:480px;height:300px"><div id="files"><div style="padding:24px">Files</div></div>
    <div role="separator" tabindex="0" aria-label="Files" aria-controls="files" aria-valuenow="35"></div><div>Preview</div></div>`, 'resizable');
  const handle = page.getByRole('separator');
  const root = page.locator('.resizable');
  const groupPanels = root.locator(':scope > :first-child, :scope > :last-child');
  const value = async () => Number(await handle.getAttribute('aria-valuenow'));
  assert.equal(await value(), 35);
  assert.equal(await groupPanels.first().evaluate(el => getComputedStyle(el).overflow), 'clip');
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
  await handle.press('ArrowRight');
  assert.equal(await value(), 15);

  // Exercise keyboard and drag behavior below with a freshly inserted separator.
  await handle.evaluate(el => {
    el.outerHTML = '<div role="separator" aria-label="Files" aria-controls="files" aria-valuemin="20"></div>';
  });
  assert.equal(await value(), 20);
  assert.equal(await handle.getAttribute('tabindex'), '0');
  await handle.evaluate(el => {
    el.setAttribute('aria-valuemin', '0');
    el.parentElement.refresh();
  });
  await handle.press('ArrowRight');
  assert.equal(await value(), 25);
  await root.evaluate(el => {
    el.children[1].outerHTML = '<div role="separator" aria-label="Files" aria-controls="files" aria-valuenow="20"></div>';
    el.setSize(75);
  });
  assert.equal(await value(), 75);
  await handle.evaluate(el => el.replaceWith(el.cloneNode(true)));
  await handle.press('ArrowLeft');
  assert.equal(await value(), 70);
  for (const orientation of ['vertical', 'horizontal']) {
    await handle.evaluate((el, orientation) => el.setAttribute('aria-orientation', orientation), orientation);
    for (const dir of ['ltr', 'rtl']) {
      await root.evaluate((el, dir) => { el.dir = dir; el.setSize(35); }, dir);
      await handle.press(orientation === 'horizontal' ? 'ArrowDown' : 'ArrowRight');
      assert.equal(await value(), dir === 'rtl' && orientation === 'vertical' ? 30 : 40);
      await handle.press('Home');
      assert.equal(await value(), 0);
      await handle.press('End');
      assert.equal(await value(), 100);
      const axis = orientation === 'horizontal' ? 'height' : 'width';
      for (const [size, expectedPanel] of [[0, 0], [100, 1]]) {
        await root.evaluate((el, size) => el.setSize(size), size);
        const sizes = await groupPanels.evaluateAll((els, axis) => els.map(el => el.getBoundingClientRect()[axis]), axis);
        assert.ok(sizes[expectedPanel] < 0.1, `panel ${expectedPanel} is closed at ${size}%`);
        assert.deepEqual(await groupPanels.evaluateAll(els => els.map(el => el.inert)), size === 0 ? [true, false] : [false, true]);
      }
      // Drag to each end, then drag away from the closed position.
      for (const size of [0, 100]) {
        await root.evaluate(el => el.setSize(50));
        const bounds = await root.boundingBox();
        const grip = await handle.boundingBox();
        const x = grip.x + grip.width / 2;
        const y = grip.y + grip.height / 2;
        const reverse = orientation === 'vertical' && dir === 'rtl';
        const end = (size === 100) !== reverse;
        await page.mouse.move(x, y);
        await page.mouse.down();
        if (orientation === 'horizontal') await page.mouse.move(x, end ? bounds.y + bounds.height + 2 : Math.max(0, bounds.y - 2));
        else await page.mouse.move(end ? bounds.x + bounds.width + 2 : Math.max(0, bounds.x - 2), y);
        await page.mouse.up();
        assert.equal(await value(), size, `${orientation} ${dir} drag to ${size}%`);
        const outside = await handle.evaluate((el, { orientation, end }) => {
          const bounds = el.parentElement.getBoundingClientRect();
          const x = orientation === 'vertical' ? (end ? bounds.right + 1 : bounds.left - 1) : bounds.left + bounds.width / 2;
          const y = orientation === 'horizontal' ? (end ? bounds.bottom + 1 : bounds.top - 1) : bounds.top + bounds.height / 2;
          return document.elementFromPoint(x, y) === el;
        }, { orientation, end });
        assert.equal(outside, false, 'separator hit area is clipped at the group boundary');
        const closedGrip = await handle.boundingBox();
        const closedX = closedGrip.x + closedGrip.width / 2;
        const closedY = closedGrip.y + closedGrip.height / 2;
        await page.mouse.move(closedX, closedY);
        await page.mouse.down();
        if (orientation === 'horizontal') await page.mouse.move(closedX, bounds.y + bounds.height / 2);
        else await page.mouse.move(bounds.x + bounds.width / 2, closedY);
        await page.mouse.up();
        assert.ok(Math.abs(await value() - 50) < 1, 'closed panel can be reopened by dragging');
      }
      await root.evaluate(el => el.setSize(50));
      assert.deepEqual(await groupPanels.evaluateAll(els => els.map(el => el.inert)), [false, false]);
      const box = await handle.boundingBox();
      assert.equal(box[axis], 1);
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (orientation === 'vertical' ? 50 : 0), y + (orientation === 'horizontal' ? 50 : 0));
      await page.mouse.up();
      const result = await value();
      assert.ok(orientation === 'vertical' && dir === 'rtl' ? result < 50 : result > 50);
      assert.equal(Math.round(result * 10) / 10, result);
      const sizes = await groupPanels.evaluateAll((els, axis) => els.map(el => el.getBoundingClientRect()[axis]), axis);
      assert.ok(Math.abs(sizes[0] / (sizes[0] + sizes[1]) * 100 - result) < 0.1);
    }
  }
  await root.evaluate(el => { el.setSize(-30); basecoat.init('resizable', { force: true }); });
  assert.equal(await value(), 0);
  await handle.press('ArrowDown');
  assert.equal(await value(), 5);
  // Explicit bounds remain effective, including after forced reinitialization.
  await handle.evaluate(el => {
    el.setAttribute('aria-valuemin', '20');
    el.setAttribute('aria-valuemax', '80');
  });
  await page.evaluate(() => basecoat.init('resizable', { force: true }));
  assert.equal(await value(), 20);
  await handle.press('End');
  assert.equal(await value(), 80);
  await handle.evaluate(el => {
    el.setAttribute('aria-valuemin', '0');
    el.setAttribute('aria-valuemax', '100');
  });
  await page.evaluate(() => basecoat.init('resizable', { force: true }));
  await root.evaluate(el => el.setSize(1));
  await root.evaluate(el => {
    const inner = el.firstElementChild;
    inner.className = 'resizable';
    inner.innerHTML = '<div>A</div><div role="separator"></div><div>B</div>';
    basecoat.init('resizable');
    inner.setSize(80);
  });
  const height = await page.locator('#files').evaluate(el => el.getBoundingClientRect().height);
  assert.ok(Math.abs(height - 299 * 0.01) < 1);

  await load(page, `<div class="resizable" style="width:300px;height:100px"><section><button>First</button></section>
    <div role="separator" tabindex="0"></div><section inert><button>Second</button></section></div>`, 'resizable');
  const panels = page.locator('.resizable > section');
  await page.locator('.resizable').evaluate(el => el.setSize(0));
  assert.deepEqual(await panels.evaluateAll(els => els.map(el => el.inert)), [true, true]);
  await page.locator('.resizable').evaluate(el => el.setSize(50));
  assert.deepEqual(await panels.evaluateAll(els => els.map(el => el.inert)), [false, true]);
  await panels.first().evaluate(el => { el.inert = true; });
  await page.locator('.resizable').evaluate(el => el.setSize(40));
  assert.deepEqual(await panels.evaluateAll(els => els.map(el => el.inert)), [true, true]);
  await panels.first().evaluate(el => { el.inert = false; });
  await page.locator('.resizable').evaluate(el => el.setSize(0));
  await panels.first().evaluate(el => { el.inert = false; });
  await page.waitForFunction(() => document.querySelector('.resizable > section').inert);
  await page.locator('.resizable').evaluate(el => {
    el.firstElementChild.replaceWith(document.createElement('section'));
  });
  await page.waitForFunction(() => document.querySelector('.resizable > section').inert);
  await page.locator('.resizable').evaluate(el => { el.setSize(0); el._destroy(); });
  assert.deepEqual(await panels.evaluateAll(els => els.map(el => el.inert)), [false, true]);

  await load(page, `<div class="resizable" id="group-a"><section id="moved"></section><div role="separator"></div><section></section></div>
    <div class="resizable" id="group-b"><section></section><div role="separator"></div><section></section></div>`, 'resizable');
  await page.evaluate(() => {
    const a = document.querySelector('#group-a'), b = document.querySelector('#group-b');
    a.setSize(0);
    b.setSize(0);
    b.firstElementChild.replaceWith(a.firstElementChild);
  });
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)));
  assert.equal(await page.locator('#moved').evaluate(el => el.inert), true);
}

async function combinedControls(page) {
  for (const bundle of ['all.js', 'all.min.js']) {
    await page.goto('about:blank');
    await page.setContent('<main></main>');
    await page.addStyleTag({ path: asset('basecoat-vega.cdn.min.css') });
    await page.addScriptTag({ path: asset(`js/${bundle}`) });
    assert.equal(await page.evaluate(() => typeof basecoat.calendar), 'undefined');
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
      assert.equal(await handle.getAttribute('aria-valuenow'), '0');
    }
    const detached = await page.locator('main').elementHandle();
    await detached.evaluate(el => el.remove());
    assert.ok(await detached.evaluate(el => !el.querySelector('[data-basecoat-component]')));
  }
}

async function combobox(page) {
  const form = '<form onsubmit="event.preventDefault(); this.dataset.submitted = true">';
  const submitted = () => page.locator('form').getAttribute('data-submitted');
  await load(page, `${form}<div class="combobox"><div class="input-group">
    <input role="combobox" aria-expanded="false"><button type="button" aria-haspopup="listbox">Toggle</button></div>
    <div data-popover aria-hidden="true"><div role="listbox"><div role="group"><span>Fruit</span>
    <div role="option" data-value="a">Apple</div><div role="option" data-value="b">Berry</div></div></div></div><input type="hidden"></div>
    </form><input id="outside">`, 'combobox');
  const input = page.getByRole('combobox');
  await input.click();
  await page.getByText('Fruit', { exact: true }).click();
  assert.equal(await input.evaluate(el => document.activeElement === el), true);
  await page.getByText('Toggle').click();
  assert.equal(await expanded(input), 'false');
  await input.click();
  await input.press('Home');
  await input.press('ArrowDown');
  await input.press('Enter');
  assert.equal(await page.locator('.combobox input[type=hidden]').inputValue(), 'b');
  await input.click();
  await page.locator('#outside').focus();
  assert.equal(await expanded(input), 'false');

  // Typing into a focused closed combobox with a selected value must preserve typed text (#245).
  await input.focus();
  await input.fill('App');
  assert.equal(await input.inputValue(), 'App');
  assert.equal(await expanded(input), 'true');
  assert.equal(await page.locator('.combobox [role="option"]:not([aria-hidden="true"])').count(), 1);
  assert.equal(await page.locator('.combobox input[type=hidden]').inputValue(), '');

  await input.press('Enter');
  assert.equal(await submitted(), 'true');

  // Popup combobox: clicking the trigger must focus the search input inside [data-popover] immediately.
  await load(page, `${form}<div class="combobox"><button type="button" aria-haspopup="listbox" aria-expanded="false"><span data-value data-placeholder="Choose fruit">Choose fruit</span></button>
    <div data-popover aria-hidden="true"><input type="text" role="combobox" aria-expanded="false"><div role="listbox">
    <div role="option" data-value="a">Apple</div><div role="option" data-value="b">Berry</div></div></div><input type="hidden" name="fruit"></div></form>
    <button id="outside" style="position:fixed;bottom:0">Outside</button>`, 'combobox');
  const popup = page.locator('.combobox [data-popover]');
  await popup.waitFor({ state: 'hidden' });
  const trigger = page.locator('.combobox > button');
  await trigger.click();
  const popupInput = page.locator('.combobox [data-popover] input[role="combobox"]');
  assert.equal(await popupInput.evaluate(el => document.activeElement === el), true);
  await page.keyboard.type('Ber');
  assert.equal(await popupInput.inputValue(), 'Ber');
  assert.equal(await page.locator('.combobox [role="option"]:not([aria-hidden="true"])').count(), 1);
  // The popup search must never submit its enclosing form (#257).
  await popupInput.press('Enter');
  assert.equal(await submitted(), null);
  assert.equal(await expanded(trigger), 'true');
  await popupInput.press('ArrowDown');
  await popupInput.press('Enter');
  assert.equal(await submitted(), null);
  assert.equal(await trigger.textContent(), 'Berry');

  // A popup search filters the list without editing the committed value (#256).
  const submittedFruit = () => page.locator('form').evaluate(form => new FormData(form).get('fruit'));
  await page.locator('.combobox').evaluate(root => { root.dataset.autoHighlight = 'true'; });
  for (const dismiss of ['escape', 'outside']) {
    await trigger.click();
    await popupInput.fill('x');
    await popupInput.press('Enter');
    assert.equal(await submitted(), null);
    assert.equal(await expanded(trigger), 'true');
    assert.equal(await trigger.textContent(), 'Berry');
    assert.equal(await submittedFruit(), 'b');
    if (dismiss === 'escape') await popupInput.press('Escape');
    else await page.locator('#outside').click();
    assert.equal(await expanded(trigger), 'false');
    assert.equal(await trigger.textContent(), 'Berry');
    assert.equal(await submittedFruit(), 'b');
  }
  await trigger.click();
  assert.equal(await popupInput.inputValue(), '');
  assert.equal(await page.getByRole('option', { selected: true }).textContent(), 'Berry');
  await popupInput.fill('App');
  await page.getByRole('option', { name: 'Apple' }).click();
  assert.equal(await trigger.textContent(), 'Apple');
  assert.equal(await submittedFruit(), 'a');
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
  await load(page, `<fieldset><nav class="navigation-menu"><ul>
    <li><button aria-controls="first">First<svg viewBox="0 0 24 24"></svg></button>
      <div id="first" data-popover aria-hidden="true"><ul><li><a href="#one">A link with several words</a></li></ul></div></li>
    <li hidden><button aria-controls="hidden-panel">Hidden</button>
      <div id="hidden-panel" data-popover aria-hidden="true"><ul><li><a href="#two">Two</a></li></ul></div></li>
    <li><a href="#end">Last</a></li>
  </ul></nav></fieldset>`, 'navigation-menu');
  assert.equal(await page.locator('.navigation-menu button svg').first().evaluate(el => getComputedStyle(el).transitionProperty), 'none');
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
    await tabToLink(page);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Last');
    assert.equal(await expanded(first), 'false');
  }
  await first.click();
  await page.locator('#first a').click({ delay: 150 });
  await page.waitForFunction(() => location.hash === '#one');
  assert.equal(await expanded(first), 'false');
  await page.locator('fieldset').evaluate(el => { el.disabled = true; });
  await first.hover();
  // Let the delayed mouse-open handler run.
  await page.waitForTimeout(100);
  assert.equal(await expanded(first), 'false');
  const last = page.getByRole('link', { name: 'Last' });
  await last.evaluate(el => el.parentElement.insertAdjacentHTML('afterend', '<li><a href="#help">Help</a></li>'));
  await page.getByRole('link', { name: 'Help' }).focus();
  await page.keyboard.press('Home');
  assert.ok(await last.evaluate(el => el === document.activeElement));
}

async function nestedEscape(page) {
  await load(page, `<dialog><input id="outside-nav"><nav class="navigation-menu"><ul><li><button aria-controls="panel">Menu</button>
    <div id="panel" data-popover aria-hidden="true"><section><div class="select"><button aria-expanded="false"><span>Pick</span></button>
    <div data-popover aria-hidden="true"><div role="listbox"><div role="option" data-value="a">A</div></div></div>
    <input type="hidden"></div></section></div></li></ul></nav></dialog>`, 'navigation-menu', 'select');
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
  await page.goto('about:blank');
  await page.addStyleTag({ path: asset('basecoat-sera.cdn.min.css') });
  await page.evaluate(() => {
    document.body.innerHTML = `<input id="before"><p>Meet <span class="hover-card"><a href="#profile">Alex Rivera</a><span data-popover>Maintains Basecoat.</span></span> and the team.</p>`;
  });
  const trigger = page.getByRole('link');
  const panel = page.locator('[data-popover]');
  assert.equal(await trigger.locator('..').evaluate(el => getComputedStyle(el).display), 'inline');
  assert.equal(await panel.isVisible(), false);
  assert.equal(await panel.evaluate(el => getComputedStyle(el).scale), '0.95');
  await page.locator('#before').focus();
  await tabToLink(page);
  assert.ok(await trigger.evaluate(el => el === document.activeElement && el.matches(':focus-visible')));
  await panel.waitFor({ state: 'visible' });
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-popover]')).scale === '1');
  await trigger.blur();
  await panel.waitFor({ state: 'hidden' });
  await trigger.hover();
  await panel.waitFor({ state: 'visible' });
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-popover]')).scale === '1');
  const box = await panel.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 2, { steps: 12 });
  assert.equal(await panel.isVisible(), true);
  await page.mouse.move(600, 400);
  await panel.waitFor({ state: 'hidden' });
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

async function otpReset(page) {
  const otp = '<div class="input-otp"><input type="text" name="code" maxlength="2"><div><div><span></span><span></span></div></div></div>';
  for (const move of [true, false]) {
    await load(page, `<form id="original">${move ? otp : ''}</form>${move ? '' : otp}
      <form id="owner"><button type="reset">Reset code</button></form>`, 'input-otp');
    const input = page.locator('.input-otp input');
    await input.evaluate((el, move) => {
      const owner = document.querySelector('#owner');
      if (move) owner.prepend(el.parentElement);
      else el.setAttribute('form', owner.id);
    }, move);
    await input.fill('12');
    if (!move) await input.evaluate(el => { el.defaultValue = '34'; });
    const reset = page.getByRole('button', { name: 'Reset code' });
    await reset.focus();
    const state = () => page.evaluate(() => [
      new FormData(document.querySelector('#owner')).get('code'),
      document.querySelector('.input-otp > div').textContent,
    ]);
    assert.deepEqual(await state(), ['12', '12']);
    await page.locator('#owner').evaluate(form => form.addEventListener('reset', e => e.preventDefault(), { once: true }));
    await reset.click();
    assert.deepEqual(await state(), ['12', '12']);
    await reset.click();
    const expected = move ? '' : '34';
    await page.waitForFunction(value => document.querySelector('.input-otp > div').textContent === value, expected, { timeout: 3000 });
    assert.deepEqual(await state(), [expected, expected]);
  }
}

async function conditionalStyles(page) {
  await load(page, `<div class="command"><header><input placeholder="Find"></header>
    <div role="menu"><div role="separator"></div></div></div>
    <details open><summary class="trace-line">Trace</summary><div>Details</div></details>
    <div class="alert"><p>Open <a href="#settings">settings</a> to continue.</p></div>
    <div class="field"><p>Use your <span><strong>work</strong> address</span>.</p></div>
    <div class="field" data-orientation="horizontal"><input type="checkbox"><section>Description</section></div>
    <fieldset class="fieldset" id="radio-fields"><legend>Radio</legend><div role="radiogroup"><div class="field"><input type="radio"></div></div></fieldset>
    <fieldset class="fieldset" id="checkbox-fields"><legend>Checkbox</legend><div role="group"><div class="field"><input type="checkbox"></div></div></fieldset>`);
  const separator = page.locator('[role=separator]');
  await page.locator('.command input').fill('a');
  assert.equal(await separator.evaluate(el => getComputedStyle(el).display), 'none');
  await page.locator('.command input').fill('');
  assert.notEqual(await separator.evaluate(el => getComputedStyle(el).display), 'none');
  for (const description of await page.locator('.alert > p, .field > p').all()) {
    const tops = await description.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return Array.from(range.getClientRects(), rect => rect.top);
    });
    assert.ok(Math.max(...tops) - Math.min(...tops) < 2, 'inline content stays on one line when it fits');
  }
  const overflow = await page.locator('details').evaluate(el => getComputedStyle(el, '::details-content').overflowX);
  assert.equal(overflow, 'clip');
  assert.equal(await page.locator('.field[data-orientation] > [type=checkbox]').evaluate(el => getComputedStyle(el).marginTop), '1px');
  for (const id of ['radio-fields', 'checkbox-fields']) {
    assert.equal(await page.locator('#' + id).evaluate(el => getComputedStyle(el).rowGap), '12px');
  }
}

async function commandAndUnavailableItems(page) {
  await load(page, `<div class="command"><header><input role="combobox" aria-controls="commands"></header>
    <div role="listbox" id="commands"><a role="option" aria-disabled="true" href="#unavailable">Unavailable</a>
    <div role="option">Open</div></div></div><input id="after" aria-label="Next field">
    <div class="dropdown-menu"><button>Actions</button><div data-popover><div role="menu">
    <a id="disabled-link" href="#disabled" role="menuitem" aria-disabled="true">Disabled</a>
    <div hidden><button role="menuitem">Hidden</button></div><button role="menuitem" id="visible">Visible</button>
    </div></div></div>`, 'command', 'dropdown-menu');
  const input = page.getByRole('combobox');
  await input.focus();
  await input.press('ArrowDown');
  assert.equal(await input.evaluate(el => document.getElementById(el.getAttribute('aria-activedescendant')).textContent), 'Open');
  await input.press('Tab');
  assert.equal(await page.locator('#after').evaluate(el => el === document.activeElement), true);
  await page.getByText('Unavailable').evaluate(el => el.click());
  assert.equal(new URL(page.url()).hash, '');
  const trigger = page.getByRole('button', { name: 'Actions' });
  await trigger.press('ArrowDown');
  assert.equal(await page.getByRole('menu').getAttribute('aria-activedescendant'), 'visible');
  await page.locator('#visible').evaluate(el => {
    el.hidden = true;
    el.onclick = () => { document.body.dataset.activated = 'true'; };
  });
  await trigger.press('Enter'); // The menu may still be moving focus off its trigger.
  assert.equal(await expanded(trigger), 'true');
  assert.equal(await page.locator('body').getAttribute('data-activated'), null);
  const disabledLink = page.locator('#disabled-link');
  for (const type of ['click', 'auxclick']) {
    assert.deepEqual(await disabledLink.evaluate((link, type) => {
      let activated = false;
      link.addEventListener(type, () => { activated = true; }, { once: true });
      const allowed = link.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: type === 'auxclick' ? 1 : 0 }));
      return [activated, allowed];
    }, type), [false, false]);
  }
  await disabledLink.focus();
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash, '');
  assert.equal(await expanded(trigger), 'true');
}

async function hiddenCommandOptions(page) {
  for (const mode of ['auto', 'manual']) {
    await load(page, `<dialog><div class="command" data-filter="${mode}"><header><input role="combobox"></header>
      <div role="listbox"><a hidden role="option" href="#hidden">Hidden</a>
      <div hidden><a role="option" href="#group">Grouped</a></div>
      <a role="option" id="one" href="#one">One</a><a role="option" id="two" href="#two">Two</a></div>
      </div></dialog>`, 'command');
    await page.locator('dialog').evaluate(dialog => dialog.showModal());
    const input = page.getByRole('combobox');
    await input.focus();
    assert.equal(await input.getAttribute('aria-activedescendant'), 'one');
    await page.locator('#one').evaluate(el => { el.hidden = true; });
    await input.press('Enter');
    assert.equal(new URL(page.url()).hash, '');
    await input.press('Home');
    assert.equal(await input.getAttribute('aria-activedescendant'), 'two');
    await input.press('Enter');
    assert.equal(new URL(page.url()).hash, '#two');
  }
}

async function commandEmptyState(page) {
  await load(page, `<div class="command"><header><input></header><div role="listbox">
    <div role="group"><span data-group-label>Files</span><div role="option" hidden>Secret</div></div>
    <div hidden><div role="option">Archived</div></div></div></div>`, 'command');
  assert.equal(await page.locator('[data-group-label]').isVisible(), false);
  const content = () => page.locator('[role=listbox]').evaluate(el => getComputedStyle(el, '::before').content);
  assert.equal(await content(), '"No results found"');
  await page.locator('[role=option]').first().evaluate(el => { el.hidden = false; });
  assert.equal(await page.locator('[data-group-label]').isVisible(), true);
  assert.equal(await content(), 'none');
}

async function menubarInDisabledFieldset(page) {
  await load(page, `<input id="before"><fieldset disabled><div class="menubar" role="menubar">
    <div><button role="menuitem" aria-controls="skip" disabled>Unavailable</button><div id="skip" role="menu" data-popover></div></div>
    <div><button role="menuitem" aria-controls="file" id="trigger">File</button>
    <div id="file" role="menu" data-popover><button role="menuitem" id="new">New</button></div></div>
    </div></fieldset><input id="after">`, 'menubar');
  const before = page.locator('#before');
  await before.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'after');
  await page.locator('fieldset').evaluate(el => { el.disabled = false; });
  await before.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'trigger');
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('#file').getAttribute('aria-activedescendant'), 'new');
}

async function formReset(page) {
  const options = '<div role="option" data-value="a">Apple</div><div role="option" data-value="b">Berry</div>';
  await load(page, `<form><div class="select"><button type="button"><span></span></button>
    <div data-popover><div role="listbox">${options}</div></div><input type="hidden" name="fruit" value="a"></div>
    <div class="combobox" data-auto-highlight="true"><input role="combobox"><div data-popover><div role="listbox" aria-multiselectable="true">${options}</div></div>
    <input type="hidden" name="fruits" value='["a"]'></div><input type="range" value="20"><button type="reset">Reset choices</button></form>`, 'select', 'combobox', 'range');
  const reset = async cancel => page.locator('form').evaluate(async (form, cancel) => {
    form.querySelector('.select').select('b');
    form.querySelector('.combobox').select('b');
    const range = form.querySelector('input[type=range]');
    range.value = '80';
    range.dispatchEvent(new Event('input'));
    if (cancel) form.addEventListener('reset', e => e.preventDefault(), { once: true });
    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    const data = new FormData(form);
    return [data.get('fruit'), form.querySelector('.select button span').textContent, JSON.parse(data.get('fruits')),
      form.querySelectorAll('.combobox-chip').length, range.value, range.style.getPropertyValue('--slider-value')];
  }, cancel);
  assert.deepEqual(await reset(true), ['b', 'Berry', ['a', 'b'], 2, '80', '80%']);
  assert.deepEqual(await reset(false), ['a', 'Apple', ['a'], 1, '20', '20%']);
  assert.equal(await page.locator('.combobox input[role=combobox]').getAttribute('aria-activedescendant'), null);
  assert.equal(await page.locator('.combobox [role=option].active').count(), 0);
  await reset(true);
  await page.getByRole('button', { name: 'Reset choices' }).click();
  await page.waitForFunction(() => document.querySelector('input[type=range]').style.getPropertyValue('--slider-value') === '20%');
  assert.deepEqual(await page.locator('form').evaluate(form => [...new FormData(form).values()]), ['a', '["a"]']);

  // Reparent the live controls without reinitializing their instances.
  await page.locator('form').evaluate(form => {
    const moved = document.createElement('form');
    form.after(moved);
    moved.append(...form.children);
  });
  const moved = page.locator('form').last();
  await moved.evaluate(form => {
    form.querySelector('.select').select('b');
    form.querySelector('.combobox').select('b');
    const range = form.querySelector('[type=range]');
    range.value = '80';
    range.dispatchEvent(new Event('input'));
  });
  await moved.getByRole('button', { name: 'Reset choices' }).click();
  await page.waitForFunction(() => document.querySelector('.select button span').textContent === 'Apple');
  assert.deepEqual(await moved.evaluate(form => [
    ...new FormData(form).values(), form.querySelectorAll('.combobox-chip').length,
    form.querySelector('[type=range]').style.getPropertyValue('--slider-value'),
  ]), ['a', '["a"]', 1, '20%']);
}

async function standaloneCalendar(page) {
  await load(page, '<form><div class="calendar"><input hidden name="date" value="2026-01-01" data-month-selector-type="dropdown"></div></form>');
  await page.addScriptTag({ path: fileURLToPath(import.meta.resolve('flatpickr/dist/flatpickr.min.js')) });
  await page.addScriptTag({ path: asset('js/date-picker.min.js') });
  await page.evaluate(() => basecoat.initAll());
  await page.getByRole('button', { name: 'January 12, 2026', exact: true }).click();
  assert.equal(await page.evaluate(() => new FormData(document.querySelector('form')).get('date')), '2026-01-12');
  const month = page.locator('.calendar select');
  const year = page.locator('.calendar .cur-year');
  assert.equal(await year.isEditable(), true);
  for (const control of [month, year]) {
    const style = await control.evaluate(el => {
      const s = getComputedStyle(el);
      return [s.borderTopWidth, s.backgroundColor, s.boxShadow, s.paddingInlineStart];
    });
    assert.deepEqual(style, ['0px', 'rgba(0, 0, 0, 0)', 'none', '0px']);
  }
  for (const dir of ['ltr', 'rtl']) {
    const [appearance, image, position] = await month.evaluate((el, dir) => {
      el.closest('.calendar').dir = dir;
      const style = getComputedStyle(el);
      return [style.appearance, style.backgroundImage, style.backgroundPositionX];
    }, dir);
    assert.equal(appearance, 'none');
    assert.match(image, /image\/svg/);
    assert.equal(position.includes('100%') || position.startsWith('right'), dir === 'ltr');
    assert.equal(await month.evaluate(el => el.offsetHeight), await year.evaluate(el => el.offsetHeight));
  }
  await month.selectOption('1');
  await page.getByRole('button', { name: 'February 12, 2026', exact: true }).click();
  assert.equal(await page.evaluate(() => new FormData(document.querySelector('form')).get('date')), '2026-02-12');
}

async function unavailableSavedDate(page) {
  await load(page, `<form class="date-picker"><input type="date" name="date" value="2024-06-12" hidden>
    <input id="editor" data-date-format="F d, Y" data-min-date="January 01, 2025">
    <div class="popover"><button type="button"><span>Pick a date</span></button>
    <div data-popover><div class="calendar"></div></div></div></form>`);
  await page.addScriptTag({ path: fileURLToPath(import.meta.resolve('flatpickr/dist/flatpickr.min.js')) });
  await page.addScriptTag({ path: asset('js/date-picker.min.js') });
  await page.evaluate(() => basecoat.init('date-picker'));
  const editor = page.locator('#editor');
  const state = () => editor.evaluate(el => [el.value, el.form.checkValidity(), new FormData(el.form).get('date'),
    el._flatpickr.selectedDates.length, el.form.querySelector('button span').textContent]);
  const invalid = ['June 12, 2024', false, '', 0, 'Pick a date'];
  assert.deepEqual(await state(), invalid);
  await editor.fill('June 12, 2025');
  await editor.press('Tab');
  assert.deepEqual((await state()).slice(1, 4), [true, '2025-06-12', 1]);
  await editor.evaluate(el => el.form.reset());
  await page.waitForFunction(() => document.querySelector('#editor').validity.customError);
  assert.deepEqual(await state(), invalid);
}

async function calendarAndDatePicker(page) {
  await load(page, `<form class="date-picker" lang="EN-US">
    <input type="date" name="date" value="2025-06-01" hidden>
    <input id="editor" aria-label="Subscription date" data-date-format="F d, Y">
    <div class="popover"><button type="button" aria-expanded="false" aria-haspopup="dialog" aria-controls="dates" aria-label="Choose date"><span>Pick a date</span></button>
      <div id="dates" data-popover role="dialog" aria-label="Date" aria-hidden="true"><div class="calendar"></div></div>
    </div></form><input id="after-date" aria-label="After date">
    <form class="date-picker" data-stay-open>
      <input type="date" name="start" hidden><input type="date" name="end" hidden>
      <div class="popover"><button type="button" aria-expanded="false" aria-controls="range-popup"><span>Range</span></button>
        <div id="range-popup" data-popover role="dialog" aria-label="Range" aria-hidden="true"><div class="calendar"><input hidden></div></div>
      </div></form>
    <dialog id="inline-calendar"><div class="calendar" lang="AR" dir="rtl"><input hidden></div></dialog>`, 'popover', 'date-picker');
  for (const script of ['dist/flatpickr.min.js', 'dist/l10n/ar.js']) {
    await page.addScriptTag({ path: fileURLToPath(import.meta.resolve('flatpickr/' + script)) });
  }
  await page.evaluate(() => {
    basecoat.init('date-picker');
    basecoat.init('calendar'); // Exercise an English editor after Arabic initializes.
  });
  const editor = page.locator('#editor');
  const value = page.locator('[name=date]');
  const dateTrigger = page.getByRole('button', { name: 'Choose date' });
  await dateTrigger.press('ArrowDown');
  assert.ok(await page.locator('#dates .flatpickr-day:focus').count());
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => document.querySelector('#dates').inert);
  assert.equal(await expanded(dateTrigger), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'after-date');
  await editor.fill('June 15, 2025');
  await editor.evaluate(el => el.setSelectionRange(7, 7));
  await editor.press('Backspace');
  assert.equal(await editor.evaluate(el => el.selectionStart), 6);
  assert.equal(await value.inputValue(), '2025-06-01');
  assert.equal(await dateTrigger.textContent(), 'June 1, 2025');
  await editor.fill('');
  assert.equal(await dateTrigger.textContent(), 'Pick a date');
  assert.equal(await dateTrigger.getAttribute('data-empty'), '');
  await editor.fill('February 29, 2024');
  await editor.press('Enter');
  assert.equal(await value.inputValue(), '2024-02-29');
  assert.equal(await editor.evaluate(el => el === document.activeElement), true);
  await editor.fill('February 29, 2025');
  await editor.press('Tab');
  assert.equal(await value.inputValue(), '');
  assert.equal(await editor.inputValue(), 'February 29, 2025');
  assert.equal(await page.locator('#dates .selected').count(), 0);
  await editor.evaluate(el => el._flatpickr.set('minDate', new Date(2025, 0, 1)));
  const errors = [];
  const recordError = error => errors.push(error.message);
  page.on('pageerror', recordError);
  for (const key of ['Enter', 'Tab']) {
    await editor.fill('June 12, 2025');
    await editor.fill('January 10, 2024');
    await editor.press(key);
    assert.deepEqual(await editor.evaluate(el => [
      el.value, el.form.checkValidity(), new FormData(el.form).get('date'), el._flatpickr.selectedDates.length,
    ]), ['January 10, 2024', false, '', 0]);
  }
  await editor.fill('January 01, 2025');
  await editor.press('Enter');
  assert.deepEqual(await editor.evaluate(el => [el.form.checkValidity(), new FormData(el.form).get('date')]), [true, '2025-01-01']);
  page.off('pageerror', recordError);
  assert.deepEqual(errors, []);
  await page.evaluate(() => document.querySelector('form').reset());
  await page.waitForFunction(() => document.querySelector('#editor').value === 'June 01, 2025');
  await editor.press('ArrowDown');
  const dialog = page.getByRole('dialog', { name: 'Date' });
  assert.deepEqual(await dialog.locator('.flatpickr-weekday').allTextContents().then(days => days.map(day => day.trim())),
    ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await value.inputValue(), '2025-06-02');
  assert.equal(await expanded(page.getByRole('button', { name: 'Choose date' })), 'false');

  const range = page.locator('form[data-stay-open]');
  const partial = await range.evaluate(form => {
    const [start, end] = form.querySelectorAll('input[type=date]');
    form.querySelector('.calendar > input')._flatpickr.set('minDate', '2025-01-01');
    start.value = '2024-06-01';
    end.value = '2025-06-10';
    start.dispatchEvent(new Event('change'));
    const values = [...new FormData(form).values()];
    form.reset();
    return values;
  });
  assert.deepEqual(partial, ['', '2025-06-10']);
  const trigger = range.locator('.popover > button');
  await trigger.click();
  await range.locator('.calendar > input').evaluate(el => el._flatpickr.jumpToDate('2025-12-01'));
  const years = range.locator('input.cur-year');
  await years.last().click();
  await years.last().press('Enter');
  assert.deepEqual(await years.evaluateAll(inputs => inputs.map(el => el.value)), ['2025', '2026']);
  const first = range.locator('.dayContainer').first();
  const second = range.locator('.dayContainer').last();
  const selectDay = (month, number) => month.getByRole('button', { name: new RegExp(' ' + number + ',') }).and(month.locator('.flatpickr-day:not(.hidden,.prevMonthDay,.nextMonthDay)'));
  await selectDay(first, 8).press('Enter');
  const readRange = () => range.evaluate(form => [...new FormData(form).values()]);
  const [start, end] = await readRange();
  assert.ok(start.endsWith('-08'));
  assert.equal(end, '');
  await page.keyboard.press('Escape');
  await trigger.click();
  await selectDay(second, 16).press('Space');
  const completed = await readRange();
  assert.equal(completed[0], start);
  assert.ok(completed[1].endsWith('-16'));
  await selectDay(first, 5).press('Enter');
  assert.ok((await readRange())[0].endsWith('-05'));
  assert.equal((await readRange())[1], completed[1]);
  assert.equal(await selectDay(first, 5).evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Escape');

  const modal = page.locator('#inline-calendar');
  await modal.evaluate(el => {
    el.showModal();
    el.querySelector('input')._flatpickr.jumpToDate('2026-12-01');
  });
  const grid = modal.locator('.dayContainer');
  const middle = grid.locator('.flatpickr-day:not(.prevMonthDay,.nextMonthDay)').nth(14);
  await middle.click();
  assert.equal(await middle.evaluate(el => el === document.activeElement), true);
  await grid.locator('.flatpickr-day:not(.prevMonthDay,.nextMonthDay)').first().press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.dateObj?.getMonth()), 10);
  assert.equal(await page.evaluate(() => document.activeElement.dateObj?.getDate()), 30);
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-pressed')), 'true');
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-pressed')), 'false');
  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'hidden' });

  await modal.evaluate(el => {
    basecoat.calendar(el.querySelector('.calendar'), {
      mode: 'range', defaultDate: ['2026-01-08'], disable: ['2026-01-10'],
    });
    el.showModal();
  });
  const jan = grid.locator('.flatpickr-day:not(.prevMonthDay,.nextMonthDay)');
  assert.equal(await jan.nth(10).getAttribute('aria-disabled'), 'true');
  await jan.nth(10).dispatchEvent('click');
  assert.equal(await modal.locator('input[hidden]').inputValue(), '2026-01-08');
  await jan.nth(8).press('ArrowLeft');
  assert.equal(await jan.nth(8).evaluate(el => el === document.activeElement), true);
  const blocked = await modal.evaluate(async el => {
    const fp = el.querySelector('input')._flatpickr;
    let calls = 0;
    const isEnabled = fp.isEnabled;
    fp.isEnabled = (...args) => { calls++; return isEnabled(...args); };
    fp.jumpToDate('2050-01-01');
    await new Promise(requestAnimationFrame);
    const day = el.querySelector('.flatpickr-day:not(.prevMonthDay,.nextMonthDay)');
    day.click();
    return [calls, day.getAttribute('aria-disabled'), fp.input.value];
  });
  assert.ok(blocked[0] < 100, 'Basecoat checks at most the visible month on redraw');
  assert.deepEqual(blocked.slice(1), ['true', '2026-01-08']);
}

async function carousel(page) {
  for (const mode of ['ltr', 'rtl', 'vertical']) {
    const vertical = mode === 'vertical';
    const rtl = mode === 'rtl';
    await load(page, `<div class="carousel" dir="${rtl ? 'rtl' : 'ltr'}" data-orientation="${mode}">
      <ul tabindex="0" style="width:200px;height:120px;gap:10px">
        <li>First</li><li style="flex-basis:50%">Second</li><li>Last</li>
      </ul><button>Previous</button><button>Next</button>
    </div>`, 'carousel');
    const track = page.locator('ul');
    const previous = page.getByText('Previous');
    const next = page.getByText('Next');
    const forward = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    const position = offset => page.waitForFunction(expected => {
      const list = document.querySelector('ul');
      return Math.abs(Math.abs(list.scrollLeft) + list.scrollTop - expected) < 1;
    }, offset, { timeout: 3000 });
    await track.press(forward);
    await position(vertical ? 130 : 210);
    await next.click();
    await position(vertical ? 200 : 320);
    await page.waitForFunction(() => document.querySelector('button:last-child').disabled);
    await track.press(backward);
    await position(vertical ? 130 : 210);
    await previous.click();
    await position(0);
  }
}

async function sidebar(page) {
  const initialSize = page.viewportSize();
  try {
    await page.setViewportSize({ width: 1024, height: 700 });
    await load(page, `<aside id="sb" class="sidebar" data-side="left">
      <nav aria-label="Sidebar">
        <section>
          <ul>
            <li><a id="nav-first" href="#first">First</a></li>
            <li style="height: 1200px" aria-hidden="true"></li>
            <li><a id="nav-current" href="#current" aria-current="page">Current</a></li>
            <li>
              <div class="dropdown-menu">
                <button type="button" id="nav-menu-trigger" data-keep-mobile-sidebar-open aria-haspopup="menu" aria-controls="nav-menu" aria-expanded="false">Account</button>
                <div data-popover id="nav-menu" aria-hidden="true">
                  <div role="menu">
                    <div role="menuitem" id="nav-menu-item">Profile</div>
                    <hr role="separator">
                    <div role="menuitem">Sign out</div>
                  </div>
                </div>
              </div>
            </li>
            <li><a id="nav-last" href="#last">Last</a></li>
            <li><button type="button" id="nav-untabbable" tabindex="-1">Untabbable</button></li>
          </ul>
          <hr role="separator" id="nav-separator">
        </section>
      </nav>
    </aside>
    <main style="min-height: 2000px">
      <button type="button" id="sb-toggle" style="margin-top: 250px" aria-controls="sb" onclick="document.getElementById('sb').toggle()">Toggle</button>
      <a id="page-link" href="#page">Page link</a>
    </main>
    <dialog id="sb-dialog"><button type="button" id="sb-dialog-close" onclick="this.closest('dialog').close()">Close</button></dialog>`, 'sidebar', 'dropdown-menu');

    const aside = page.locator('#sb');
    const main = page.locator('main');
    const toggle = page.locator('#sb-toggle');
    const activeId = () => page.evaluate(() => document.activeElement?.id);

    // Desktop starts open and toggling on desktop does not steal focus from the trigger.
    assert.equal(await aside.getAttribute('aria-hidden'), 'false');
    assert.equal(await main.evaluate(el => el.inert), false);
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    await toggle.focus();
    await toggle.press('Enter');
    assert.equal(await aside.getAttribute('aria-hidden'), 'true');
    assert.equal(await activeId(), 'sb-toggle');
    await toggle.press('Enter');
    assert.equal(await aside.getAttribute('aria-hidden'), 'false');
    assert.equal(await activeId(), 'sb-toggle');

    // Crossing to mobile applies mobile state (closed by default) without losing desktop open state.
    await page.setViewportSize({ width: 500, height: 700 });
    await page.waitForFunction(() => document.getElementById('sb').getAttribute('aria-hidden') === 'true');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');

    // Opening on mobile moves focus into nav (preferring aria-current="page") and traps Tab/Shift+Tab (skipping tabindex="-1").
    await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }));
    await toggle.focus();
    const pageScrollBefore = await page.evaluate(() => window.scrollY);
    const assertVisibleFocus = async (id) => {
      assert.equal(await activeId(), id);
      const inView = await page.locator('#' + id).evaluate(link => {
        const bounds = link.closest('section').getBoundingClientRect();
        const rect = link.getBoundingClientRect();
        return rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1;
      });
      assert.ok(inView, `${id} should be visible inside the sidebar`);
      assert.equal(await page.evaluate(() => window.scrollY), pageScrollBefore);
    };
    await toggle.press('Enter');
    assert.equal(await aside.getAttribute('aria-hidden'), 'false');
    assert.equal(await main.evaluate(el => el.inert), false);
    await assertVisibleFocus('nav-current');
    await page.keyboard.press('Tab');
    assert.equal(await activeId(), 'nav-menu-trigger');
    await page.keyboard.press('Tab');
    assert.equal(await activeId(), 'nav-last');
    await page.keyboard.press('Tab');
    await assertVisibleFocus('nav-first');
    await page.keyboard.press('Shift+Tab');
    await assertVisibleFocus('nav-last');

    // Focusability can change between keystrokes.
    await page.locator('#nav-menu-trigger').evaluate(button => { button.disabled = true; });
    await page.keyboard.press('Shift+Tab');
    await assertVisibleFocus('nav-current');
    await page.locator('#nav-menu-trigger').evaluate(button => { button.disabled = false; });
    await page.keyboard.press('Tab');
    assert.equal(await activeId(), 'nav-menu-trigger');

    await page.locator('#nav-menu-trigger').click();
    assert.equal(await expanded(page.locator('#nav-menu-trigger')), 'true');
    // Only the sidebar's own separator should be inset (#254).
    assert.equal(await page.locator('#nav-separator').evaluate(hr => getComputedStyle(hr).marginInline), '8px');
    const gaps = await page.locator('#nav-menu').evaluate(panel => {
      const menu = panel.getBoundingClientRect();
      const separator = panel.querySelector('hr').getBoundingClientRect();
      return [separator.left - menu.left, menu.right - separator.right];
    });
    assert.ok(gaps.every(gap => Math.abs(gap) < 1), `Unexpected dropdown separator gaps: ${gaps}`);

    // Escape closes an open nested dropdown inside the mobile sidebar without closing the sidebar.
    await page.keyboard.press('Escape');
    assert.equal(await expanded(page.locator('#nav-menu-trigger')), 'false');
    assert.equal(await aside.getAttribute('aria-hidden'), 'false');

    // A modal dialog opened while the mobile sidebar is open stays interactive and focusable (#251).
    await page.evaluate(() => document.getElementById('sb-dialog').showModal());
    assert.equal(await activeId(), 'sb-dialog-close');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#sb-dialog').evaluate(el => el.open), false);
    assert.equal(await aside.getAttribute('aria-hidden'), 'false');

    // Next Escape closes the mobile sidebar and restores focus to the trigger.
    await page.keyboard.press('Escape');
    assert.equal(await aside.getAttribute('aria-hidden'), 'true');
    assert.equal(await activeId(), 'sb-toggle');

    // Backdrop click also closes mobile sidebar and restores focus to the trigger.
    await toggle.press('Enter');
    assert.equal(await aside.getAttribute('aria-hidden'), 'false');
    await page.mouse.click(450, 350);
    assert.equal(await aside.getAttribute('aria-hidden'), 'true');
    assert.equal(await activeId(), 'sb-toggle');

    // Returning to desktop restores the previous desktop open state.
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.waitForFunction(() => document.getElementById('sb').getAttribute('aria-hidden') === 'false');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  } finally {
    if (initialSize) await page.setViewportSize(initialSize);
  }
}

async function tabs(page) {
  await load(page, `<nav class="tabs" aria-label="Sections">
    <a href="#first" aria-current="page">First</a>
    <a href="#second">Second</a>
    <a href="#empty" aria-current="">Empty</a>
    <a href="#inactive" aria-current="false">Inactive</a>
  </nav>
  <nav class="tabs" data-variant="line" aria-label="Line">
    <a href="#first" aria-current="true">First</a>
    <a href="#empty" aria-current="">Empty</a>
  </nav>
  <div class="tabs">
    <nav role="tablist" aria-label="Panels">
      <button role="tab" aria-controls="first" aria-selected="true">First</button>
      <button role="tab" aria-controls="second">Second</button>
    </nav>
    <div role="tabpanel" id="first">One</div>
    <div role="tabpanel" id="second" hidden>Two</div>
  </div>`, 'tabs');
  const links = page.getByRole('navigation', { name: 'Sections' }).getByRole('link');
  assert.equal(await page.locator('nav.tabs[data-tabs-initialized]').count(), 0);
  const background = link => link.evaluate(el => getComputedStyle(el).backgroundColor);
  const inactive = await background(links.nth(1));
  assert.notEqual(await background(links.first()), inactive);
  assert.equal(await background(links.nth(2)), inactive);
  assert.equal(await background(links.nth(3)), inactive);
  const line = page.getByRole('navigation', { name: 'Line' });
  assert.deepEqual(await line.getByRole('link').evaluateAll(items =>
    items.map(item => getComputedStyle(item, '::after').opacity)), ['1', '0']);
  await links.first().focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await links.first().evaluate(el => el === document.activeElement), true);
  await tabToLink(page);
  assert.equal(await links.nth(1).evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Enter');
  await page.waitForURL(/#second$/);
  await page.getByRole('tab').first().press('ArrowRight');
  assert.equal(await page.getByRole('tabpanel').innerText(), 'Two');

  await load(page, `<div class="tabs">
    <div class="overflow-x-auto">
      <nav role="tablist" aria-label="Panels">
        <button role="tab" aria-controls="first" aria-selected="true">First</button>
        <button role="tab" aria-controls="second">Second</button>
      </nav>
    </div>
    <div role="tabpanel" id="first">One</div>
    <div role="tabpanel" id="second" hidden>Two</div>
  </div>`, 'tabs');
  assert.equal(await page.locator('.tabs').evaluate(el => getComputedStyle(el).display), 'flex');
  await page.getByRole('tab').last().click();
  assert.equal(await page.getByRole('tabpanel').innerText(), 'Two');
  await page.getByRole('tab').last().press('ArrowLeft');
  assert.equal(await page.getByRole('tabpanel').innerText(), 'One');
}

async function tooltip(page) {
  await load(page, '<button aria-label="Appearance" data-tooltip="Toggle dark mode" data-side="bottom" data-align="end" style="margin:80px">☀</button>');
  const trigger = page.getByRole('button', { name: 'Appearance' });
  const checkLabel = async () => {
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-tooltip]'), '::before').visibility === 'visible');
    // Engines serialize attr() differently, so measure the space occupied by the label. An empty pill has only padding.
    const textWidth = () => trigger.evaluate(el => {
      const s = getComputedStyle(el, '::before');
      return parseFloat(s.width) - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    });
    const width = await textWidth();
    assert.ok(width > 0, 'The visible tooltip must contain text');
    await trigger.evaluate(el => el.dataset.tooltip = 'X');
    assert.ok(await textWidth() < width, 'The rendered label must follow data-tooltip');
    await trigger.evaluate(el => el.dataset.tooltip = 'Toggle dark mode');
  };
  assert.equal(await trigger.evaluate(el => getComputedStyle(el, '::before').visibility), 'hidden');
  await page.keyboard.press('Tab');
  await trigger.focus(); // macOS WebKit skips buttons when full keyboard access is off.
  await checkLabel();
  await trigger.blur();
  await trigger.hover();
  await checkLabel();

  // The tooltip scales from the edge facing its trigger, including logical sides in RTL.
  for (const dir of ['ltr', 'rtl']) {
    const rtl = dir === 'rtl';
    for (const [side, edge] of Object.entries({
      default: 'bottom', top: 'bottom', bottom: 'top', left: 'right', right: 'left',
      'inline-start': rtl ? 'left' : 'right', 'inline-end': rtl ? 'right' : 'left',
    })) {
      const distance = await trigger.evaluate((el, { dir, side, edge }) => {
        el.dir = dir;
        if (side === 'default') delete el.dataset.side;
        else el.dataset.side = side;
        const s = getComputedStyle(el, '::before');
        const [x, y] = s.transformOrigin.split(' ').map(parseFloat);
        const width = parseFloat(s.width);
        const height = parseFloat(s.height);
        if (!(width > 0 && height > 0)) throw new Error('Tooltip has no size');
        return { top: y, bottom: height - y, left: x, right: width - x }[edge];
      }, { dir, side, edge });
      assert.ok(Math.abs(distance) < 1, `${dir} ${side} tooltip should scale from its ${edge} edge`);
    }
  }
}

for (const engine of [chromium, firefox, webkit]) {
  const endpoint = engine === chromium && process.env.BASECOAT_CHROMIUM_CDP;
  const browser = endpoint ? await chromium.connectOverCDP(endpoint) : await engine.launch();
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    for (const check of [dropdown, contextMenu, contextMenuPosition, menubar, menubarInDisabledFieldset, scrollableMenus, resizableFirstPaint, resizable, combinedControls, combobox, multipleSelection, navigation, nestedEscape, hoverCard, drawerKeyboard, otp, otpReset, conditionalStyles, commandAndUnavailableItems, hiddenCommandOptions, commandEmptyState, formReset, standaloneCalendar, unavailableSavedDate, calendarAndDatePicker, carousel, sidebar, tabs, tooltip]) {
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
