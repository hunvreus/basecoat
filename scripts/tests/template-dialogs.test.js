import test from 'node:test';
import assert from 'node:assert/strict';
import nunjucks from 'nunjucks';
import { fileURLToPath } from 'node:url';

const render = (template) => {
  const root = fileURLToPath(new URL('../../src/templates/nunjucks/', import.meta.url));
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(root), { autoescape: true });
  return env.renderString(`{% from "dialog.njk" import dialog, alert_dialog, sheet, drawer %}${template}`).replace(/\s+/g, ' ').replace(/ >/g, '>');
};

test('dialog-family macros render their component markup', () => {
  const dialog = render('{% call dialog(id="d", title="Title") %}<p>Body</p>{% endcall %}');
  assert.match(dialog, /<dialog id="d" class="dialog\s*" aria-labelledby="d-title" onpointerdown=/);
  assert.match(dialog, /<div> <header> <h2 id="d-title">Title<\/h2> <\/header> <section> <p>Body<\/p> <\/section>/);
  assert.match(dialog, /aria-label="Close dialog"/);

  const alert = render('{{ alert_dialog(id="a", title="Sure?", description="No undo.", media="<svg></svg>", footer="<button>OK</button>") }}');
  assert.match(alert, /class="alert-dialog\s*" aria-labelledby="a-title" aria-describedby="a-description">/);
  assert.match(alert, /<header> <figure><svg><\/svg><\/figure> <h2 id="a-title">/);
  assert.doesNotMatch(alert, /onpointerdown|aria-label="Close|<section/);

  const sheet = render('{{ sheet(id="s", title="Edit", dialog_attrs={ "data-side": "top", class: "w-80" }) }}');
  assert.match(sheet, /class="sheet w-80" data-side="right" aria-labelledby="s-title">/);
  assert.equal((sheet.match(/data-side=/g) || []).length, 1);
  assert.match(sheet, /<article>.*aria-label="Close sheet".*<\/article>/);
  assert.doesNotMatch(sheet, /onpointerdown/);

  const drawer = render('{{ drawer(id="r", title="Goal", trigger="Open", footer="<button>Submit</button>") }}');
  assert.match(drawer, /onclick="document.getElementById\('r'\).showModal\(\)"/);
  assert.match(drawer, /<dialog id="r" class="drawer\s*" aria-labelledby="r-title">/);
  assert.match(drawer, /<article> <header>.*<footer> <button>Submit<\/button> <\/footer> <\/article>/);
  assert.doesNotMatch(drawer, /data-side|aria-label="Close/);
});
