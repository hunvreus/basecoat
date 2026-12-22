import { codeToHtml } from 'shiki';

export async function highlight(code, lang, lineClasses = {}) {
  const highlighted = await codeToHtml(code, {
    lang,
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: 'light-dark()',
    transformers: [{
      line(node, index) {
        delete node.properties.class;
        if (lineClasses[index]) node.properties.class = lineClasses[index];
      },
    }],
  });
  return highlighted.match(/<code>([\s\S]*)<\/code>/)[1];
}
