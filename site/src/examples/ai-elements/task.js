const tasks = Array.from(activity.children);
const verbs = { Found: 'Finding', Updated: 'Updating', Searched: 'Searching', Read: 'Reading', Edited: 'Editing' };
const running = label => label.replace(/^\w+/, verb => verbs[verb]);
for (const task of tasks) task.hidden = true;
for (const task of tasks) {
  const details = task.querySelector('details');
  const summary = details.querySelector('summary');
  const finish = progress(summary, running(summary.querySelector('span').textContent));
  const steps = task.querySelectorAll('li');
  let toggled = false;
  summary.onclick = () => toggled = true;
  for (const step of steps) step.hidden = true;
  task.hidden = false;
  details.open = true;
  for (const step of steps) {
    if (!turn.isConnected) return;
    const title = step.querySelector('span');
    const label = title.textContent;
    title.textContent = running(label);
    step.hidden = false;
    title.classList.add('shimmer');
    await pause(900);
    title.textContent = label;
    title.classList.remove('shimmer');
  }
  finish();
  summary.onclick = null;
  if (!toggled) details.open = false;
}
