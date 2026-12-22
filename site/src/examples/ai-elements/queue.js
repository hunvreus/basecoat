const [pending, completed] = activity.children;
const todo = pending.querySelector('ol');
const done = completed.querySelector('ol');
const [waiting, running] = turn.querySelector('template').content.children;
const check = done.querySelector('svg');
todo.append(...done.children);
for (const item of todo.children) item.querySelector('svg').replaceWith(waiting.cloneNode(true));
function update() {
  pending.hidden = !todo.children.length;
  completed.hidden = !done.children.length;
  pending.querySelector('summary span').textContent = todo.children.length + ' to do';
  completed.querySelector('summary span').textContent = done.children.length + ' completed';
}
update();
while (todo.firstElementChild && turn.isConnected) {
  const current = todo.firstElementChild;
  current.querySelector('svg').replaceWith(running.cloneNode(true));
  current.classList.add('shimmer');
  await pause(1400);
  current.classList.remove('shimmer');
  current.querySelector('svg').replaceWith(check.cloneNode(true));
  done.append(current);
  update();
}
