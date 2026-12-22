const turn = document.getElementById('EXAMPLE_ID');
const [restore, resume] = turn.querySelectorAll('button');
const reply = resume.previousElementSibling;
const question = reply.previousElementSibling;
restore.onclick = () => {
  restore.hidden = question.hidden = reply.hidden = true;
  resume.hidden = false;
  resume.focus({ preventScroll: true });
};
resume.onclick = async () => {
  resume.hidden = true;
  question.hidden = false;
  await new Promise(resolve => setTimeout(resolve, 600));
  if (!turn.isConnected) return;
  reply.hidden = restore.hidden = false;
  restore.focus({ preventScroll: true });
};
