import { defineConfig } from 'astro/config';
import { defaultStyle } from './src/style.js';
import { readFileSync } from 'node:fs';
import sitemap from '@astrojs/sitemap';
import reallySimpleDocs from 'reallysimpledocs/astro';

const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const siteUrl = process.env.SITE_URL || 'https://basecoatui.com';

const includeInSitemap = (page) => {
  const { pathname } = new URL(page);

  return pathname === '/' || (
    pathname.endsWith('/') &&
    !pathname.startsWith('/fragments/')
  );
};

export default defineConfig({
  site: siteUrl,
  server: {
    host: '127.0.0.1',
  },
  vite: {
    optimizeDeps: { include: ['chart.js/auto'] },
    build: {
      assetsInlineLimit: 0,
    },
    resolve: {
      dedupe: ['basecoat-css'],
    },
  },
  integrations: [
    {
      name: 'watch-docs-menu',
      hooks: {
        // ReallySimpleDocs collects the MDX page modules at startup.
        'astro:config:setup': ({ addWatchFile }) => addWatchFile(new URL('./src/docs/docs.json', import.meta.url)),
      },
    },
    reallySimpleDocs({
      docsDir: './src/docs',
      routeBase: '/',
      style: defaultStyle,
      css: false,
      bodyAttrs: {
        class: 'antialiased',
        'hx-boost': 'true',
        'hx-target': '#content',
        'hx-select': '#content',
        'hx-swap': 'outerHTML',
        'hx-push-url': 'true',
      },
      components: {
        Head: './src/components/StyleHead.astro',
        SidebarHeader: './src/components/SidebarHeader.astro',
        ContentHeader: './src/components/ContentHeader.astro',
      },
      site: {
        title: 'Basecoat',
        markdownExamples: {
          ...Object.fromEntries(
            JSON.parse(readFileSync(new URL('./src/docs/docs.json', import.meta.url), 'utf8')).menu
              .find(group => group.label === 'AI Elements').items.map(slug => [slug, ['AiExample']]),
          ),
          'kitchen-sink': ['KitchenExample', 'CalendarDependency', 'ChartExample', 'CodeBlockExample', 'DataTableExample', 'MessageScrollerExample', 'QuestionnaireExample'],
          'components/code-block': ['CodeBlockExample'],
          'components/data-table': ['DataTableExample'],
          'components/chart': ['ChartExample'],
          'components/calendar': ['CalendarDependency'],
          'components/date-picker': ['CalendarDependency', 'NaturalDateExample'],
          'components/input-otp': ['OtpFormExample'],
          'components/message-scroller': ['MessageScrollerExample'],
          'components/questionnaire': ['QuestionnaireExample'],
        },
        markdownVariables: { basecoatVersion: packageJson.version },
        llmsIntro: `> Basecoat provides shadcn/ui-style components in semantic HTML, Tailwind CSS, and vanilla JavaScript.

Start with the [agent setup and prompt](${new URL('/installation.md#using-basecoat-with-ai', siteUrl)}) or install the [Basecoat skill](${new URL('/.well-known/agent-skills/basecoat/SKILL.md', siteUrl)}) (\`npx skills add hunvreus/basecoat --skill basecoat\`), then fetch only the component pages you need. The [full Markdown reference](${new URL('/llms-full.txt', siteUrl)}) contains all pages.

## Key rules

- **Basecoat 1.x API:** Use root classes with \`data-variant\` and \`data-size\` attributes — not legacy v0 classes (\`btn-outline\`, \`btn-sm\`, \`badge-secondary\`).
- **Tailwind v4 + one standalone style bundle:** Import \`tailwindcss\` and one bundle (\`vega\`, \`nova\`, \`maia\`, \`lyra\`, \`mira\`, \`luma\`, \`sera\`, or \`rhea\`). Never layer two style bundles.
- **Semantic HTML + vanilla JS (no React):** No Radix, Base UI, \`asChild\`, or \`data-slot\`. Preserve documented elements, roles, and ARIA attributes.
- **Scripts:** \`all.min.js\` covers core interactive components. \`chart.js\` (requires Chart.js) and \`date-picker.js\` (requires Flatpickr) are separate opt-in scripts.`,
        subtitle: `v${packageJson.version}`,
        description: 'A components library built with Tailwind CSS that works with any web stack.',
        url: siteUrl,
        keywords: ['components', 'component library', 'component system', 'UI', 'UI kit', 'shadcn', 'shadcn/ui', 'Tailwind CSS', 'Tailwind', 'CSS', 'HTML', 'Jinja', 'Nunjucks', 'JS', 'JavaScript', 'vanilla JS', 'vanilla JavaScript'],
        author: {
          name: 'Ronan Berder',
          x: '@hunvreus',
        },
        favicon: 'favicon.svg',
        appleTouchIcon: 'apple-touch-icon.png',
        socialImage: 'social.png',
        logo: {
          svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" class="h-4 w-4"><rect width="256" height="256" fill="none"></rect><line x1="208" y1="128" x2="128" y2="208" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32"></line><line x1="192" y1="40" x2="40" y2="192" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32"></line></svg>',
        },
      },
    }),
    {
      name: 'preserve-command-dashes',
      hooks: {
        'astro:config:setup': ({ config }) => {
          if (config.markdown?.processor?.options) {
            config.markdown.processor.options.smartypants = { dashes: false };
          }
        },
      },
    },
    {
      name: 'agent-skills-well-known',
      hooks: {
        'astro:config:setup': ({ injectRoute, addWatchFile }) => {
          addWatchFile(new URL('../skills/basecoat/SKILL.md', import.meta.url));
          injectRoute({
            pattern: '/.well-known/agent-skills/index.json',
            entrypoint: './src/well-known/agent-skills-index.ts',
          });
          injectRoute({
            pattern: '/.well-known/agent-skills/basecoat/SKILL.md',
            entrypoint: './src/well-known/basecoat-skill.ts',
          });
        },
      },
    },
    sitemap({
      filter: includeInSitemap,
    }),
  ],
});
