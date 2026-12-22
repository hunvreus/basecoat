const providers = {
  OpenAI: ['GPT-5', 'GPT-5 mini'],
  Anthropic: ['Claude Sonnet 4.5', 'Claude Haiku 4.5'],
};

function menu(prefix, label, value, groups) {
  const name = label.toLowerCase();
  const id = prefix + '-' + name;
  const items = Object.entries(groups).map(([heading, options]) => `          <div data-group-label>${heading}</div>
${options.map(option => `          <div role="menuitemradio" aria-checked="${value === option}">
            <span data-indicator>{{check}}</span>
            ${option}
          </div>`).join('\n')}`).join('\n          <hr role="separator" />\n');
  return `    <div class="dropdown-menu${name === 'model' ? ' ms-auto' : ''}">
      <input type="hidden" name="${name}" value="${value}" />
      <button type="button" class="btn rounded-full" data-variant="outline" id="${id}" aria-haspopup="menu" aria-expanded="false" aria-controls="${id}-options">
        <span${name === 'model' ? ' class="sr-only"' : ' class="text-muted-foreground"'}>${label}</span>
        <span class="max-w-28 truncate sm:max-w-none">${value}</span>
        {{chevron-down}}
      </button>
      <div data-popover class="${name === 'model' ? 'w-48' : 'w-36'} sm:start-0 sm:end-auto" data-align="end" aria-hidden="true">
        <div role="menu" id="${id}-options" aria-labelledby="${id}">
${items}
        </div>
      </div>
    </div>`;
}

export function composer(name, read) {
  if (!['model-selector', 'prompt-input', 'suggestion'].includes(name)) return;
  const id = 'ai-' + name;
  const suggest = name === 'suggestion';
  const controls = suggest ? '' : [
    menu(id, 'Model', 'GPT-5', providers),
    menu(id, 'Effort', 'Medium', { Effort: ['Low', 'Medium', 'High'] }),
  ].join('\n') + '\n';
  const html = `<form id="${id}" class="mx-auto grid w-full max-w-lg gap-2 py-6 text-sm" method="post" enctype="multipart/form-data">
${suggest ? read('suggestion.html') + '\n' : ''}  <div class="input-group" data-orientation="vertical">
    <header data-align="block-start" hidden>
      <ul class="attachment-group" aria-label="Attachments"></ul>
    </header>
    <textarea class="min-h-16 max-h-48 p-3" name="prompt" rows="2" aria-label="Message" placeholder="Ask the agent to change your code..." required></textarea>
    <footer data-align="block-end" class="flex-wrap gap-2">
      <input type="file" name="files" hidden multiple />
      <button type="button" class="btn rounded-full" data-size="icon" data-variant="outline" aria-label="Attach files">{{plus}}</button>
${controls.replace(/^    /gm,'      ')}      <button type="submit" class="btn rounded-full${suggest ? ' ms-auto' : ''}" data-size="icon" aria-label="Send" disabled>{{arrow-up}}</button>
    </footer>
  </div>
  <template>
    <li class="attachment" data-size="sm">
      <figure>{{file-text}}</figure>
      <section>
        <p dir="auto"></p>
      </section>
      <div>
        <button type="button" class="btn" data-variant="ghost" data-size="icon-xs">{{x}}</button>
      </div>
    </li>
  </template>
</form>`;
  return { html, script: read('prompt.js') + '\n' + read(suggest ? 'suggestion.js' : 'selection.js') };
}
