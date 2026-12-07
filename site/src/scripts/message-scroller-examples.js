// Each Code tab includes just the controls and script used by that example.
export function exampleScript(id, variant, scripted) {
  const common = `const card = document.getElementById('${id}');
const log = card.querySelector('[role="log"]');
const viewport = log.parentElement;
const latest = viewport.nextElementSibling;
const atEnd = () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 2;
function updateLatest() { latest.hidden = atEnd(); }
function end() {
  log.style.minHeight = '';
  viewport.scrollTop = viewport.scrollHeight;
  updateLatest();
}
latest.onclick = end;
viewport.addEventListener('scroll', updateLatest);
${['anchoring', 'demo', 'group', 'context', 'opening', 'animation', 'visibility', 'commands'].includes(variant) ? `function jump(item) {
  const offset = parseFloat(getComputedStyle(viewport).scrollPaddingBlockStart) || 0;
  const top = item.getBoundingClientRect().top - viewport.getBoundingClientRect().top + viewport.scrollTop - offset;
  log.style.minHeight = Math.max(0, top + viewport.clientHeight) + 'px';
  viewport.scrollTop = top;
  updateLatest();
}` : ''}
requestAnimationFrame(() => { ${variant === 'opening' ? "jump([...log.querySelectorAll('[data-anchor]')].pop());" : variant === 'status' ? 'updateLatest();' : 'end();'} });`;
  const status = `const output = card.querySelector('output');
function update() {
  const up = viewport.scrollTop > 2;
  const down = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop > 2;
  if (up && down) output.value = 'You can scroll both ways.';
  else if (down) output.value = 'At the top. Scroll down.';
  else if (up) output.value = 'At the bottom. Scroll up.';
  else output.value = 'All messages fit in the viewport.';
}
viewport.addEventListener('scroll', update);
new ResizeObserver(update).observe(viewport);
update();`;
  const jumps = `card.addEventListener('click', event => {
  const item = event.target.closest('[data-jump]');
  if (!item) return;
  ${variant === 'visibility' ? "card.querySelector('.popover > button').click();" : ''}
  jump(log.querySelector('[data-message="' + item.dataset.jump + '"]'));
});`;
  const outline = `const turns = [...log.querySelectorAll('[data-anchor]')];
function update() {
  const top = viewport.getBoundingClientRect().top;
  const current = turns.findLast(turn => turn.getBoundingClientRect().top <= top + 16) || turns[0];
  turns.forEach((turn, i) => {
    card.querySelector('[data-line="' + i + '"]').toggleAttribute('data-current', turn === current);
    const link = card.querySelector('[data-jump="' + turn.dataset.message + '"]');
    if (turn === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
viewport.addEventListener('scroll', update);
update();`;
  const opening = `card.addEventListener('change', event => {
  if (event.target.value === 'end') end();
  else if (event.target.value === 'start') {
    log.style.minHeight = '';
    viewport.scrollTop = 0;
    updateLatest();
  } else jump([...log.querySelectorAll('[data-anchor]')].pop());
});`;
  let actions;
  if (variant === 'opening') actions = opening;
  else if (variant === 'status') actions = status;
  else if (variant === 'commands') actions = jumps;
  else if (variant === 'visibility') actions = jumps + '\n' + outline;
  else {
    const setup = `const queue = [...card.querySelector('template').content.children];
const initial = [...log.children].map(node => node.cloneNode(true));
const reset = card.querySelector('[data-reset]');
let cursor = 0;
function restore() {
  log.replaceChildren(...initial.map(node => node.cloneNode(true)));
  cursor = 0;
  requestAnimationFrame(() => { if (cursor === 0) end(); });
}`;
    if (scripted) {
      const slider = variant === 'context' ? `const slider = card.querySelector('[type="range"]');
function updatePeek() {
  viewport.style.scrollPaddingBlockStart = (24 + Number(slider.value)) + 'px';
  card.querySelector('output').value = slider.value + 'px';
}
slider.addEventListener('input', updatePeek);` : '';
      const animation = variant === 'animation' ? `function animate(turn) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = [
    {}, { transform: 'translateY(10px)' }, { transform: 'translateX(18px)' },
    { transform: 'scale(.94)' }, { transform: 'translateY(12px) scale(.96)' },
    { filter: 'blur(4px)', transform: 'translateY(6px)' }, { transform: 'scale(.98)' }
  ][card.querySelector('select').selectedIndex];
  const spring = card.querySelector('select').value === 'Spring Bounce';
  turn.querySelector('.bubble').animate([{ opacity: 0, ...start }, { opacity: 1, transform: 'none', filter: 'none' }], {
    duration: spring ? 420 : 220, easing: spring ? 'cubic-bezier(.2,1.6,.4,1)' : 'ease-out'
  });
}` : '';
      actions = `${setup}
const send = card.querySelector('[data-send]');
${slider}
${animation}
function update() {
  const busy = log.getAttribute('aria-busy') === 'true';
  send.disabled = busy || cursor >= queue.length;
  reset.disabled = busy${['animation','streaming'].includes(variant) ? ' || cursor === 0' : ''};
  ${variant === 'context' ? 'slider.disabled = busy;' : ''}
  ${variant !== 'animation' ? `card.querySelector('[data-prompt]').textContent = queue[cursor]?.querySelector('.bubble').textContent.trim() || 'No messages queued. Reset the conversation.';` : ''}
}
send.onclick = async () => {
  if (send.disabled) return;
  const turn = queue[cursor++].cloneNode(true);
  const reply = queue[cursor++].cloneNode(true);
  const body = reply.querySelector('.bubble');
  const full = body.firstElementChild;
  const text = [...body.querySelectorAll('p')].map(p => p.textContent).join('\\n\\n');
  const partial = document.createElement('p');
  partial.className = 'whitespace-pre-line';
  body.replaceChildren(partial);
  log.querySelector('.empty')?.remove();
  log.setAttribute('aria-busy', 'true');
  ${variant === 'streaming' ? 'const follow = atEnd();' : ''}
  log.append(turn, reply);
  ${variant === 'streaming' ? 'if (follow) end();' : 'jump(turn);'}
  ${variant === 'animation' ? 'animate(turn);' : ''}
  update();
  for (const token of text.match(/\\S+\\s*/g) || []) {
    if (!reply.isConnected) return;
    ${variant === 'streaming' ? 'const follow = atEnd();' : ''}
    partial.append(token);
    ${variant === 'streaming' ? 'if (follow) end();' : ''}
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  ${variant === 'streaming' ? 'const finishAtEnd = atEnd();' : ''}
  body.replaceChildren(full);
  ${variant === 'streaming' ? 'if (finishAtEnd) end();' : ''}
  updateLatest();
  log.removeAttribute('aria-busy');
  update();
};
reset.onclick = () => {
  restore();
  ${variant === 'context' ? 'slider.value = 64; updatePeek();' : ''}
  update();
};
update();`;
    } else if (variant === 'anchoring') {
      actions = `${setup}
const send = card.querySelector('[data-send]');
function restart() {
  restore();
  reset.disabled = true;
  send.disabled = false;
}
card.addEventListener('change', restart);
reset.onclick = restart;
send.onclick = () => {
  const turn = queue[cursor++].cloneNode(true);
  const role = turn.dataset.align === 'end' ? 'User' : 'Assistant';
  turn.toggleAttribute('data-anchor', card.querySelector('input:checked').value === role);
  log.querySelector('.empty')?.remove();
  log.append(turn);
  if (turn.hasAttribute('data-anchor')) jump(turn);
  updateLatest();
  reset.disabled = false;
  send.disabled = cursor === queue.length;
};`;
    } else {
      const group = variant === 'group';
      actions = `${setup}
const action = card.querySelector('[data-action]');
function update() {
  reset.disabled = cursor === 0;
  action.disabled = cursor === queue.length;
  action.textContent = cursor ? '${group ? 'Send Message as Rocky' : 'History Loaded'}' : '${group ? 'Add Rocky' : 'Load History'}';
  ${group ? "card.querySelector('footer p').textContent = cursor ? \"Now send Rocky’s reply into the conversation\" : 'This will create a marker and make it the anchor';" : ''}
}
action.onclick = () => {
  ${group ? "const row = queue[cursor++].cloneNode(true);\n  log.append(row);\n  if (row.hasAttribute('data-anchor')) jump(row);\n  updateLatest();" : 'const height = viewport.scrollHeight;\n  log.prepend(...queue.map(message => message.cloneNode(true)));\n  viewport.scrollTop += viewport.scrollHeight - height;\n  updateLatest();\n  cursor = queue.length;'}
  update();
};
reset.onclick = () => { restore(); update(); };`;
    }
  }
  return '{\n' + (common + '\n' + actions).split('\n').filter(line => line.trim()).map(line => '  ' + line).join('\n') + '\n}';
}
