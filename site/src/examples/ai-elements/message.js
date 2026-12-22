const turn = document.getElementById('ai-message');
const [copyQuestion, edit, copyReply, good, bad, retry] = turn.querySelectorAll('footer button');
const question = turn.querySelector('.bubble p');
const reply = copyReply.parentElement.previousElementSibling;
const status = turn.querySelector('footer output');
let timer;
async function copy(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    status.value = 'Copied';
    if (button === copyReply) {
      clearTimeout(timer);
      button.firstElementChild.classList.add('hidden');
      button.lastElementChild.hidden = false;
      button.dataset.tooltip = 'Copied';
      button.setAttribute('aria-label', 'Copied');
      timer = setTimeout(() => {
        button.firstElementChild.classList.remove('hidden');
        button.lastElementChild.hidden = true;
        button.dataset.tooltip = 'Copy';
        button.setAttribute('aria-label', 'Copy reply');
        status.value = '';
      }, 2000);
    }
  } catch {
    status.value = 'Copy unavailable';
  }
}
copyQuestion.onclick = () => copy(question.innerText);
copyReply.onclick = () => {
  const [intro, block, conclusion] = reply.children;
  const inline = paragraph => Array.from(paragraph.childNodes, node => {
    if (node.nodeName === 'CODE') return '`' + node.textContent + '`';
    if (node.nodeName === 'STRONG') return '**' + node.textContent + '**';
    return node.textContent;
  }).join('');
  const code = '```bash\n' + block.querySelector('code').textContent + '\n```';
  copy([inline(intro), code, inline(conclusion)].join('\n\n'), copyReply);
};
edit.onclick = () => {
  question.contentEditable = 'plaintext-only';
  question.focus();
  question.onblur = () => question.removeAttribute('contenteditable');
};
for (const vote of [good, bad]) {
  vote.onclick = () => {
    const selected = vote.getAttribute('aria-pressed') === 'true';
    good.setAttribute('aria-pressed', 'false');
    bad.setAttribute('aria-pressed', 'false');
    vote.setAttribute('aria-pressed', String(!selected));
  };
}
retry.onclick = () => {
  retry.disabled = true;
  reply.classList.add('shimmer');
  setTimeout(() => {
    reply.classList.remove('shimmer');
    retry.disabled = false;
  }, 900);
};
