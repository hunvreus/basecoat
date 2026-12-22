const research = activity.querySelector('details');
const summary = research.querySelector('summary');
const finish = progress(summary, 'Researching');
const steps = Array.from(research.querySelector('ol').children);
let toggled = false;
summary.onclick = () => toggled = true;
research.open = true;
for (const step of steps) step.hidden = true;
for (const [index, step] of steps.entries()) {
  if (!turn.isConnected) return;
  const details = step.querySelector('details');
  const line = document.createElement('div');
  line.className = 'trace-line';
  line.append(...details.querySelector('summary').cloneNode(true).childNodes);
  const label = line.querySelector('span').textContent;
  progress(line, label.replace(/^Read /, 'Reading ').replace(/^Searched /, 'Searching '));
  details.hidden = true;
  step.append(line);
  step.hidden = false;
  await pause(900);
  line.remove();
  details.open = index === 0;
  details.hidden = false;
}
finish();
summary.onclick = null;
if (!toggled) research.open = false;
