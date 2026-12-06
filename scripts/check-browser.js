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
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 400, height: viewport.height });
  for (const dir of ['ltr', 'rtl']) {
    await root.evaluate((el, dir) => {
      el.dir = dir;
      el.style.position = 'absolute';
      el.style.insetInlineEnd = '0';
      el.lastElementChild.querySelector('button').disabled = false;
    }, dir);
    await edit.press('Enter');
    for (const width of [400, 320]) {
      await page.setViewportSize({ width, height: viewport.height });
      await page.waitForFunction(() => {
        const box = document.querySelector('#Edit').getBoundingClientRect();
        return box.left >= 3.5 && box.right <= document.documentElement.clientWidth - 3.5;
      });
    }
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 400, height: viewport.height });
  }
  await page.setViewportSize(viewport);

  await page.setViewportSize({ width: 400, height: viewport.height });
  await load(page, `<div id="scroller" style="width:380px;overflow-x:auto"><div style="width:900px">
    <div class="menubar" role="menubar" style="margin-left:340px"><div role="none">
      <button role="menuitem" aria-controls="scroll-menu">File</button>
      <div data-popover role="menu" id="scroll-menu"><div role="menuitem">Open</div></div>
    </div></div></div></div>`, 'menubar');
  const scrollTrigger = page.locator('.menubar button');
  await page.locator('#scroller').evaluate(el => { el.scrollLeft = 150; });
  await scrollTrigger.click();
  const scrollPanel = page.locator('#scroll-menu');
  const beforeScroll = await scrollPanel.evaluate(el => getComputedStyle(el).getPropertyValue('--_menubar-offset'));
  await page.locator('#scroller').evaluate(el => { el.scrollLeft = 0; });
  await page.waitForFunction(previous => getComputedStyle(document.querySelector('#scroll-menu')).getPropertyValue('--_menubar-offset') !== previous, beforeScroll);
  assert.equal(await expanded(scrollTrigger), 'true');
  await page.keyboard.press('Escape');
  await page.setViewportSize(viewport);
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
  await load(page, `<div class="combobox"><div class="input-group">
    <input role="combobox" aria-expanded="false"><button aria-haspopup="listbox">Toggle</button></div>
    <div data-popover aria-hidden="true"><div role="listbox"><div role="group"><span>Fruit</span>
    <div role="option" data-value="a">Apple</div><div role="option" data-value="b">Berry</div></div></div></div><input type="hidden"></div>
    <input id="outside">`, 'combobox');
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
    <div data-popover><ul id="first"><li><a href="#one">A link with several words</a></li></ul>
    <ul id="hidden-panel"><li><a href="#two">Two</a></li></ul></div></nav>`, 'navigation-menu');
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
    <div class="field" data-orientation="horizontal"><input type="checkbox"><section>Description</section></div>
    <fieldset class="fieldset" id="radio-fields"><legend>Radio</legend><div role="radiogroup"><div class="field"><input type="radio"></div></div></fieldset>
    <fieldset class="fieldset" id="checkbox-fields"><legend>Checkbox</legend><div role="group"><div class="field"><input type="checkbox"></div></div></fieldset>`);
  const separator = page.locator('[role=separator]');
  await page.locator('.command input').fill('a');
  assert.equal(await separator.evaluate(el => getComputedStyle(el).display), 'none');
  await page.locator('.command input').fill('');
  assert.notEqual(await separator.evaluate(el => getComputedStyle(el).display), 'none');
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
}

async function questionnaire(page) {
  await load(page, `<form class="questionnaire">
    <fieldset><legend>Name</legend><input name="name" required></fieldset>
    <fieldset data-optional><legend>Notes</legend><input name="notes"></fieldset>
    <fieldset><legend>Delivery</legend><input name="delivery" value="email"></fieldset>
    <footer><button type="button" data-previous>Back</button><button type="button" data-skip>Skip</button>
    <button type="button" data-next>Next</button><button type="submit">Finish</button></footer></form>`, 'questionnaire');
  const form = page.locator('form');
  await form.getByText('Next').click();
  assert.equal(await form.locator('input[name=name]').isVisible(), true);
  await form.locator('input[name=name]').fill('Ada');
  await form.getByText('Next').click();
  await form.locator('input[name=notes]').fill('discard');
  await form.getByText('Skip').click();
  assert.equal(await form.getByText('Finish').isVisible(), true);
  assert.equal(await page.evaluate(() => document.activeElement.name), 'delivery');
  assert.deepEqual(await form.evaluate(el => [...new FormData(el).values()]), ['Ada', '', 'email']);
  await form.getByText('Back').click();
  assert.equal(await form.locator('input[name=notes]').inputValue(), '');
  await form.getByText('Back').click();
  assert.equal(await form.getByText('Back').isVisible(), false);
  await form.getByText('Next').evaluate(button => { button.disabled = true; });
  await form.locator('[name=name]').press('Enter');
  assert.equal(await form.locator('[name=name]').isVisible(), true);

  await load(page, `<form class="questionnaire">
    <fieldset><label><input type="checkbox" id="enable">Include sources</label></fieldset>
    <fieldset data-required disabled><legend>Sources</legend><label><input type="checkbox" name="source" value="docs">Docs</label></fieldset>
    <fieldset><legend>Confirm</legend></fieldset>
    <footer><button type="button" data-next>Next</button><button type="submit">Finish</button></footer></form>`, 'questionnaire');
  await form.evaluate(el => {
    el.querySelector('#enable').onchange = event => { el.querySelector('[data-required]').disabled = !event.target.checked; };
    el.onsubmit = event => { event.preventDefault(); el.dataset.submitted = new FormData(el).get('source'); };
  });
  await page.getByLabel('Include sources').check();
  await form.getByText('Next').click();
  await form.getByText('Next').click();
  assert.equal(await form.getByText('Finish').isVisible(), false);
  assert.equal(await form.evaluate(el => el.checkValidity()), false);
  assert.equal(await form.getByRole('alert').textContent(), 'Please answer this question.');
  assert.ok(await form.getByRole('alert').evaluate(el => {
    const style = getComputedStyle(el);
    return parseFloat(style.marginTop) > 0 && style.marginBottom === '0px';
  }));
  await page.getByLabel('Docs').check();
  assert.equal(await form.getByRole('alert').count(), 0);
  await page.getByLabel('Docs').evaluate(input => input.setCustomValidity('Choose another source.'));
  await form.getByText('Next').click();
  assert.equal(await form.getByText('Finish').isVisible(), false);
  await page.getByLabel('Docs').evaluate(input => input.setCustomValidity(''));
  await form.getByText('Next').click();
  await form.getByText('Finish').click();
  assert.equal(await form.getAttribute('data-submitted'), 'docs');

  // This time the conditional question follows what was the final step.
  await load(page, `<form class="questionnaire"><output></output>
    <fieldset><label><input type="checkbox" id="enable" onchange="this.form.elements.sources.disabled = !this.checked">Include sources</label></fieldset>
    <fieldset name="sources" data-required disabled><label><input type="checkbox" name="source" value="docs">Docs</label></fieldset>
    <footer><button type="button" data-next>Next</button><button type="submit">Finish</button></footer></form>`, 'questionnaire');
  await form.evaluate(el => {
    el.onsubmit = event => { event.preventDefault(); el.dataset.submitted = JSON.stringify([...new FormData(el)]); };
  });
  const finish = form.getByText('Finish');
  assert.equal(await finish.isVisible(), true);
  await page.getByLabel('Include sources').check();
  assert.equal(await finish.isVisible(), false);
  assert.equal(await form.locator('output').textContent(), 'Question 1 of 2');
  await page.getByLabel('Include sources').uncheck();
  assert.equal(await finish.isVisible(), true);
  await form.evaluate(el => {
    el.elements.sources.disabled = false;
    el.requestSubmit();
  });
  assert.equal(await form.getAttribute('data-submitted'), null);
  const source = page.getByLabel('Docs');
  assert.equal(await source.isVisible(), true);
  await finish.click();
  assert.equal(await form.getAttribute('data-submitted'), null);
  await form.evaluate(el => el.elements.sources.removeAttribute('data-required'));
  await finish.click();
  assert.equal(await form.getAttribute('data-submitted'), '[]');
  await form.evaluate(el => el.elements.sources.setAttribute('data-required', ''));
  assert.equal(await form.evaluate(el => el.checkValidity()), false);
  assert.equal(await form.evaluate(el => {
    el.elements.sources.removeAttribute('data-required');
    basecoat.refresh(el);
    return el.checkValidity();
  }), true);
  await form.evaluate(el => el.elements.sources.setAttribute('data-required', ''));
  await source.check();
  await form.evaluate(el => {
    el.elements.source.setCustomValidity('Application error');
    basecoat.init('questionnaire', { force: true });
    el.requestSubmit();
  });
  assert.equal(await source.evaluate(input => input.validationMessage), 'Application error');
  assert.equal(await form.getAttribute('data-submitted'), '[]');
  await source.evaluate(input => input.setCustomValidity(''));
  await finish.click();
  assert.equal(await form.getAttribute('data-submitted'), '[["source","docs"]]');

  // A script can answer a different choice and submit without firing input.
  assert.deepEqual(await form.evaluate(el => {
    const step = el.elements.sources;
    const original = el.elements.source;
    const second = original.cloneNode();
    second.value = 'tests';
    second.checked = original.checked = false;
    step.append(second);
    const empty = el.checkValidity();
    second.checked = true;
    el.requestSubmit();
    return [empty, el.checkValidity(), el.dataset.submitted];
  }), [false, true, '[["source","tests"]]']);

  // Disabling and reusing a field must not move a group error into a new form.
  assert.deepEqual(await form.evaluate(el => {
    const step = el.elements.sources;
    const [first, second] = step.querySelectorAll('input');
    second.checked = false;
    const invalid = !el.reportValidity();
    step.disabled = true;
    second.setCustomValidity('Application error');
    el._destroy();
    const other = document.createElement('form');
    el.after(other);
    other.append(first, second);
    return [invalid, first.checkValidity(), second.validationMessage, Object.hasOwn(el, 'checkValidity')];
  }), [true, true, 'Application error', false]);

  await load(page, `<form class="questionnaire" data-shortcuts="letters">
    <fieldset><input name="first"><input type="reset"></fieldset>
    <fieldset><input name="second"><input type="radio" name="later" checked>
    <span contenteditable="true">Edit</span></fieldset>
    <footer><button type="button" data-next>Next</button><button type="submit">Finish</button></footer></form>`, 'questionnaire');
  await form.locator('[type=reset]').press('Enter');
  assert.equal(await form.locator('[name=first]').isVisible(), true);
  await form.getByText('Next').click();
  assert.equal(await page.evaluate(() => document.activeElement.name), 'second');
  await form.locator('[contenteditable]').press('a');
  assert.equal(await form.locator('[contenteditable]').evaluate(el => el === document.activeElement), true);
  await form.locator('[name=second]').focus();
  await form.locator('fieldset').last().evaluate(el => { el.disabled = true; });
  await page.waitForFunction(() => document.activeElement.name === 'first');
}

async function messageScroller(page) {
  await load(page, `<div class="message-scroller" data-start="end" data-follow style="height:180px">
    <div tabindex="0"><div role="log" style="padding:16px"><p style="height:450px">Earlier</p><p>Latest</p></div></div>
    <button type="button">Latest message</button></div>`, 'message-scroller');
  const viewport = page.locator('.message-scroller > div');
  const remaining = () => viewport.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop);
  assert.ok(await remaining() <= 2);
  await viewport.evaluate(el => { el.scrollTop = 65; });
  await page.getByRole('button', { name: 'Latest message' }).waitFor();
  const offset = () => page.getByText('Earlier', { exact: true }).evaluate(el => el.getBoundingClientRect().top);
  const before = await offset();
  await viewport.evaluate(el => {
    const old = document.createElement('p');
    old.style.height = '100px';
    el.firstElementChild.prepend(old);
    el.firstElementChild.lastElementChild.style.height = '600px';
  });
  await page.waitForFunction(() => document.querySelector('.message-scroller > div').scrollTop >= 165);
  assert.ok(Math.abs(await offset() - before) <= 1);
  // Media in a prepended message can finish loading after the insertion.
  await viewport.evaluate(el => { el.firstElementChild.firstElementChild.style.height = '220px'; });
  await page.waitForFunction(top =>
    Math.abs(document.querySelector('[role=log]').children[1].getBoundingClientRect().top - top) <= 1, before);
  await page.getByRole('button', { name: 'Latest message' }).click();
  assert.ok(await remaining() <= 2);
  // A click in the transcript that leaves the scroll position alone should keep following.
  await viewport.click({ position: { x: 20, y: 30 } });
  await viewport.evaluate(el => { el.firstElementChild.lastElementChild.style.height = '800px'; });
  await page.waitForFunction(() => {
    const el = document.querySelector('.message-scroller > div');
    return el.scrollHeight - el.clientHeight - el.scrollTop <= 2;
  });

  // The assistant reply can arrive in the same batch as the anchored user prompt.
  await viewport.evaluate(el => {
    const prompt = document.createElement('p');
    prompt.setAttribute('data-anchor', '');
    prompt.textContent = 'New prompt';
    const reply = document.createElement('p');
    reply.textContent = 'Reply';
    el.firstElementChild.append(prompt, reply);
  });
  await page.waitForFunction(() => {
    const anchor = document.querySelector('[data-anchor]');
    const viewport = anchor.closest('[tabindex]');
    return Math.abs(anchor.getBoundingClientRect().top - viewport.getBoundingClientRect().top) < 2;
  });
  await viewport.evaluate(el => { el.firstElementChild.lastElementChild.style.height = '450px'; });
  await page.waitForFunction(() => {
    const el = document.querySelector('.message-scroller > div');
    return el.scrollHeight - el.clientHeight - el.scrollTop <= 2;
  });
  await viewport.focus();
  await viewport.press('Home');
  await page.waitForFunction(() => document.querySelector('.message-scroller > div').scrollTop === 0);
  await viewport.evaluate(async el => {
    el.firstElementChild.lastElementChild.style.height = '600px';
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  });
  assert.equal(await viewport.evaluate(el => el.scrollTop), 0);
  await page.getByRole('button', { name: 'Latest message' }).click();
  assert.ok(await remaining() <= 2);
  await viewport.evaluate(el => el.parentElement.scrollToStart());
  assert.equal(await viewport.evaluate(el => el.scrollTop), 0);

  await load(page, `<div hidden class="message-scroller" data-start="last-anchor" style="height:180px">
    <div style="scroll-padding-block-start:32px"><div role="log"><p style="height:450px">Earlier</p>
      <p data-anchor>Prompt</p><p>Reply</p></div></div></div>`, 'message-scroller');
  await viewport.evaluate(el => { el.parentElement.hidden = false; });
  await page.waitForFunction(() => {
    const viewport = document.querySelector('.message-scroller > div');
    const prompt = viewport.querySelector('[data-anchor]');
    return Math.abs(prompt.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 32) <= 1;
  });
}

async function standaloneCalendar(page) {
  await load(page, '<form><div class="calendar"><input hidden name="date" value="2026-01-01"></div></form>');
  await page.addScriptTag({ path: fileURLToPath(import.meta.resolve('flatpickr/dist/flatpickr.min.js')) });
  await page.addScriptTag({ path: asset('js/date-picker.min.js') });
  await page.evaluate(() => basecoat.initAll());
  await page.getByRole('button', { name: 'January 12, 2026', exact: true }).click();
  assert.equal(await page.evaluate(() => new FormData(document.querySelector('form')).get('date')), '2026-01-12');
}

async function calendarAndDatePicker(page) {
  await load(page, `<form class="date-picker" lang="EN-US">
    <input type="date" name="date" value="2025-06-01" hidden>
    <input id="editor" aria-label="Subscription date" data-date-format="F d, Y">
    <div class="popover"><button type="button" aria-expanded="false" aria-haspopup="dialog" aria-controls="dates" aria-label="Choose date"><span>Pick a date</span></button>
      <div id="dates" data-popover role="dialog" aria-label="Date" aria-hidden="true"><div class="calendar"></div></div>
    </div></form>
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

async function describedTooltip(page) {
  await load(page, `<span class="tooltip"><button aria-describedby="hint">Save</button>
    <span role="tooltip" id="hint">Adds a copy to your library</span></span>`, 'tooltip');
  const trigger = page.getByRole('button');
  const hint = page.locator('#hint');
  await trigger.focus();
  assert.equal(await hint.isVisible(), true);
  await trigger.press('Escape');
  assert.equal(await hint.isVisible(), false);
  await trigger.blur();
  await trigger.hover();
  await hint.hover();
  assert.equal(await hint.isVisible(), true);
  assert.deepEqual(await hint.evaluate(el => [getComputedStyle(el).borderTopWidth, getComputedStyle(el, '::after').height]), ['0px', '6px']);
  await load(page, `<dialog><span class="tooltip"><button autofocus aria-describedby="nested-hint">Save</button>
    <span role="tooltip" id="nested-hint">Save changes</span></span></dialog>`, 'tooltip');
  await page.locator('dialog').evaluate(el => { el.showModal(); basecoat.init('tooltip', { force: true }); });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#nested-hint').isVisible(), false);
  assert.equal(await page.locator('dialog').isVisible(), true);
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({ state: 'hidden' });
}

for (const engine of [chromium, firefox, webkit]) {
  const endpoint = engine === chromium && process.env.BASECOAT_CHROMIUM_CDP;
  const browser = endpoint ? await chromium.connectOverCDP(endpoint) : await engine.launch();
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    for (const check of [dropdown, contextMenu, contextMenuPosition, menubar, resizableFirstPaint, resizable, combinedControls, combobox, multipleSelection, navigation, nestedEscape, hoverCard, drawerKeyboard, otp, conditionalStyles, commandAndUnavailableItems, formReset, standaloneCalendar, calendarAndDatePicker, describedTooltip, questionnaire, messageScroller]) {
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
