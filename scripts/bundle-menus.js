import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';

export const menuEntries = ['dropdown-menu.js', 'context-menu.js', 'menubar.js'];

export function bundleMenus(entries) {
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
