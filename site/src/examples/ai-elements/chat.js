const chat = document.getElementById('ai-chat');
const log = chat.querySelector('[role="log"]');
const latest = log.nextElementSibling;
const empty = chat.querySelector('.empty');
const form = chat.querySelector('form');
const input = form.elements.namedItem('message');
const send = form.querySelector('[type="submit"]');
const stop = send.nextElementSibling;
const files = form.elements.namedItem('context');
const context = form.querySelector('[role="status"]');
const options = form.querySelectorAll('[role="menuitem"]');
options[0].onclick = () => files.click();
files.onchange = () => context.textContent = Array.from(files.files, file => file.name).join(', ');
for (const option of [options[1], options[2]]) {
  option.onclick = () => {
    files.value = '';
    context.textContent = option.textContent.trim();
  };
}

const [message, first, second, third, check] = chat.querySelectorAll('template');
const examples = [
  {
    reply: first,
    prompt: input.defaultValue,
    thought: 'I’ll check whether the layout already loads the Basecoat runtime.',
    command: 'rg -l basecoat.min.js templates',
    result: 'templates/layout.html',
  },
  {
    reply: second,
    prompt: 'Make it follow the system setting by default.',
    thought: 'I’ll check how the layout selects the initial theme before the page renders.',
    command: 'rg -n themeMode templates/layout.html',
    result: '12:  const mode = localStorage.getItem("themeMode") ?? "light"',
  },
  {
    reply: third,
    prompt: 'Run the build before I ship it.',
    command: 'pnpm build',
    result: 'Building the Basecoat site…\n\n✓ Compiled successfully in 4.2s\n✓ Linting and checking validity of types\n✓ Generating static pages (12/12)',
  },
];
let index = 0;
let active;
const atEnd = () => log.scrollHeight - log.clientHeight - log.scrollTop <= 2;
log.onscroll = () => latest.hidden = atEnd();
latest.onclick = () => {
  log.scrollTop = log.scrollHeight;
  log.focus({ preventScroll: true });
};
function finish() {
  active = null;
  stop.onclick = null;
  reset.disabled = false;
  log.setAttribute('aria-busy', 'false');
  send.hidden = false;
  stop.hidden = true;
  input.disabled = false;
  input.value = examples[index]?.prompt ?? '';
  send.disabled = !input.value;
}
const reset = chat.querySelector('header button');
reset.onclick = () => {
  log.replaceChildren();
  log.parentElement.hidden = true;
  latest.hidden = true;
  empty.hidden = false;
  context.textContent = '';
  files.value = '';
  index = 0;
  finish();
};
input.oninput = () => send.disabled = !input.value.trim();
input.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!send.disabled) form.requestSubmit(send);
  }
};
form.onsubmit = async event => {
  event.preventDefault();
  const prompt = input.value.trim();
  if (active || !prompt) return;
  const demo = examples[index];
  const turn = message.content.cloneNode(true);
  turn.querySelector('.bubble p').textContent = prompt;
  const [thought, tool] = turn.querySelectorAll('details');
  const reply = turn.querySelector('.message:last-child > div > div');
  const scripted = prompt === demo?.prompt;
  thought.parentElement.hidden = !scripted || !demo.thought;
  thought.querySelector('div').textContent = demo?.thought ?? '';
  empty.hidden = true;
  log.parentElement.hidden = false;
  log.setAttribute('aria-busy', 'true');
  log.append(turn);
  log.scrollTop = log.scrollHeight;
  latest.hidden = true;
  active = reply;
  reset.disabled = true;
  input.value = '';
  input.disabled = true;
  files.value = '';
  context.textContent = '';
  send.hidden = true;
  let thinking = scripted && !!demo.thought;
  let running = false;
  stop.onclick = () => {
    const follow = atEnd();
    if (thinking) thought.parentElement.hidden = true;
    if (running) tool.parentElement.hidden = true;
    if (thought.parentElement.hidden && tool.parentElement.hidden) reply.previousElementSibling.hidden = true;
    const status = document.createElement('p');
    status.className = 'text-muted-foreground';
    status.textContent = 'Stopped.';
    reply.append(status);
    if (follow) log.scrollTop = log.scrollHeight;
    latest.hidden = atEnd();
    finish();
    input.focus({ preventScroll: true });
  };
  stop.hidden = false;
  stop.focus({ preventScroll: true });
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  if (scripted) {
    if (thinking) {
      thought.querySelector('svg').classList.add('motion-safe:animate-spin');
      await pause(1000);
    }
    if (active !== reply || !chat.isConnected) return;
    const follow = atEnd();
    thinking = false;
    thought.open = false;
    thought.querySelector('svg').replaceWith(check.content.cloneNode(true));
    thought.querySelector('span').textContent = 'Thought';
    running = true;
    const pending = document.createElement('div');
    pending.className = 'trace-line shimmer';
    pending.append(tool.querySelector('svg').cloneNode(true), 'Running ' + demo.command);
    tool.hidden = true;
    tool.after(pending);
    tool.parentElement.hidden = false;
    const title = tool.querySelector('span');
    if (follow) log.scrollTop = log.scrollHeight;
    latest.hidden = atEnd();
    await pause(demo.thought ? 800 : 1600);
    pending.remove();
    tool.hidden = false;
    if (active !== reply || !chat.isConnected) return;
    running = false;
    title.textContent = 'Ran ' + demo.command;
    tool.querySelector('code').textContent = demo.result;
  }
  if (!scripted) reply.previousElementSibling.hidden = true;
  const parts = scripted ? demo.reply.content.cloneNode(true) : document.createDocumentFragment();
  if (!scripted) {
    const hint = document.createElement('p');
    hint.textContent = 'This demo only knows the scripted turns. Press reset to start over.';
    parts.append(hint);
  }
  // Stream text without parsing HTML or splitting syntax-highlighted code.
  for (const part of Array.from(parts.children)) {
    const text = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    const chunks = [];
    if (!part.matches('.code-block')) {
      while (text.nextNode()) {
        const node = text.currentNode;
        for (const word of node.data.match(/\s*\S+\s*/g) ?? []) chunks.push([node, word]);
        node.data = '';
      }
    }
    const follow = atEnd();
    reply.append(part);
    if (follow) log.scrollTop = log.scrollHeight;
    latest.hidden = atEnd();
    for (const [node, word] of chunks) {
      await pause(32);
      if (active !== reply || !chat.isConnected) return;
      const follow = atEnd();
      node.appendData(word);
      if (follow) log.scrollTop = log.scrollHeight;
      latest.hidden = atEnd();
    }
  }
  if (scripted) index++;
  finish();
  if (document.activeElement === document.body) input.focus({ preventScroll: true });
};
