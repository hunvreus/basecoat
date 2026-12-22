const form = document.getElementById('EXAMPLE_ID');
const field = form.elements.namedItem('prompt');
const files = form.elements.namedItem('files');
const attach = form.querySelector('footer button');
const send = form.querySelector('button[type="submit"]');
const list = form.querySelector('ul');
const selection = new DataTransfer();

function showFiles() {
  files.files = selection.files;
  list.replaceChildren();
  list.parentElement.hidden = !files.files.length;
  for (const [index, file] of Array.from(files.files).entries()) {
    const item = form.querySelector('template').content.cloneNode(true);
    item.querySelector('p').textContent = file.name;
    const remove = item.querySelector('button');
    remove.setAttribute('aria-label', 'Remove ' + file.name);
    remove.onclick = () => {
      selection.items.remove(index);
      showFiles();
      attach.focus();
    };
    list.append(item);
  }
}
attach.onclick = () => files.click();
files.onchange = () => {
  for (const file of files.files) selection.items.add(file);
  showFiles();
};
field.oninput = () => send.disabled = !field.value.trim();
field.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!send.disabled) form.requestSubmit(send);
  }
};
form.onsubmit = event => {
  event.preventDefault();
  if (!field.value.trim()) return;
  // Send new FormData(form) to your application before clearing the draft.
  field.value = '';
  selection.items.clear();
  showFiles();
  send.disabled = true;
  field.focus();
};
