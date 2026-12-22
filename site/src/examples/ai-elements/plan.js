const steps = activity.querySelectorAll('li.trace-line');
const count = activity.querySelector('small');
const title = activity.querySelector('summary span');
title.classList.add('shimmer');
activity.querySelector('details').open = true;
const [pending, running] = turn.querySelector('template').content.children;
const done = steps[0].querySelector('svg');
for (const step of steps) {
  step.querySelector('svg').replaceWith(pending.cloneNode(true));
  step.classList.add('opacity-50');
}
for (const [index, step] of steps.entries()) {
  if (!turn.isConnected) return;
  count.textContent = index + ' of ' + steps.length + ' done';
  step.querySelector('svg').replaceWith(running.cloneNode(true));
  step.classList.remove('opacity-50');
  step.classList.add('shimmer');
  await pause(1200);
  step.querySelector('svg').replaceWith(done.cloneNode(true));
  step.classList.remove('shimmer');
}
title.classList.remove('shimmer');
count.textContent = steps.length + ' of ' + steps.length + ' done';
