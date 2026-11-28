import fs from 'fs/promises';
import path from 'path';

const styles = ['vega', 'nova', 'maia', 'lyra', 'mira', 'luma', 'sera', 'rhea'];
const excludedComponents = new Set(['form']);

// Keep cascade stable for components whose selectors intentionally compose.
const componentOrder = [
  'accordion',
  'alert',
  'avatar',
  'badge',
  'breadcrumb',
  'button',
  'button-group',
  'card',
  'chart',
  'collapsible',
  'command',
  'combobox',
  'dialog',
  'context-menu',
  'drawer',
  'dropdown-menu',
  'empty',
  'field',
  'hover-card',
  'checkbox',
  'input',
  'item',
  'kbd',
  'label',
  'native-select',
  'menubar',
  'navigation-menu',
  'popover',
  'progress',
  'radio',
  'range',
  'resizable',
  'select',
  'sidebar',
  'scrollbar',
  'skeleton',
  'switch',
  'table',
  'tabs',
  'textarea',
  'input-group',
  'toast',
  'tooltip',
];

async function existingComponentNames(cssDir) {
  const componentDir = path.join(cssDir, 'components');
  const files = await fs.readdir(componentDir);
  const names = files
    .filter((file) => file.endsWith('.css'))
    .map((file) => path.basename(file, '.css'))
    .filter((name) => !excludedComponents.has(name));
  const known = componentOrder.filter((name) => names.includes(name));
  const extra = names.filter((name) => !componentOrder.includes(name)).sort();
  return [...known, ...extra];
}

function componentImports(names) {
  return [
    '/* Components */',
    ...names.map((name) => `@import "./components/${name}.css";`),
  ].join('\n');
}

async function writeIfChanged(filePath, content) {
  let current = null;
  try {
    current = await fs.readFile(filePath, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (current !== content) await fs.writeFile(filePath, content);
}

export async function generateCssEntrypoints({ cssDir = path.resolve('src/css') } = {}) {
  const components = await existingComponentNames(cssDir);
  const componentsCss = `${componentImports(components)}\n`;
  const baseCss = `@import "./base/base.css";\n@import "./basecoat-components.css";\n`;

  await writeIfChanged(path.join(cssDir, 'basecoat-components.css'), componentsCss);
  await writeIfChanged(path.join(cssDir, 'basecoat-base.css'), baseCss);
  await writeIfChanged(path.join(cssDir, 'basecoat-base.cdn.css'), '@import "tailwindcss" source(none);\n@import "./basecoat-base.css";\n');

  for (const style of styles) {
    await writeIfChanged(
      path.join(cssDir, `basecoat-${style}.css`),
      `@import "./basecoat-base.css";\n@import "./styles/${style}.css";\n`,
    );
    await writeIfChanged(
      path.join(cssDir, `basecoat-${style}.cdn.css`),
      `@import "tailwindcss" source(none);\n@import "./basecoat-${style}.css";\n`,
    );
  }

  await writeIfChanged(path.join(cssDir, 'basecoat.css'), '@import "./basecoat-vega.css";\n');
  await writeIfChanged(path.join(cssDir, 'basecoat.all.css'), '@import "./basecoat.css";\n');
  await writeIfChanged(path.join(cssDir, 'basecoat.cdn.css'), '@import "tailwindcss" source(none);\n@import "./basecoat.css";\n');
  await writeIfChanged(path.join(cssDir, 'basecoat-compat.css'), '@import "./compat/legacy.css";\n');
  await writeIfChanged(path.join(cssDir, 'basecoat-compat.cdn.css'), [
    '@layer theme, base, components, utilities;',
    '@import "tailwindcss/theme.css" layer(theme);',
    '@import "tailwindcss/utilities.css" layer(utilities) source(none);',
    '@reference "./basecoat.css";',
    '@import "./basecoat-compat.css";',
    '',
  ].join('\n'));
  await writeIfChanged(path.join(cssDir, 'typeset.cdn.css'), '@import "./typeset.css";\n');

  return { components, styles };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await generateCssEntrypoints();
}
