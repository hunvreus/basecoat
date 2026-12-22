const commands = COMMANDS;
const rows = Array.from(activity.children);
for (const row of rows) row.hidden = true;
for (const [index, row] of rows.entries()) {
  if (!turn.isConnected) return;
  const details = row.querySelector('details');
  const summary = details.querySelector('summary');
  const line = document.createElement('div');
  line.className = 'trace-line shimmer';
  line.append(summary.querySelector('svg').cloneNode(true));
  const title = document.createElement('span');
  title.textContent = 'Running ' + commands[index];
  line.append(title);
  details.hidden = true;
  row.append(line);
  row.hidden = false;
  await pause(DURATION);
  line.remove();
  details.open = OPEN;
  details.hidden = false;
}
