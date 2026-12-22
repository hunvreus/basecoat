const commands = Array.from(activity.children);
for (const command of commands) command.hidden = true;
for (const command of commands) {
  const details = command.querySelector('details');
  const title = details.querySelector('summary span');
  const code = details.querySelector('code');
  const lines = code.textContent.split(String.fromCharCode(10));
  code.textContent = '';
  title.textContent = title.textContent.replace('Ran ', 'Running ');
  title.classList.add('shimmer');
  command.hidden = false;
  details.open = true;
  for (const [index, line] of lines.entries()) {
    if (!turn.isConnected) return;
    if (index) code.append(String.fromCharCode(10));
    code.append(line);
    await pause(220);
  }
  title.textContent = title.textContent.replace('Running ', 'Ran ');
  title.classList.remove('shimmer');
  details.open = false;
}
