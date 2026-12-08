---
description: "Overview of Basecoat: shadcn/ui-style components in semantic HTML, Tailwind CSS, and vanilla JavaScript."
---

# Introduction

## Why Basecoat?

**Basecoat brings the magic of [shadcn/ui](https://ui.shadcn.com/) to any traditional web stack: no React required.**

Tailwind won. But building UIs with utility classes alone kinda sucks. Most Tailwind libraries like Flowbite, Preline, or even Tailwind UI ask you to copy walls of unreadable classes into your HTML. It works, but it's messy and hard to maintain.

shadcn/ui avoids that by wrapping everything in React components. It also gives you a killer design system, theme support, and a growing ecosystem.

But maybe you're not using React. Maybe your app is built with plain HTML. Or Flask. Or Rails. Or Laravel. Or Django. Or whatever.

**That's where Basecoat comes in.** It gives you modern, accessible components with the simplicity of plain HTML and Tailwind. Basecoat is:

- **Lightweight**: CSS and a small vanilla JavaScript runtime for interactive components.
- **Easy to use**: add classes like `btn` or `input` and you're done.
- **Framework-agnostic**: works with any backend or frontend stack.
- **Accessible**: components follow accessibility best practices.
- **Dark mode ready**: uses a `dark` class on the `html` element.
- **Extendable**: tweak styles with Tailwind or CSS variables.
- **Themable**: fully compatible with shadcn/ui themes.
- **Readable**: no class soup, just clean markup.
- **Free and open source**: MIT licensed.

## How it works

Add a single CSS file to your Tailwind setup. Use components by dropping in simple classes like `btn`, `field`, or `card`.

Some components, such as dropdowns and drawers, use vanilla JavaScript. Dialogs use the browser’s native `<dialog>` element. You can skip it if you don't need interactivity.

Optional Nunjucks and Jinja templates ship with the package for server-rendered apps.

[Check out the installation guide](/installation) to get started.

## How can I help?

Basecoat is 100% open source and free.

- [Star it on GitHub](https://github.com/hunvreus/basecoat)
- [Report bugs or request features](https://github.com/hunvreus/basecoat/issues)
- [Submit a pull request](https://github.com/hunvreus/basecoat/pulls)
- [Sponsor the project](https://github.com/sponsors/hunvreus)
