import test from 'node:test';
import assert from 'node:assert/strict';
import nunjucks from 'nunjucks';
import { parseHTML } from "linkedom";
import { fileURLToPath } from 'node:url';

test('automatic IDs use bounded random draws and keep panel references intact', () => {
  const root = fileURLToPath(new URL('../../src/templates/nunjucks/', import.meta.url));
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(root));
  const template = '{% from "navigation-menu.njk" import navigation_menu %}{{ navigation_menu(items, id=id) }}';
  const items = [{ label: 'Docs', items: [{ label: 'Intro', url: '/' }] }];
  for (const last of [false, true]) {
    env.addFilter('random', values => {
      assert.ok(values.length <= 1000);
      return last ? values.at(-1) : values[0];
    });
    const id = 'navigation-menu-' + (last ? '999999' : '100000');
    const html = env.renderString(template, { items });
    for (const attr of [`id="${id}"`, `aria-controls="${id}-1"`, `id="${id}-1"`]) assert.ok(html.includes(attr));
  }
  env.addFilter('random', () => assert.fail('an explicit ID should skip random generation'));
  assert.match(env.renderString(template, { id: 'docs', items }), /aria-controls="docs-1"/);
});

test('menu templates share item rendering and wire their controls', () => {
  const root = fileURLToPath(new URL('../../src/templates/nunjucks/', import.meta.url));
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(root), { autoescape: true });
  const template = `{% from "context-menu.njk" import context_menu %}
{% from "menubar.njk" import menubar %}
{% from "navigation-menu.njk" import navigation_menu %}
{% from "dropdown-menu.njk" import dropdown_menu %}
{{ context_menu("Right click", items, id="ctx", menu_template="dropdown-menu.njk") }}
{{ menubar(menus, id="bar", menu_template="dropdown-menu.njk") }}
{{ navigation_menu(nav, id="nav", align="center") }}
{{ dropdown_menu("Options", id="drop", items=items) }}`;
  const items = [{ label: 'Open', url: '/open', shortcut: '⌘O' }, { label: 'New', shortcut: '⌘N' }, { type: 'group', label: 'Options', items: [
    { type: 'checkbox', label: 'Bookmark', checked: true },
    { type: 'radio', label: 'Light', checked: false },
  ] }];
  const html = env.renderString(template, {
    items,
    menus: [{ label: 'File', align: 'end', items }],
    nav: [{ label: 'Docs', list_attrs: { class: 'w-96' }, items: [{ label: 'Intro', url: '/intro', description: 'Start <here>', icon: '<svg aria-hidden="true"></svg>' }] }, { label: 'Help', url: '/help', items: [] }, { label: 'Home', url: '/' }],
  });
  for (const rootId of ['ctx', 'bar-1', 'drop']) {
    assert.match(html, new RegExp(`id="${rootId}-menu"`));
  }
  assert.match(html, /data-popover data-align="end"/);
  assert.match(html, /data-popover data-align="center"/);
  assert.match(html, /<a href="\/help">Help<\/a>/);
  assert.match(html, /<a href="\/">Home<\/a>/);
  assert.doesNotMatch(html, /nav-[23]/);
  assert.match(html, /aria-controls="nav-1"/);
  assert.match(html, /aria-controls="nav-1"[^>]*>Docs\s+<svg aria-hidden="true"/);
  assert.match(html, /<div id="nav-1" data-popover data-align="center" aria-hidden="true" inert>\s*<ul class="w-96">/);
  assert.match(html, /<svg aria-hidden="true"><\/svg>/);
  assert.match(html, /<p class="line-clamp-2 leading-snug text-muted-foreground">Start &lt;here&gt;<\/p>/);
  assert.equal((html.match(/<kbd>⌘O<\/kbd>/g) || []).length, 3);
  assert.equal((html.match(/<kbd>⌘N<\/kbd>/g) || []).length, 3);
  assert.equal((html.match(/role="menuitemcheckbox" aria-checked="true"/g) || []).length, 3);
  assert.equal((html.match(/role="menuitemradio" aria-checked="false"/g) || []).length, 3);
  assert.match(html, /role="menuitem" tabindex="-1"/);
});

test('Nunjucks combobox accepts null and preserves a zero value', () => {
  const root = fileURLToPath(new URL('../../src/templates/nunjucks/', import.meta.url));
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(root), { autoescape: true });
  const template = '{% from "combobox.njk" import combobox %}{{ combobox(selected=selected) }}';
  assert.match(env.renderString(template, { selected: null }), /value=''/);
  for (const selected of [0, [0]]) assert.match(env.renderString(template, { selected }), /value='0'/);
  for (const [selected, expected] of [['', []], [0, [0]]]) {
    const html = env.renderString(template.replace('selected=selected', 'selected=selected, multiple=true'), { selected });
    assert.deepEqual(JSON.parse(parseHTML(html).document.querySelector('input[type=hidden]').value), expected);
  }
  for (const autoescape of [false, true]) {
    const renderer = new nunjucks.Environment(new nunjucks.FileSystemLoader(root), { autoescape });
    for (const selected of [null, '', 0, "today's choice"]) {
      const html = renderer.renderString(template.replace('selected=selected', 'selected=selected, format="object"'), { selected });
      const value = parseHTML(html).document.querySelector('input[type=hidden]').value;
      assert.deepEqual(JSON.parse(value), selected === null || selected === '' ? null : { value: selected, label: selected });
    }
  }
});

test('Select serializes only selected options and uses the displayed text for missing keys', () => {
  const root = fileURLToPath(new URL('../../src/templates/nunjucks/', import.meta.url));
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(root), { autoescape: true });
  const template = '{% from "select.njk" import select %}{{ select(items=items, selected=selected, multiple=multiple, placeholder=placeholder, format="object") }}';
  const blue = { value: 'Blue', label: 'Blue' };
  const red = { value: 'red', label: 'red' };
  const items = [{ type: 'separator' }, { label: 'Blue' }, { type: 'group', items: [{ value: 'red' }] }];
  for (const [options, label, payload] of [
    [{ multiple: true, selected: [] }, '', []],
    [{ multiple: true, selected: ['missing'], placeholder: 'Pick' }, 'Pick', []],
    [{}, 'Blue', blue],
    [{ selected: 'red' }, 'red', red],
    [{ multiple: true, selected: ['Blue', 'red'] }, 'Blue, red', [blue, red]],
  ]) {
    const { document } = parseHTML(env.renderString(template, { items, ...options }));
    assert.equal(document.querySelector('[role=group]').hasAttribute('aria-labelledby'), false);
    assert.equal(document.querySelector('button span').textContent, label);
    assert.deepEqual(JSON.parse(document.querySelector('input[type=hidden]').value), payload);
  }
});
