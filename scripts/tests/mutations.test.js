import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';

const runtime = fs.readFileSync(new URL('../../src/js/basecoat.js', import.meta.url), 'utf8');

function setup(onInit) {
  const { window, document } = parseHTML('<html><body></body></html>');
  vm.runInNewContext(runtime, {
    window, document, Node: window.Node, MutationObserver: window.MutationObserver, console,
  });
  const api = window.basecoat;
  const events = [];
  api.register('probe', '.probe', element => {
    events.push('init ' + element.id);
    element.dataset.probeInitialized = 'true';
    element._destroy = () => events.push('destroy ' + element.id);
    onInit?.(element, api);
  });
  api.start();
  return { document, api, events };
}

test('a lease acquired within one added subtree pauses its remaining children', () => {
  let resume;
  const { api, document, events } = setup((element, runtime) => {
    if (element.id === 'a') resume = runtime.deferMutations();
  });
  const release = api.deferMutations();
  const group = document.createElement('section');
  group.innerHTML = '<i id="a" class="probe"></i><i id="b" class="probe"></i>';
  document.body.append(group);
  release();
  assert.deepEqual(events, ['init a']);
  group.lastElementChild.remove();
  group.insertAdjacentHTML('beforeend', '<i id="c" class="probe"></i>');
  resume();
  assert.deepEqual(events, ['init a', 'init c']);
  api.stop();
});

test('overlapping leases reconcile a settled replacement and skip transient nodes', () => {
  const { api, document, events } = setup();
  document.body.innerHTML = '<i id="old" class="probe"></i>';
  api.deferMutations()();
  const first = api.deferMutations();
  const second = api.deferMutations();
  document.body.innerHTML = '<i id="temp" class="probe"></i>';
  document.body.innerHTML = '<i id="new" class="probe"></i>';
  second();
  second();
  assert.deepEqual(events, ['init old']);
  first();
  assert.deepEqual(events, ['init old', 'destroy old', 'init new']);
  api.stop();
});

test('stopping during deferral cleans up removals and leaves additions for explicit init', () => {
  const { api, document, events } = setup();
  document.body.innerHTML = '<i id="before" class="probe"></i>';
  api.deferMutations()();
  const release = api.deferMutations();
  document.body.innerHTML = '<i id="after" class="probe"></i>';
  api.stop();
  release();
  assert.deepEqual(events, ['init before', 'destroy before']);
  api.start();
  api.initAll();
  assert.deepEqual(events, ['init before', 'destroy before', 'init after']);
  api.stop();
});

test('replacing document.body cleans up detached components and initializes restored snapshots', () => {
  const { api, document, events } = setup();
  document.body.innerHTML = '<i id="first" class="probe"></i>';
  api.deferMutations()();
  assert.deepEqual(events, ['init first']);

  // Simulate Turbo Drive / HTMX swapping <body> with a fresh body and a cached snapshot carrying stale markers.
  const nextBody = document.createElement('body');
  nextBody.innerHTML = '<i id="second" class="probe"></i><i id="restored" class="probe" data-probe-initialized="true" data-basecoat-component="probe"></i>';
  document.body.replaceWith(nextBody);
  api.deferMutations()();
  assert.deepEqual(events, ['init first', 'destroy first', 'init second', 'init restored']);

  // Simulate a DOM morph stripping data-*-initialized from a live element: refresh() and initAll() both restore markers without double-init.
  const live = document.getElementById('second');
  live.removeAttribute('data-probe-initialized');
  delete live.dataset.basecoatComponent;
  api.refresh(live);
  assert.equal(live.getAttribute('data-probe-initialized'), 'true');
  assert.equal(live.dataset.basecoatComponent, 'probe');
  live.removeAttribute('data-probe-initialized');
  delete live.dataset.basecoatComponent;
  api.initAll();
  assert.equal(live.getAttribute('data-probe-initialized'), 'true');
  assert.equal(live.dataset.basecoatComponent, 'probe');
  assert.deepEqual(events, ['init first', 'destroy first', 'init second', 'init restored']);

  // Forced reinit still destroys and reinitializes live instances cleanly.
  api.init('probe', { force: true });
  assert.deepEqual(events, [
    'init first', 'destroy first', 'init second', 'init restored',
    'destroy second', 'init second', 'destroy restored', 'init restored',
  ]);
  api.stop();
});

test('batched insertions recognize late registrations, nested components and stale clones', () => {
  const { api, document, events } = setup();
  document.body.append(document.createElement('span'));
  api.deferMutations()();

  api.register('late', '.late:not([data-late-initialized]), .alias', element => {
    element.dataset.lateInitialized = 'true';
    events.push('init ' + element.id);
  });
  document.body.insertAdjacentHTML('beforeend',
    '<span></span><div><i class="alias" id="nested"></i></div>' +
    '<i id="clone" class="late" data-late-initialized="true" data-basecoat-component="late"></i>');
  api.deferMutations()();
  assert.deepEqual(events, ['init nested', 'init clone']);
  api.stop();
});
