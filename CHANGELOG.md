# Changelog

## [Unreleased]

## [1.5.3] - 2027-01-01

### Fixed

- Pressing Enter in the popup Combobox search field no longer submits the enclosing form when no option is highlighted.

## [1.5.2] - 2026-12-23

### Fixed

- Restored borderless month and year controls in Calendar and Date Picker while keeping the muted month chevron and keyboard focus indicators.

## [1.5.1] - 2026-12-23

### Fixed

- Calendar and Date Picker now share style-specific month and year controls, a muted dropdown chevron and consistent spacing above weekdays.
- Tooltips now scale from the edge facing their trigger, including in right-to-left layouts.
- Restored rounded corners in the docs previews for Calendar days and navigation buttons in Maia and Luma, and for Drawer panels in Rhea.

## [1.5.0] - 2026-12-22

### Added

- Added native navigation links to Tabs with `<nav class="tabs">` and `aria-current`.
- Added 21 free AI Elements guides with 32 copyable examples to the docs, including chat, prompt input, tool approval, citations and test results.

## [1.4.9] - 2026-12-20

### Fixed

- Searching in a popup Combobox now preserves the selected label and form value until you choose another option. Thanks to [@alexander-posztos](https://github.com/hunvreus/basecoat/issues/256).

## [1.4.8] - 2026-12-18

### Fixed

- Dropdown Menu separators now reach both edges of the menu inside a Sidebar. Thanks to [@rools](https://github.com/hunvreus/basecoat/issues/254).

## [1.4.7] - 2026-12-17

### Fixed

- Kept the selected item visible when opening a scrollable Menubar, Context Menu, or Dropdown Menu with the keyboard.
- Resizable now keeps its split and responds to dragging and arrow keys after a separator is replaced. Call `group.refresh()` to reread bounds changed in place.

### Documentation

- Fixed Menubar previews overflowing on narrow screens, including in RTL.

## [1.4.6] - 2026-12-14

### Performance

- Reduced component checks during DOM updates and simplified Input and Tabs selectors across all eight styles.
- Sped up setting and restoring multiple values in Select and Combobox.
- Reduced layout checks when moving between Carousel slides and tabbing through a mobile Sidebar.
- Reduced filtering work in Combobox and Command. Command now checks only the items needed to move the active selection.

### Documentation

- Restored the [Kitchen Sink](https://basecoatui.com/kitchen-sink/) with live examples for every component, all eight style packs, and light and dark modes.

## [1.4.5] - 2026-12-08

### Fixed

- Restored `data-*-initialized` and `data-basecoat-component` markers in `basecoat.refresh()` for live instances when a DOM morph removes them. Thanks to [@memleakd](https://github.com/hunvreus/basecoat/issues/252).

## [1.4.4] - 2026-12-08

### Fixed

- Reverted marking background page siblings `inert` while the mobile Sidebar overlay is open so modal `<dialog>` elements, live regions, and toasts outside the sidebar remain interactive and announced. Thanks to [@memleakd](https://github.com/hunvreus/basecoat/issues/251).

### Documentation

- Documented that `<aside class="sidebar">` does not mark sibling page elements `inert` on mobile, and recommended [Sheet](https://basecoatui.com/components/sheet) when native modal `<dialog>` screen-reader isolation is required.

## [1.4.3] - 2026-12-08

### Upgrade notes

- Update existing Navigation Menu HTML and any copied macros. Move each dropdown’s `<div data-popover>` inside the same `<li>` as its trigger. The previous shared panel no longer initializes. See the [Navigation Menu markup](https://basecoatui.com/components/navigation-menu/#html-structure).
- Field choice cards now use a `<label>` with a direct `.field` child. A label wrapping only a checkbox, radio, or switch no longer receives card styling.

### Changed

- Navigation Menu aligns each dropdown to its own trigger, preserves native Tab order, and animates between open panels. Thanks to [@sgruendel](https://github.com/hunvreus/basecoat/issues/247).
- Questionnaire examples now handle footer button alignment in their markup. Toast uses CSS for its entrance animation, and Dropdown Menu focuses its panel immediately on open.

### Fixed

- Preserved typed input when opening a closed Combobox with a selected value. Thanks to [@sgruendel](https://github.com/hunvreus/basecoat/issues/245).
- Components now reinitialize after body replacements and restored HTML snapshots. Closed Popover templates start inert, and Popover exposes `refresh()` to synchronize that state after DOM updates. Thanks to [@memleakd](https://github.com/hunvreus/basecoat/issues/248).
- Made background content inert while the mobile Sidebar is open and restored it before returning focus. Thanks to [@memleakd](https://github.com/hunvreus/basecoat/issues/249).
- Fixed Input Group sizing for buttons that contain both text and an icon. Use `data-size="icon-xs"` for compact icon-only buttons.
- Limited Item styles to their intended children so nested dialogs and popovers retain their own styling. Simplified selectors across component styles and all eight style packs. Inspired by [@memleakd](https://github.com/hunvreus/basecoat/pull/236).

## [1.4.2] - 2026-12-08

### Fixed

- Kept popup Combobox search inputs focused when opening by clearing transition-hidden invisibility immediately on open. Thanks to [@memleakd](https://github.com/hunvreus/basecoat/issues/241).
- Kept separate desktop and mobile Sidebar open states across viewport breakpoint changes and added mobile overlay focus management (scrolling the focused link into view on open, Tab wrapping, and focus restoration on close). Thanks to [@memleakd](https://github.com/hunvreus/basecoat/issues/238) and [@memleakd](https://github.com/hunvreus/basecoat/issues/239).
- Set `--radius: 0px` in the Lyra and Sera style packs (zeroing `--radius-xl` and `--radius-2xl` cleanly). Thanks to [@Jezda1337](https://github.com/hunvreus/basecoat/issues/244).
- Honored `prefers-reduced-motion: reduce` across Popover, Dropdown Menu, Hover Card, Menubar, Navigation Menu, Tooltip, Dialog, Command, and Skeleton without style-pack transition utilities overriding it.
- Fixed RTL keyboard arrow direction inside open Navigation Menu panels and RTL focus-visible slide offsets on `inline-start`/`inline-end` tooltips.
- Sized Date Picker popovers to their calendar width instead of stretching to wider triggers, and added vertical spacing between stacked multi-month calendars on narrow viewports.
- Dispatched `basecoat:initialized` from Calendar and Date Picker, and escaped hidden input values in the Jinja Combobox template.

### Documentation

- Added per-page descriptions, key usage rules in `llms.txt`, and `/.well-known/agent-skills/index.json` discovery for the Basecoat skill.
- Replaced the payments table’s row action menu with a copy button that briefly shows a check after copying the payment ID.
- Documented the JavaScript API and events on the Calendar and Date Picker pages.

## [1.4.1] - 2026-12-07

### Fixed

- Restored tooltip labels on hover and keyboard focus, including the site theme switch.

### Documentation

- Calendar and Date Picker now call out their required Flatpickr dependency and separate `date-picker.js` script before the first preview.

## [1.4.0] - 2026-12-07

### Added

- Added Calendar and Date Picker with a separate `date-picker.js` helper for Flatpickr, keyboard navigation and native form values.
- Added copyable Questionnaire and Message Scroller examples with their own form and scrolling behavior.
- Added Jinja and Nunjucks macros for Context Menu, Menubar, and Navigation Menu, including checkbox and radio menu items.
- Added Jinja and Nunjucks `alert_dialog()`, `sheet()`, and `drawer()` macros sharing the Dialog template.
- Added Resizable with pointer and keyboard resizing for two panels, including full-size and closed positions, five-point arrow key steps, and a CSS starting size for the first render.
- Added Menubar with keyboard navigation between top-level menus and aligned selection indicators, inset labels, and shortcuts in both text directions.
- Added Context Menu with pointer and keyboard invocation on buttons and focusable regions.
- Added CSS-only Hover Card and single-level Navigation Menu components.
- Added a copyable prompt and an installable Basecoat skill for building interfaces from the component docs.
- Added `basecoat.deferMutations()` to delay automatic initialization and cleanup until DOM updates settle. Thanks to [@sgruendel](https://github.com/hunvreus/basecoat/pull/223).

### Changed

- CSS tooltips provide a visual hint. If an icon-only control relied on `data-tooltip` for its accessible name, give it an `aria-label`.
- Sheet and Drawer templates now emit a `<div>` surface. Existing `<article>` surfaces remain supported.
- The observer now cleans up detached components before initializing additions in the same batch. Elements added and removed within one batch skip initialization.

### Fixed

- Fixed copied Calendar, Date Picker, and Chart examples so their Code tabs include executable setup.
- Closed Date Picker when tabbing out of the calendar, kept Message Scroller outline entries stationary when opening, and preserved inline text in Alert and Field descriptions.
- Fixed Calendar preset buttons after client-side navigation, styled Questionnaire validation errors, and treated an empty Combobox template value as no selection while preserving numeric zero.
- Rejected unavailable saved and typed dates in Date Picker, restored its placeholder on Back navigation, and kept form resets in sync when controls move between forms.
- Preserved Navigation Menu links with empty child lists in Nunjucks and optional Menubar alignment and unlabeled Menu, Command, and Select groups in strict Jinja environments.
- Preserved the caret and synchronized the trigger when editing dates. Limited Basecoat’s range checks to the displayed dates on redraw and kept read-only year captions unchanged on Enter.
- Aligned Calendar padding, Alert titles, Questionnaire focus styles and Mira Menubar width with their style packs.
- Fixed Select macro labels and submitted values for empty and preselected multiple selections and options with omitted labels or values.
- Kept Input OTP slots in sync when a reset comes from a newly associated form.
- Skipped menu buttons disabled by an ancestor fieldset and restored the Menubar tab stop when the fieldset is enabled.
- Kept keyboard focus on the trigger when a closing Popover contains a control that tries to refocus itself.
- Restored component preview widths when examples specify a custom maximum.
- Excluded hidden Command options from the empty-state count and prevented hidden options, disabled links, and hidden menu actions from activating. Selecting a menu radio item clears its previously checked sibling, including a disabled one. Command results now expose their active option to assistive technology.
- Reduced the cost of automatic template IDs and made them usable in sandboxed Jinja environments.
- Restored Select, Combobox and Slider state on form reset and kept Combobox option IDs unique after refreshing dynamic results.
- Fixed linked Item semantics, control labels, centered RTL popovers, and Sidebar, Tabs and Toast template behavior.
- Kept keyboard-selected menu items highlighted when a stationary pointer leaves a repositioned menu.
- Sized the Combobox clear icon to 16px in the standalone stylesheets.
- Fixed Jinja Combobox serialization for selected objects and arrays of objects.
- Kept bottom drawer fields and footer actions visible above the on-screen keyboard. Thanks to [@memleakd](https://github.com/hunvreus/basecoat/issues/233).
- Restored foreground color for nested definition-list terms in Typeset.
- Restored component preview markup and versioned CDN examples in the Markdown docs and `llms-full.txt`.
- Reduced Chrome style recalculation during DOM updates. Thanks to [@memleakd](https://github.com/hunvreus/basecoat/pull/236) for profiling the slowdown and supplying the benchmark.
- Fixed Combobox opening on focus and remaining open after focus left.
- Kept the first Dropdown Menu item unhighlighted when opened by pointer. Keyboard opening still highlights an item.
- Restored ellipsis for long text-only Select labels.
- Fixed Escape dismissing both a nested popup and its parent popover or modal dialog.
- Prevented the home page title from changing line count while its font loads.
- Restored spaces around the links in the home page footer.

## [1.3.0] - 2026-11-23

### Added

- Added Show More examples to the Code Block documentation.

### Changed

- Select and Dropdown Menu support typing to find an item and expose the highlighted item to assistive technology.
- Updated the documentation site to ReallySimpleDocs 1.4.3.
- The documentation site defaults to the Nova style pack.
- Inline links in Alert titles and descriptions now use the same solid underline and hover color as shadcn/ui.

### Fixed

- Select and Dropdown Menu active items use the upstream accent colors in all style packs.
- Tooltips appear on keyboard focus, and Badge icon spacing matches upstream.
- Input Groups beside outline buttons in Button Groups have the correct border in Luma and Rhea.

## [1.2.1] - 2026-11-21

### Fixed

- Clicking or tabbing out of a Popover dismisses it and preserves focus on the next control. Thanks to @memleakd for [reporting the issue](https://github.com/hunvreus/basecoat/issues/225) and @yuxino for [the outside-click fix](https://github.com/hunvreus/basecoat/pull/227).
- In Select, Space selects the highlighted option and Tab closes the list. Tabbing out of a single Select also commits the highlighted option.
- The optional CDN compatibility stylesheet preserves the theme’s default border color.
- Documentation pages follow live system color scheme changes while respecting a saved light or dark preference.

## [1.2.0] - 2026-11-21

### Breaking changes

- Removed `scrollbar-sm` from the standard stylesheet. Replace it with `scrollbar scrollbar-thin` in markup and Tailwind `@apply` rules.
- Compiling the source stylesheets requires Tailwind CSS 4.3 or later. The prebuilt CDN stylesheets include both scrollbar utilities.

### Added

- Code Block supports copy buttons, line numbers, wrapping and scroll-edge fades. Input OTP uses a single native input with visual slots, selection-based paste and form reset support.
- Carousel uses native scroll snapping with optional previous and next buttons. Sheet shares Drawer’s native dialog behavior.
- Added Attachment, Bubble, Marker, Message and Trace for files, conversations and activity, with examples across all eight style packs.
- Added recipes for Aspect Ratio, Collapsible, Direction, Toggle and Toggle Group. Toggle buttons use native checkboxes and radios.
- Added a Data Table example with Basecoat controls and optional browser-side sorting, filtering and pagination through simple-datatables.
- Added optional Typeset styles for semantic HTML and Markdown. Documented the Scrollbar, Scroll Fade and Shimmer utilities.

### Changed

- Toast supports swipe dismissal, promise updates and an expandable three-toast stack. Hovering or focusing the stack pauses dismissal. Existing category names, timeout defaults and action attributes remain supported.
- Accordion, Sidebar and Trace opt into animated disclosures with `transition-details`. Plain disclosures open immediately. Animated disclosures, Drawer and Sheet respect reduced motion.
- Upgraded the docs build to Astro 7 and ReallySimpleDocs 1.1.0. Chart examples now load Chart.js locally on the Chart page and reinitialize on history navigation.
- Alert links have dotted underlines with stronger contrast on hover and keyboard focus. Documentation previews use the public Tabs and Code Block components. Chart and Data Table show browser setup in numbered steps.

### Fixed

- Dialog, Command, Drawer and Sheet each include their modal scroll lock when imported individually. Reinitializing a closing Drawer or Sheet completes the close and preserves its return value.
- Restored timed dismissal for standalone toasts and fixed timer, focus and swipe cleanup when replacing a toaster.
- Removed stale selection attributes from tab panels in templates and documentation. Corrected arrow-key navigation in RTL Tabs, directional Button icon spacing and small Nova Button Group corners. Improved forced-colors focus indicators on Button, Toggle, Accordion, Slider and linked Items.
- Fixed click and keyboard navigation after replacing a tablist and calling `tabs.refresh()`.
- Fixed RTL Trace chevrons in the standalone CDN stylesheets.
- Reserved space for the desktop table of contents and classic scrollbars during docs page loads.

## [1.1.0] - 2026-10-23

### Upgrading

- Toast `title`, `description`, `action.label` and `cancel.label` are now escaped as text by default. If you pass HTML in any of them, add `html: true` to your `toaster.toast()` call.

### Added

- Added vertical separators: `<hr aria-orientation="vertical">` renders as a 1px line that fills its row.
- Added single-file `.bundle.css` builds (`dist/basecoat.bundle.css` and `dist/basecoat-{style}.bundle.css`) with every Basecoat import inlined, so the standalone Tailwind CLI can use Basecoat without npm. Based on the standalone CLI setup proposed by [@ytsruh](https://github.com/ytsruh) in [#150](https://github.com/hunvreus/basecoat/pull/150).
- Added an `html: true` option to `toaster.toast()` for callers that need to pass raw HTML in the title, description or action labels.

### Changed

- Toast `title`, `description`, `action.label` and `cancel.label` are now escaped as text by default, matching Sonner. Pass `html: true` to keep the previous raw-HTML behavior.
- Changed the default `--font-sans` to start with `"Geist"`, the family name used by Google Fonts, Bunny Fonts and Fontsource, with `"Geist Sans"` kept as a fallback. The customization docs now install `@fontsource/geist`.
- Updated the docs dependency to `reallysimpledocs@^1.0.14`, so `llms.txt` links to the Markdown version of each page.
- Documented how to use Tailwind utilities with Basecoat's theme colors alongside the CDN build and the Tailwind Play CDN.

### Fixed

- Prevented Escape from dismissing an enclosing dialog while closing an open Combobox popup.
- Fixed long Tooltip text clipping instead of showing an ellipsis across all style packs.
- Locked page scroll while a modal Dialog, Alert Dialog, Command Dialog or Drawer is open.
- Kept a parent Popover, Dropdown Menu, Select or Combobox open when a nested one opens inside it. Sibling components still close each other.
- Scoped Sidebar navigation styles to the sidebar's direct child `nav` (`.sidebar > nav`), so other `nav` elements inside a sidebar, such as a Tabs list, are no longer fixed and stacked.
- Stopped Dialogs and Command Dialogs from closing when a press starts inside the dialog and the drag ends on the backdrop. Updated the Nunjucks and Jinja templates and the docs examples. Based on [#104](https://github.com/hunvreus/basecoat/pull/104) by [@PhilipdeRijk](https://github.com/PhilipdeRijk).
- Fixed iOS auto-zoom when tapping the Combobox input, the Combobox chips input, the Command search input, native Selects, and Input Group inputs and textareas by using `text-base` below the `md` breakpoint, like regular inputs. The compact Lyra and Mira styles keep their smaller sizes.
- Fixed Slider thumb hover and focus rings, the RTL Sidebar submenu chevron, and some dark mode and tooltip arrow styles not applying in the unminified CDN files, because the rules were nested under pseudo-elements.
- Fixed CDN `.min.css` builds occasionally dropping rules (such as hidden Combobox, Command and Select options) by minifying with esbuild instead of Tailwind's minifier.
- Stopped the Toast docs example from pushing its fragment URL into the browser history with HTMX.
- Replaced the `.form` migration snippet in the 1.0.0 notes, which fails in Tailwind v4, with markup that works.

### Contributors

- Thanks to [@ytsruh](https://github.com/ytsruh), [@PhilipdeRijk](https://github.com/PhilipdeRijk), [@sgruendel](https://github.com/sgruendel), [@alexander-posztos](https://github.com/alexander-posztos) and [@Jezda1337](https://github.com/Jezda1337) for their contributions to this release.

## [1.0.2] - 2026-07-06

### Added

- Added `data-size="sm"` support to Alert Dialog for the compact upstream size.

### Changed

- Removed global font smoothing from Basecoat's package CSS so `antialiased` remains an application-level choice.

## [1.0.1] - 2026-06-28

### Added

- Added explicit `force: true` support to `window.basecoat.init()` and `window.basecoat.initAll()` for rehydrating restored DOM after framework or navigation cache restores.

### Fixed

- Reinitialized Basecoat components after HTMX history restores in the docs site.

## [1.0.0] - 2026-06-27

### Breaking Changes

- Removed the CLI workspace from the repo. Template files now ship with `basecoat-css` under `templates/nunjucks` and `templates/jinja`; copy them from `node_modules/basecoat-css/templates/*` instead of installing `basecoat-cli`.

### Added

- Added Nunjucks and Jinja template files to the `basecoat-css` package.
- Added a custom docs 404 page for Cloudflare static asset fallback.

### Changed

- Narrowed dark-mode generated selectors to `html.dark` to reduce broad style recalculation work.
- Switched the docs site to Astro's sitemap integration and updated `robots.txt` to point at the generated sitemap index.

### Fixed

- Updated Scroll Area examples to use Card surfaces so framed examples inherit style-pack radius and border treatment.

## [1.0.0-beta.7] - 2026-06-25

### Added

- Added a beta Drawer component with native `<dialog>` markup, side placement, animated close behavior, backdrop and Escape handling, style-pack visuals, JavaScript entrypoints, and docs.

### Changed

- Updated the docs dependency to `reallysimpledocs@^1.0.2`.
- Marked Chart and Drawer as beta components in the docs navigation.
- Promoted the Chart docs warning from alpha to beta.
- Updated installation CDN examples for `basecoat-css@1.0.0-beta.7`.

### Fixed

- Aligned Drawer examples more closely with upstream shadcn/ui while avoiding Chart API coupling in Drawer docs.

## [1.0.0-beta.6] - 2026-06-23

### Changed

- Updated docs dependency to the published `reallysimpledocs@1.0.0-beta.5` package.
- Refined component documentation examples across the docs site, including Select, Table, Tabs, Switch, and Theme Switcher.
- Clarified CDN and npm installation guidance for default and named style bundles.
- Updated Table examples to avoid inline overlay menus inside scrollable table containers and documented the overflow limitation.

### Fixed

- Fixed dark-mode unchecked Switch thumb colors across all style packs to match upstream shadcn/ui behavior.

## [1.0.0-beta.5] - 2026-06-22

### Added

- Added a dedicated Accordion component with native `<details>` markup, single-item JavaScript behavior, `data-multiple`, disabled item handling, style-pack spacing, and docs.
- Added a dedicated Breadcrumb component with semantic `nav`/`ol` markup, style-pack visuals, collapsed and dropdown examples, and docs.
- Added documented Card action support with `.card-action`.
- Added Combobox clear button, popup trigger, and input-group support, with docs aligned to upstream examples.

### Fixed

- Fixed Combobox single selection reopening immediately after selection and filtering the reopened list to the selected value.
- Improved Combobox multiple chips and remove buttons to match style-pack button sizing more closely.

## [1.0.0-beta.4] - 2026-06-20

### Changed

- Renamed the compact scrollbar utility from `scrollbar-thin` to `scrollbar-sm`; `scrollbar-thin` remains available through the compatibility stylesheet.

## [1.0.0-beta.3] - 2026-06-20

### Breaking Changes

- Changed Button, Badge, Card, Avatar, and Alert visual APIs to use a canonical root class plus data attributes instead of composed visual classes. For example, use `class="btn" data-variant="outline"`, `class="badge" data-variant="secondary"`, `class="card" data-size="sm"`, `class="avatar" data-size="lg"`, and `class="alert" data-variant="destructive"`. Legacy aliases are available only through the optional compatibility stylesheet.
- Changed icon-only Button sizing from `data-icon="only"` plus optional `data-size` to upstream-aligned `data-size="icon|icon-xs|icon-sm|icon-lg"`.

### Added

- Added an opt-in `basecoat-css/compat` stylesheet for pre-1.0 default Basecoat class aliases.
- Added an optional Chart.js helper with `window.basecoat.chart()`, chart CSS, generated tooltips, generated legends, and docs.
- Added shared Alert action layout support for direct child `<footer>` action regions.
- Added dedicated Avatar and Avatar Group component styles and docs.
- Added dedicated Progress component styles and docs with label, controlled, and RTL examples.

## [1.0.0-beta.2] - 2026-06-14

### Breaking Changes

- Removed the `.form` convenience selector for Basecoat 1.0. Use explicit component classes (`label`, `input`, `textarea`, `select`) or compose fields with `.field` / `.fieldset`.
- Changed Combobox markup and behavior to an input-first structure. The visible input now filters options, the hidden input stores the submitted value, single select stores the selected value, and multiple select stores a JSON array.
- Removed Combobox `data-multiple`; use `aria-multiselectable="true"` on the Combobox listbox, matching Select.
- Changed Command markup to the migrated Basecoat structure: `.command-dialog` wraps `.command`, the search input lives in the command header, and items use role-based menu markup with `role="menuitem"`.
- Removed Combobox-specific search-header behavior from Select. Use the dedicated Combobox component for editable/filterable selection.
- Removed built-in document command events for Toast, Sidebar, and Theme. Use element methods instead: `toaster.toast(config)`, `sidebar.open()`, `sidebar.close()`, `sidebar.toggle()`, and `window.basecoat.theme.*`.
- Reworked style loading for style packs. Non-default styles are standalone bundles and should not be loaded on top of the default/Vega bundle.

### Added

- Added standalone style packs: Vega, Nova, Maia, Lyra, Mira, Luma, Sera, and Rhea.
- Added dedicated Empty component styles and docs.
- Added dedicated Item component styles and docs.
- Added dedicated Input Group component styles and docs.
- Added dedicated Spinner docs and examples using `animate-spin` and `size-4` patterns.
- Added style-specific package entrypoints such as `basecoat-css/nova` and styleless base entrypoints for custom themes.
- Added `window.basecoat.refresh(element)` as a generic dispatcher for components that expose `refresh()`.
- Added `refresh()` methods to Command, Select, Combobox, Dropdown Menu, and Tabs for dynamic child lists.
- Added method APIs for Sidebar, Toast, and Theme.
- Added `data-format="object"` to Select and Combobox for opt-in hidden input serialization as `{ value, label }` objects.
- Added `selected` details to Select and Combobox change events and JavaScript properties.
- Added `data-filter="manual"` to Command and Combobox for app-owned remote or local-search result filtering.

### Changed

- Changed `window.basecoat.init(name)` and `window.basecoat.initAll()` to initialize uninitialized components only, instead of forcing global reinitialization.
- Added internal destroy hooks for JavaScript components so removed component roots clean up event listeners and runtime state.
- Reworked component CSS so shared component files own structure and behavior hooks while style-pack files own visual treatment.
- Updated Button, Button Group, Input, Textarea, Select, Combobox, Command, Dialog, Dropdown Menu, Popover, Field, Tabs, Table, Card, Alert, Badge, Kbd, Label, Skeleton, Radio, Switch, Empty, Item, and Input Group toward current shadcn/ui styles.
- Split Native Select documentation from custom Select documentation.
- Updated docs to use Basecoat-specific HTML usage instead of React/shadcn composition APIs.
- Updated docs site styling, navigation, fonts, and style switcher for the 1.0 style system.
- Migrated the docs build to ReallySimpleDocs/Astro while keeping Basecoat's Nunjucks source examples as a pre-render step.
- Changed docs build scripts so local Basecoat package assets are generated before ReallySimpleDocs resolves `basecoat-css`.

### Removed

- Removed the old Form component page. Form layout should now be composed with Field, Fieldset, Input, Textarea, Select, Native Select, Checkbox, Radio, and Switch.

### Fixed

- Fixed destructive Alert descriptions/content using muted text instead of destructive text across all style packs.

### Migration Notes

The `.form` wrapper can't be recreated with `@apply`: Tailwind v4 only applies utilities, not Basecoat's component classes. Wrap each label and control in a `.field` instead:

```html
<div class="field">
  <label for="email">Email</label>
  <input id="email" type="email">
</div>
```

Or add the component class to each element: `class="label"`, `class="input"`, `class="textarea"`, or `class="select"` on a native `<select>`.

To keep the previous document-event command APIs, add bridge listeners in your app:

```js
document.addEventListener('basecoat:toast', (event) => {
  document.getElementById('toaster')?.toast(event.detail?.config || {});
});

document.addEventListener('basecoat:sidebar', (event) => {
  const sidebar = document.getElementById(event.detail?.id || 'sidebar');
  const action = event.detail?.action || 'toggle';
  if (['open', 'close', 'toggle'].includes(action)) sidebar?.[action]();
});

document.addEventListener('basecoat:theme', (event) => {
  const mode = event.detail?.mode;
  mode ? window.basecoat.theme.set(mode) : window.basecoat.theme.toggle();
});
```
