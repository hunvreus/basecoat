const run = activity.querySelector('details');
const finish = progress(run.querySelector('summary'), 'Running the research subagent');
const steps = run.querySelectorAll('li');
const result = run.querySelector('p');
run.open = true;
result.hidden = true;
for (const step of steps) step.hidden = true;
for (const step of steps) {
  if (!turn.isConnected) return;
  const details = step.querySelector('details');
  const line = document.createElement('div');
  line.className = 'trace-line';
  line.append(...details.querySelector('summary').cloneNode(true).childNodes);
  progress(line, line.querySelector('span').textContent.replace(/^Ran /, 'Running '));
  details.hidden = true;
  step.append(line);
  step.hidden = false;
  await pause(900);
  line.remove();
  details.open = false;
  details.hidden = false;
}
finish();
result.hidden = false;
