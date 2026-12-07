# Agent Rules

## Communication
- Be concise and technical. No filler or flattering openers.
- Separate facts, decisions, risks, and open questions.
- State exactly what a partial change or review did not cover.
- Challenge incorrect assumptions with evidence from code, docs, or upstream.

## Project Intent
- Basecoat brings shadcn/ui's visual language to non-React stacks with Tailwind CSS, semantic HTML, and small vanilla JavaScript.
- Map upstream concepts, not their implementation. Basecoat is not a React, Radix, Base UI, `cn-*`, or `data-slot` port; do not reproduce mechanisms such as portals or shared viewports when native HTML expresses the concept.
- Prefer the platform: native elements, CSS state selectors, and JavaScript only for behavior HTML and CSS cannot provide.

## Source Boundaries
- Never hand-edit build outputs: `dist/**`, `templates/**`, `site/dist/**`, `site/public/assets/js/**`, `site/public/fragments/**`.
- Regenerate committed entrypoints such as `src/css/basecoat-vega.css` with `scripts/generate-css-entrypoints.js` or the build.

## Markup and Public API
- Use the simplest semantic markup that fits the content. Use `div` for layout when no semantic element fits.
- Keep DOM order equal to reading and focus order.
- Keep APIs small: one root class, semantic children, and ARIA or `data-*` attributes only for behavior or state.
- Identify children by element rather than class where possible: `input`, `textarea`, `select`, `button`, `a`, `label`, `fieldset`, `legend`, `header`, `section`, `footer`, `p`, `svg`, `kbd`, `hr`.
- Treat every new class, wrapper, `data-*` attribute, macro argument, or public selector as intentional API.
- Never add roles for styling.
- Compose existing components and layout utilities in examples. Add a component only when it owns reusable structure or behavior.
- Keep application decisions in examples. Load specialized libraries, such as calendar and chart engines, only on pages that use them.
- Prefer intentional divergence over awkward imitation when upstream markup does not map cleanly.

## Templates
- Add a macro when it removes repeated item markup or wires elements together through IDs and ARIA.
- Implement every macro in both Jinja and Nunjucks, reuse shared helpers such as the menu item renderer, and emit the same HTML as the component preview.
- Document macros only on the [Templates page](site/src/docs/templates.mdx). Component pages teach the HTML.

## Accessibility
- Start with the native element for the interaction, and give every control an accessible name.
- Preserve native form behavior for named controls: submission, validation, and reset.
- Use `<fieldset>`/`<legend>` for grouped controls and native `<dialog>` for dialogs.
- Composite widgets: skip disabled items for pointer and keyboard, respect orientation, and handle Escape, Enter, and Space according to role.
- Use logical properties for RTL; flip only icons with directional meaning.

## CSS
- Component CSS (`src/css/components/*.css`) owns structure, layout, accessibility selectors, and behavior hooks.
- Style packs (`src/css/styles/*.css`) own visuals: color, radius, shadow and ring, typography, spacing, variants, and state.
- Each style pack stands alone. Never build one by loading Vega and overriding it.
- The prebuilt CSS must include every style a component needs. Consumers must not depend on utilities copied from demos or templates.
- Prefer logical utilities (`ps`, `pe`, `ms`, `me`, `start`, `end`, `rounded-s`, `rounded-e`) and `border` for lines.
- Avoid `!important`. If unavoidable, keep the selector narrow and explain why.

## JavaScript
- JavaScript is behavior only; never use it to work around CSS architecture.
- Register with `window.basecoat.register()`. Return early on the `data-*-initialized` flag before binding listeners or changing markup.
- Add a refresh hook when a component must update its state or bindings after a partial DOM update. On teardown, release listeners, observers, timers, and frames.
- Generate minimal DOM that matches the documented HTML.
- Prefer native APIs and events. Emit custom events only at real integration points.
- Scope scrolling to component containers; avoid `scrollIntoView()` when it can scroll the page.

## Upstream
- Check upstream shadcn/ui (`https://github.com/shadcn-ui/ui`) in a local copy before changing a migrated component:
  - components: `apps/v4/registry/bases/base/ui/`
  - docs: `apps/v4/content/docs/components/base/`, `apps/v4/content/docs/ai-elements/base/`
  - examples: `apps/v4/examples/base/`, `apps/v4/registry/bases/base/examples/`
  - styles: `apps/v4/registry/styles/style-{vega,nova,maia,lyra,mira,luma,sera,rhea}.css`
- Review the Basecoat side in the same pass: component CSS, all eight style packs, JS, both template engines, and the docs page.
- Match the upstream example's appearance, defaults, and behavior after interaction using Basecoat markup.
- Keep example-specific layout in examples. Style and document the markup Basecoat supports.
- Classify each difference as `drift fixed`, `intentional`, or `deferred`.

## Docs
- Document Basecoat's HTML and JavaScript APIs. Omit React-only APIs such as `asChild`.
- Structure component pages as: title and preview, `## Usage`, optional `### HTML structure`, optional `### JavaScript API`, then `## Examples`. Sidebar may omit the preview because it is a page-wide layout.
- When a component defines how elements fit together, document that contract under `### HTML structure`. Use a nested `<dl>` like [Alert](site/src/docs/components/alert.mdx). Put each element in `<dt><code>`, explain it in `<dd>`, and nest its children there. Omit the section for a single element or an example-only composition when there is no structure to explain.
- Keep Usage to the minimal working snippet and key differences from upstream. Put variants, states, RTL, and richer patterns under Examples.
- Prefer concrete HTML over abstract composition trees. Add "Composition" or API reference sections only for stable Basecoat markup or real Basecoat APIs.
- Document limitations and intentional upstream differences beside the affected example. Omit upstream options that do not affect core use.
- Copyable code must match the preview, including setup and event handlers. Keep docs-only typography and layout outside the component.
- In HTML snippets, put each icon `<svg>` and each text-only or inline element on one line. Use multiple lines for block children, and do not add blank lines between adjacent markup.

## Validation
- Use the Node version in `.node-version`.
- Run `npm run build` after source or package changes and `npm run docs:build` after docs changes. `npm run check` and `npm run check:site` include those builds.
- For interaction changes, run `npm run check:browser` on fresh builds, and exercise every affected docs example through its visible result, including focus and submitted values.
- Check realistic content at narrow widths, all style packs, light and dark modes, supported variants, and RTL. If a defect appears only in a preview, check its container and docs styles.

## Change Management
- Ask before removing intentional functionality or public API.
- Preserve backward compatibility the repo depends on, especially package exports and default `basecoat.css` behavior.
- Keep docs, templates, and generated outputs in sync with source; remove stale comments and docs during refactors.
- Keep commits focused, with imperative messages.
- Record release-visible changes in `CHANGELOG.md` under `## [Unreleased]`; put backlog or incomplete work in `TODO.md`.
