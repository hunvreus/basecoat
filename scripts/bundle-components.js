import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';

export const moduleEntries = ['date-picker.js', 'combobox.js', 'command.js', 'context-menu.js', 'dropdown-menu.js', 'input-otp.js', 'menubar.js', 'navigation-menu.js', 'range.js', 'select.js'];

export function bundleComponents(entries) {
  const result = buildSync({
    stdin: {
      contents: entries.map(name => `import './${name}';`).join('\n'),
      resolveDir: fileURLToPath(new URL('../src/js/', import.meta.url)),
    },
    bundle: true,
    format: 'iife',
    target: 'es2020',
    write: false,
  });
  return result.outputFiles[0].text;
}
