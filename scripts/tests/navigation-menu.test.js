import assert from 'node:assert/strict';
import { bundleComponents } from '../bundle-components.js';
import test from 'node:test';
import vm from 'node:vm';

const source = bundleComponents(['navigation-menu.js']);

test('hovering a top-level link closes an open menu and cancels pending opens', () => {
  const element = () => {
    const attrs = new Map();
    return Object.assign(new EventTarget(), {
      dataset: {}, style: {},
      matches: () => false, getClientRects: () => [{ width: 100 }], closest: () => null,
      getAttribute: name => attrs.get(name),
      setAttribute: (name, value) => attrs.set(name, value),
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, width: 100, height: 100 }),
    });
  };
  const trigger = element(), trigger2 = element(), link = element();
  const panel = element(), panel2 = element();
  const li1 = Object.assign(element(), { querySelector: selector => selector === ':scope > [data-popover]' ? panel : null });
  const li2 = Object.assign(element(), { querySelector: selector => selector === ':scope > [data-popover]' ? panel2 : null });
  trigger.parentElement = li1;
  trigger2.parentElement = li2;
  trigger.focus = () => {};
  trigger2.focus = () => {};
  panel.offsetWidth = 100;
  panel2.offsetWidth = 120;
  const list = {
    querySelectorAll: selector => selector === ':scope > li > button'
      ? [trigger, trigger2]
      : selector.includes(':is(button, a[href])')
        ? [trigger, trigger2, link]
        : [link],
  };
  let focused = null;
  const item = element();
  item.focus = () => { focused = item; };
  const second = element();
  second.focus = () => { focused = second; };
  panel.querySelectorAll = () => [item, second];
  panel.contains = node => node === item || node === second;
  panel2.querySelectorAll = () => [];
  panel2.contains = () => false;
  li1.contains = node => node === trigger || node === panel || panel.contains(node);
  li2.contains = node => node === trigger2 || node === panel2;
  const root = Object.assign(element(), {
    querySelector: selector => selector === ':scope > ul' ? list : null,
    contains: node => [root, list, li1, li2, trigger, trigger2, link, panel, panel2, item, second].includes(node),
  });
  const document = Object.assign(new EventTarget(), { activeElement: trigger, documentElement: { clientWidth: 1024 } });
  let pending;
  const frames = [];
  const window = Object.assign(new EventTarget(), { basecoat: { register: (_name, _selector, init) => init(root) } });
  vm.runInNewContext(source, {
    window,
    document, CustomEvent, AbortController,
    getComputedStyle: () => ({ direction: 'ltr', visibility: 'visible' }),
    requestAnimationFrame: callback => frames.push(callback),
    setTimeout: callback => (pending = callback),
    clearTimeout: callback => { if (pending === callback) pending = null; },
  });
  const enter = target => target.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'mouse' }));

  enter(trigger);
  assert.ok(pending);
  enter(link);
  assert.equal(pending, null, 'a pending hover open must be canceled');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');

  enter(trigger);
  pending();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(panel.getAttribute('aria-hidden'), 'false');

  // Switching to the next trigger morphs panel2 from panel's box via Web Animations API.
  const animations = [];
  panel2.getBoundingClientRect = () => ({ left: 100, top: 0, right: 220, width: 120, height: 140 });
  panel2.animate = (keyframes, timing) => {
    const anim = { keyframes, timing, canceled: false, cancel() { this.canceled = true; } };
    animations.push(anim);
    return anim;
  };
  panel2.getAnimations = () => animations;
  enter(trigger2);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(panel.getAttribute('aria-hidden'), 'true');
  assert.equal(trigger2.getAttribute('aria-expanded'), 'true');
  assert.equal(panel2.getAttribute('aria-hidden'), 'false');
  assert.equal(animations.length, 1);
  assert.equal(animations[0].keyframes[0].width, '100px');
  assert.equal(animations[0].keyframes[0].transform, 'translate3d(-100px, 0px, 0)');
  assert.equal(animations[0].keyframes[1].width, '120px');

  enter(link);
  assert.equal(animations[0].canceled, true, 'closing cancels an in-flight morph animation');
  assert.equal(trigger2.getAttribute('aria-expanded'), 'false');
  assert.equal(panel2.getAttribute('aria-hidden'), 'true');

  const key = Object.assign(new Event('keydown', { cancelable: true }), { key: 'ArrowDown' });
  Object.defineProperty(key, 'target', { value: trigger });
  root.dispatchEvent(key);
  assert.equal(focused, null, 'focus waits for the animation frame');
  while (frames.length) for (const frame of frames.splice(0)) frame();
  assert.equal(focused, item, 'ArrowDown focuses the first panel link');
  const arrow = Object.assign(new Event('keydown', { cancelable: true }), { key: 'ArrowDown' });
  Object.defineProperty(arrow, 'target', { value: item });
  root.dispatchEvent(arrow);
  assert.equal(focused, second, 'ArrowDown moves to the next panel link');
  const back = Object.assign(new Event('keydown', { cancelable: true }), { key: 'ArrowUp' });
  Object.defineProperty(back, 'target', { value: second });
  root.dispatchEvent(back);
  assert.equal(focused, item, 'ArrowUp moves to the previous panel link');
  const escape = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' });
  root.dispatchEvent(escape);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  const enterKey = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter' });
  Object.defineProperty(enterKey, 'target', { value: trigger });
  focused = null;
  root.dispatchEvent(enterKey);
  while (frames.length) for (const frame of frames.splice(0)) frame();
  assert.equal(focused, item, 'Enter opens the panel and focuses its first link');
});
