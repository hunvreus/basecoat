import { bundleComponents } from '../bundle-components.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';

function setup(component, markup) {
  const { window, document } = parseHTML(`<html><body>${markup}</body></html>`);
  window.HTMLElement.prototype.getClientRects = () => [{}];
  Object.defineProperty(document, 'activeElement', { value: document.body, writable: true });
  window.HTMLElement.prototype.focus = function () { document.activeElement = this; };
  window.HTMLElement.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 10 });
  const root = document.querySelector(`#${component}`);
  window.basecoat = { register: (_name, options) => options.init(root) };
  const source = bundleComponents([component + '.js']);
  vm.runInNewContext(source, {
    window, document, AbortController, getComputedStyle: () => ({ visibility: 'visible' }), CustomEvent: window.CustomEvent, requestAnimationFrame: callback => callback(),
  });
  const press = (target, key, extra = {}) => {
    const event = new window.Event('keydown', { bubbles: true, cancelable: true });
    Object.assign(event, { key, ...extra });
    target.dispatchEvent(event);
  };
  return { document, root, press };
}

for (const component of ['select', 'combobox']) {
  test(`${component} resolves multiple values against the first enabled match on each refresh`, () => {
    const select = component === 'select';
    const { root } = setup(component, `<div id="${component}" class="${component}" data-format="object">
      ${select ? '<button><span></span></button>' : '<input role="combobox">'}
      <div data-popover><div role="listbox" aria-multiselectable="true">
        <div role="option" data-value="a" aria-disabled="true">Disabled</div>
        <div role="option" data-value="a" id="apple">Apple</div>
        <div role="option" data-value="a">Apricot</div>
        <div role="option" data-value="b">Berry</div>
      </div></div><input type="hidden">
    </div>`);
    root.value = ['b', 'a', 'missing'];
    const labels = () => Array.from(root.selected, item => item.label);
    assert.deepEqual(labels(), select ? ['Apple', 'Berry'] : ['Berry', 'Apple', 'missing']);
    root.querySelector('#apple').dataset.value = 'c';
    root.refresh();
    assert.deepEqual(labels(), select ? ['Apricot', 'Berry'] : ['Berry', 'Apricot', 'missing']);
    assert.deepEqual(JSON.parse(root.querySelector('input[type=hidden]').value).map(item => item.label), labels());
  });
}

const items = `<div role="option" data-value="apple">Apple</div>
<div role="option" aria-disabled="true">Berry disabled</div>
<div role="option" data-value="banana">Banana</div>
<div role="option" data-value="blueberry">Blueberry</div>
<div role="option" data-value="blackberry">Blackberry</div>`;

function active(document, element) {
  return document.getElementById(element.getAttribute('aria-activedescendant'))?.textContent.trim();
}

test('Select typeahead skips disabled options and exposes the active option', () => {
  const { document, root, press } = setup('select', `<div id="select" class="select" data-placeholder="Choose">
    <button aria-expanded="false"><span>Choose</span></button><div data-popover aria-hidden="true"><div role="listbox">${items}</div></div><input type="hidden">
  </div>`);
  const trigger = root.querySelector('button');
  assert.equal(trigger.getAttribute('role'), 'combobox');
  root.open();
  press(trigger, 'b');
  assert.equal(active(document, trigger), 'Banana');
  press(trigger, 'b');
  assert.equal(active(document, trigger), 'Blueberry');
  press(trigger, 'Enter');
  assert.equal(root.value, 'blueberry');
  assert.equal(trigger.getAttribute('aria-activedescendant'), null);
  root.value = '';
  root.open();
  press(trigger, 'b');
  press(trigger, 'l');
  assert.equal(active(document, trigger), 'Blueberry');
  press(trigger, 'Escape');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
});

test('Dropdown Menu typeahead identifies the active item on the focused menu', () => {
  const menuItems = items.replaceAll('role="option"', 'role="menuitem"');
  const { document, root, press } = setup('dropdown-menu', `<div id="dropdown-menu" class="dropdown-menu">
    <button aria-expanded="false">Menu</button><div data-popover aria-hidden="true"><div role="menu">${menuItems}</div></div>
  </div>`);
  const trigger = root.querySelector('button'), menu = root.querySelector('[role="menu"]');
  trigger.focus();
  trigger.dispatchEvent(Object.assign(new document.defaultView.Event('click'), { detail: 1 }));
  assert.equal(menu.getAttribute('aria-activedescendant'), null);
  for (const key of ['Enter', ' ']) {
    press(menu, key);
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  }
  press(menu, 'ArrowDown');
  assert.equal(active(document, menu), 'Apple');
  press(menu, 'Escape');
  root.open();
  assert.equal(document.activeElement, menu);
  assert.equal(active(document, menu), 'Apple');
  press(menu, 'b');
  assert.equal(active(document, menu), 'Banana');
  press(menu, 'b');
  assert.equal(active(document, menu), 'Blueberry');
  press(menu, 'Escape');
  assert.equal(document.activeElement, trigger);
  assert.equal(menu.getAttribute('aria-activedescendant'), null);
  root.open();
  press(menu, 'b');
  press(menu, 'l');
  assert.equal(active(document, menu), 'Blueberry');
  press(menu, 'Tab');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
});

test('Command navigation stops at the first available item in either direction', () => {
  const { document, root, press } = setup('command', `<div id="command" class="command">
    <header><input></header><div role="listbox">${items}</div>
  </div>`);
  const input = root.querySelector('input');
  const options = root.querySelectorAll('[role=option]');
  for (const [key, expected] of [
    ['ArrowUp', 'Apple'], ['ArrowDown', 'Banana'], ['End', 'Blackberry'],
    ['ArrowDown', 'Blackberry'], ['ArrowUp', 'Blueberry'], ['Home', 'Apple'],
  ]) {
    press(input, key);
    assert.equal(active(document, input), expected);
  }
  options[2].hidden = true;
  press(input, 'ArrowDown');
  assert.equal(active(document, input), 'Blueberry');
  options[3].setAttribute('aria-disabled', 'true');
  press(input, 'ArrowUp');
  assert.equal(active(document, input), 'Apple');
});
