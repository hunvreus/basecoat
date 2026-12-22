// Conversation fixtures adapted from shadcn/ui's Base examples. See LICENSE.md.
const indent = html => html.replace(/^/gm, '  ');
const trace = (...steps) => `<ol class="trace" role="list" aria-label="Activity">
${indent(steps.join('\n'))}
</ol>`;

function step(icon, title, body = '', open = false, error = false, detail = '') {
  const style = error ? 'trace-line text-destructive hover:text-destructive'
    : icon === 'loader-circle' ? 'trace-line motion-safe:[&>svg]:animate-spin'
    : 'trace-line';
  const label = (icon ? '{{' + icon + '}}\n' : '') + (icon === 'loader-circle' ? '<span class="shimmer">' : '<span>') + title + '</span>' + (detail ? '\n<small>' + detail + '</small>' : '');
  if (!body) return `<li class="${style}">
${indent(label)}
</li>`;
  return `<li>
  <details${open ? ' open' : ''}>
    <summary class="${style}">
${indent(indent(indent(label)))}
    </summary>
    <div>
${indent(indent(indent(body)))}
    </div>
  </details>
</li>`;
}

const output = text => `<div class="code-block" data-size="sm" dir="ltr">
  <pre data-wrap class="max-h-64"><code>${text.replaceAll('\n', '&#10;')}</code></pre>
</div>`;
const command = (name, result, open, error) =>
  step('terminal', (error ? 'Failed to run ' : 'Ran ') + name, output(result), open, error);
const done = title => step('circle-check', title);
const source = (url, label, globe = false) => `<li>
  <a class="trace-line" href="${url}" target="_blank" rel="noopener">
    ${globe ? '{{globe}}\n    ' : ''}<span>${label}</span>
    {{arrow-up-right}}
    <span class="sr-only">(opens in a new tab)</span>
  </a>
</li>`;

const frame = (title, location) => `<li>
  <a class="trace-line" href="#${location}">
    {{file-code}}
    <span>${title} in ${location}</span>
  </a>
</li>`;

function frameworkFrames(lines) {
  const items = lines.map(line => '  <li class="whitespace-nowrap">' + line + '</li>');
  return step('layers', lines.length + ' framework frames',
    '<ol class="flex flex-col gap-1 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs" dir="ltr">\n' +
    items.join('\n') + '\n</ol>');
}

const turns = {
  'chain-of-thought': [
    'Why does dark mode flash on page load?',
    trace(step('circle-check', 'Researched in 3 steps', trace(
      step('circle-check', 'Read the page load timeline', output('   0 ms  HTML received\n  80 ms  First paint\n 230 ms  Theme applied'), true),
      step('circle-check', 'Searched the Basecoat docs for theme settings', trace(
        source('https://basecoatui.com/components/theme-switcher/', 'Theme Switcher | basecoatui.com', true),
        source('https://basecoatui.com/installation/', 'Installation | basecoatui.com', true)
      )),
      step('circle-check', 'Searched the code for themeMode', '<div class="flex flex-wrap gap-1.5">\n  <span class="badge font-mono" data-variant="secondary">layout.html</span>\n  <span class="badge font-mono" data-variant="secondary">settings.html</span>\n</div>')
    ))),
    'The saved theme loads after the first paint. Read themeMode and apply the dark class before the stylesheet loads.',
  ],
  plan: [
    'Migrate the dialogs to Basecoat.',
    trace(step('route', 'Plan: migrate to Basecoat', trace(
      done('Install basecoat-css'), done('Use native dialog elements'), done('Wire up showModal() and close()'), done('Test focus and keyboard controls')
    ), true, false, '4 of 4 done')),
    'Migrated both dialogs to Basecoat. Escape closes each one and focus returns to its trigger.',
  ],
  queue: [
    'Add dark mode to the settings page.',
    trace(step('list-todo', '4 to do', '<ol class="trace" role="list" aria-label="To do"></ol>', true),
      step('list-checks', '4 completed', trace(
        done('Add a dark variant to the theme tokens'), done('Read the theme from a cookie'),
        done('Add a toggle to the settings page'), done('Check contrast on the charts')
      ), true)).replace('<li>', '<li hidden>'),
    'Dark mode is in. The toggle is under Settings, Appearance.',
  ],
  reasoning: [
    'Why is the checkout deploy so slow?',
    trace(step('', 'Thought for 5s', '<p>The deploy log has three phases. Install takes 38s and next build takes 52s, both normal for this repo.</p>\n<p class="mt-5">Image optimization takes 3m 50s. It reruns on every deploy because its cache key includes the commit hash, so the cache never hits.</p>', true)),
    'Image optimization is the bottleneck. Key its cache on the lockfile and the image directory instead of the commit hash, and the deploy should take under two minutes.',
  ],
  sources: [
    'How do I use Basecoat with Tailwind CSS?',
    trace(step('globe', 'Used 3 sources', trace(
      source('https://basecoatui.com/installation/', 'Installation | basecoatui.com'),
      source('https://basecoatui.com/customization/', 'Customization | basecoatui.com'),
      source('https://basecoatui.com/components/button/', 'Button | basecoatui.com')
    ), true)),
    'Install basecoat-css, then import basecoat-css/vega.css after Tailwind in your stylesheet. Try the btn class on a button to check the setup.',
  ],
  task: [
    'Add Open Graph metadata to the home page.',
    trace(step('circle-check', 'Found the project files', trace(step('', 'Searched for og:title'), step('', 'Read templates/layout.html'), step('', 'Read templates/index.html'))),
      step('circle-check', 'Updated the page metadata', trace(step('', 'Edited templates/layout.html'), step('', 'Edited templates/index.html')))),
    'Added Open Graph defaults to templates/layout.html and a title, description and image for the home page in templates/index.html.',
  ],
  terminal: [
    'Run the checks, then build the app.',
    trace(command('pnpm lint', '> acme-chat@0.1.0 lint\n> eslint .'),
      command('pnpm test', '> acme-chat@0.1.0 test\n> vitest run\n\n ✓ lib/ai.test.ts (6 tests) 41ms\n ✓ components/chat.test.ts (9 tests) 212ms\n\n Test Files  2 passed (2)\n      Tests  15 passed (15)'),
      command('pnpm build', '> acme-chat@0.1.0 build\n> vite build\n\ntransforming...\n✓ 12 modules transformed.\nrendering chunks...\ncomputing gzip size...\ndist/index.html           1.90 kB\ndist/assets/chat.css     18.52 kB\ndist/assets/chat.js      31.80 kB\n✓ built in 4.2s', true)),
    'Lint and tests pass. The production build finished in 4.2 seconds.',
  ],
  tool: [
    'Which package managers are installed?',
    trace(command('node --version', 'v24.18.0'), command('npm --version', '11.6.2'),
      command('pnpm --version', 'command not found: pnpm', true, true)),
    'Node 24 and npm 11 are installed. pnpm is not.',
  ],
  'test-results': [
    'Run the checkout tests.',
    trace(step('flask-conical', 'Ran 5 tests, 1 failed', trace(
      step('file-code', 'cart.test.ts, 3 tests', trace(step('check','adds an item'), step('check','removes an item'), step('check','applies a discount code'))),
      step('file-code', 'payment.test.ts, 2 tests, 1 failed', trace(
        step('check', 'charges the saved card'),
        step('x', 'retries a declined card', output('Expected 2 charge attempts, received 1\n\n  at Object.&lt;anonymous&gt; (src/payment.test.ts:58:22)'), true, true)
      ), true, true)
    ), true, true)),
    'One test failed. The payment client does not retry a declined card, so the second charge attempt never happens.',
  ],
  'stack-trace': [
    'Reset the database and seed it.',
    trace(command('pnpm prisma migrate reset --skip-seed', 'Database reset successful\n\nThe following migrations have been applied:\n\nmigrations/\n  └─ 20260912_init/\n  └─ 20260920_add_profiles/'),
      step('terminal', "Failed: TypeError: Cannot read properties of undefined (reading 'email')",
        '<p class="mb-2 font-mono text-xs text-destructive">TypeError: Cannot read properties of undefined (reading \'email\')</p>\n' +
        trace(frame('seedUsers', 'prisma/seed.ts:27'), frame('main', 'prisma/seed.ts:51'),
          frameworkFrames([
            'at Module._compile (node:internal/modules/cjs/loader:1554:14)',
            'at Object.transformer (node_modules/tsx/dist/register.cjs:3:1104)',
            'at Module.load (node:internal/modules/cjs/loader:1289:32)',
            'at process.processTicksAndRejections (node:internal/process/task_queues:105:5)'
          ])), true, true)),
    'The migrations ran, but the seed failed in seedUsers. One fixture has no profile, so profile.email is undefined.',
  ],
  subagent: [
    'Why does image optimization rerun on every deploy?',
    trace(step('circle-check', 'Ran the research subagent', trace(
      step('circle-check', 'Ran grep -rn cacheKey scripts', output('scripts/optimize-images.ts:14:  const cacheKey = process.env.COMMIT_SHA')),
      step('circle-check', 'Ran sed -n 13,15p scripts/optimize-images.ts', output('const cacheDir = ".cache/images"\nconst cacheKey = process.env.COMMIT_SHA\nconst cached = await restoreCache(cacheDir, cacheKey)')),
      step('circle-check', 'Ran ls public/images | wc -l', output('1240'))
    ) + '\n<p class="mt-3">The cache is keyed on the commit SHA, so every deploy misses it and optimizes all 1,240 images again.</p>', true)),
    'Image optimization reruns because its cache is keyed on the commit SHA, which changes on every deploy. Key the cache on a hash of public/images instead, and unchanged images will be skipped.',
  ],
};

const commands = {
  tool: ['node --version', 'npm --version', 'pnpm --version'],
  'stack-trace': ['pnpm prisma migrate reset --skip-seed', 'pnpm prisma db seed'],
  'test-results': ['pnpm test checkout'],
};

export function turn(name, read) {
  if (examples[name]) {
    return { html: `<div class="mx-auto w-full max-w-sm py-6 text-sm">\n${indent(examples[name])}\n</div>` };
  }
  if (!turns[name]) return;
  const [question, activity, answer] = turns[name];
  const reply = '<p>' + answer + '</p>';
  const content = name === 'sources' ? [reply, activity] : [activity, reply];
  const icons = ['plan', 'queue'].includes(name)
    ? '\n  <template>{{circle}}{{circle-dot}}</template>'
    : ['chain-of-thought', 'subagent', 'task'].includes(name) ? '\n  <template>{{loader-circle}}</template>' : '';
  const html = `<div id="ai-${name}" class="mx-auto flex min-h-72 w-full max-w-sm flex-col gap-4 py-6 text-sm">
  <div class="message" data-align="end">
    <div>
      <span class="sr-only">You</span>
      <div class="bubble" data-variant="muted">
        <p>${question}</p>
      </div>
    </div>
  </div>
  <div class="message">
    <div class="gap-4">
      <span class="sr-only">Assistant</span>
${indent(indent(indent(content.join('\n'))))}
    </div>
  </div>
  <button type="button" class="btn mt-auto self-start" data-size="sm" data-variant="outline">Replay</button>${icons}
</div>`;
  const spinner = ['chain-of-thought', 'task', 'subagent'].includes(name) ? read('progress.js') + '\n' : '';
  const steps = commands[name] ? read('steps.js')
    .replace('COMMANDS', JSON.stringify(commands[name]))
    .replace('DURATION', { 'test-results': '1500', 'stack-trace': 'index ? 1200 : 900', tool: '900' }[name])
    .replace('OPEN', { 'test-results': 'true', 'stack-trace': 'index === 1', tool: 'false' }[name])
    : read(name + '.js');
  const sequence = name === 'sources' ? steps : steps + '\nawait stream(answer);';
  const replay = read('replay.js').replace('  // Play activity', () => indent(spinner + sequence));
  return { html, script: replay };
}

const running = (title, icon = 'loader-circle') => `<li class="trace-line${icon === 'loader-circle' ? ' motion-safe:[&>svg]:animate-spin' : ''}">
  {{${icon}}}
  <span class="shimmer">${title}</span>
</li>`;
const failure = (title, detail) => step('x', title, output(detail), false, true);
const pending = title => `<li class="trace-line opacity-50">
  {{circle}}
  <span>${title}</span>
</li>`;
const examples = {
  'plan-description': trace(step('route', 'Plan: add dark mode',
    '<p class="mb-3">Store the theme in a cookie so the server renders the right one and the page does not flash on load.</p>\n' +
    trace(done('Add a dark variant to the theme tokens'), pending('Read the theme from a cookie on the server'),
      pending('Add a toggle to the settings page'), pending('Check contrast on the charts')), true, false, '1 of 4 done')),
  'queue-descriptions': trace(
    step('list-todo', '3 to do', trace(
      step('circle', 'Fix the focus ring on the select trigger', '<p>It is clipped by overflow-hidden on the field.</p>'),
      step('circle', 'Update the registry snapshots'),
      step('circle', 'Add tests for the combobox', '<p>Typing, clearing and keyboard selection.</p>')), true),
    step('list-checks', '2 completed', trace(
      step('circle-check', 'Write the migration guide', '<p>Cover the renamed props and the new data attributes.</p>'),
      done('Add a changeset')))),
  'reasoning-duration': trace(step('circle-check', 'Thought',
    '<p>The build log shows install and compile finish in under a minute. Image optimization takes almost four, and it reruns on every deploy because the cache key includes the commit hash.</p>', false, false, '12s')),
  'stack-trace-frames': trace(step('circle-x', "Failed: TypeError: Cannot read properties of undefined (reading 'total')",
    "<p class=\"mb-2 font-mono text-xs text-destructive\">TypeError: Cannot read properties of undefined (reading 'total')</p>\n" +
    trace(frame('formatInvoice', 'app/lib/billing.ts:42'), frame('renderInvoiceRow', 'app/components/invoice-row.ts:18'),
      frameworkFrames([
            'at Array.map (&lt;anonymous&gt;)',
            'at Array.forEach (&lt;anonymous&gt;)',
            'at async Promise.all (index 0)',
            'at process.processTicksAndRejections (node:internal/process/task_queues:105:5)'
          ])), true, true)),
  'subagent-running': trace(step('loader-circle', 'Running the research agent', trace(
    done('Ran grep -rn cacheKey scripts'), running('Running sed -n 13,15p scripts/optimize-images.ts')), true)),
  'subagent-details': trace(step('circle-check', 'Ran the research agent',
    '<div class="flex flex-wrap gap-1.5">\n  <span class="badge" data-variant="secondary">anthropic/claude-sonnet-4.5</span>\n  <span class="badge font-mono" data-variant="outline">runCommand</span>\n</div>\n' +
    '<p class="my-3">Find out why image optimization reruns on every deploy.</p>\n' +
    trace(done('Ran grep -rn cacheKey scripts'), done('Ran sed -n 13,15p scripts/optimize-images.ts')) +
    '\n<p class="mt-3">The cache is keyed on the commit SHA.</p>', true, false, '48s')),
  'terminal-error': trace(step('terminal', 'Ran pnpm install'),
    step('terminal', 'pnpm lint exited with code 1', output("> acme-chat@0.1.0 lint\n> eslint .\n\napi/chat.ts\n  14:7  error  'model' is assigned a value but never used  no-unused-vars\n\ncomponents/chat.ts\n  42:5  error  Unexpected console statement  no-console\n\n✖ 2 problems (2 errors, 0 warnings)\n\n ELIFECYCLE  Command failed with exit code 1."), true, true)),
  'test-results-suites': trace(step('flask-conical', 'Ran 8 tests, 2 failed, 1 skipped', trace(
    step('file-code', 'auth.test.ts, 3 tests', trace(step('check', 'logs in with valid credentials'), step('check', 'rejects an invalid password'), step('check', 'refreshes an expired token'))),
    step('file-code', 'user-api.test.ts, 3 tests, 1 failed, 1 skipped', trace(
      step('check', 'creates a user'), failure('updates a user profile', 'Expected status 200, received 500\n\n  at Object.&lt;anonymous&gt; (src/user-api.test.ts:45:12)'), step('circle-dashed', 'Skipped deletes a user')), true, true),
    step('file-code', 'db.test.ts, 2 tests, 1 failed', trace(
      step('check', 'connects to the database'), failure('times out a slow query', 'Exceeded timeout of 5000 ms for a test.\n\n  at Object.&lt;anonymous&gt; (src/db.test.ts:22:3)')), true, true)
  ), true, true)),
  'tool-states': trace(command('git status --short', ' M api/chat.ts\n M components/chat.ts'),
    command('pnpm dev', 'Command timed out after 120 seconds.', false, true),
    step('terminal', 'Denied rm -rf dist'), running('Running pnpm test', 'terminal')),
};
