# Contributing to Basecoat

- Support development by sponsoring the author: https://github.com/sponsors/hunvreus
- Submit pull requests (PRs) against the `main` branch.
- Branches:
  - `main` is the default branch. All work lands here, and https://main-basecoat.hunvreus.workers.dev previews it.
  - `release` is what https://basecoatui.com deploys. Only the release workflow moves it (see below).
  - New features are worked in `feature/name-of-the-feature` branches.
  - Issues are addressed in `issue/123-main-issue` branches.
  - When ready, open a PR against `main`.
- Keep changes focused: one feature or fix per PR.
- Use Node.js 24 for local builds to match CI.
- Test locally before submitting: `npm run check` (package) and `npm run check:site` (docs site). CI runs both on every PR.
- Follow existing code style.

## Cloudflare Workers deploys

Docs are built with ReallySimpleDocs and Astro 7 and deployed as Workers Static Assets from `site/dist`.

- Local preview: `npm run workers:dev`
- Production deploy: `npm run workers:deploy`
- Preview version upload: `npm run workers:preview`

Workers Builds settings:

- Build command: `npm run docs:build`
- Deploy command: `npx wrangler deploy`
- Non-production branch deploy command: `npx wrangler versions upload`
- Production branch: `release`
- Enable builds for non-production branches for branch preview URLs.

## Releasing

The site at basecoatui.com deploys from the `release` branch, not `main`. The workflow only deploys commits whose package version is already published on npm. Nobody commits to `release` directly.

### Release notes

Write the notes once in `CHANGELOG.md`. Move the unreleased entries under `## [VERSION] - YYYY-MM-DD` and leave an empty `## [Unreleased]` for the next release. Group bullets under headings such as `### Added`, `### Changed`, `### Fixed`, and `### Documentation`. Include only sections with changes. Describe what users will notice, use backticks for API names, and link relevant issues or PRs when they add context.

Preview the exact GitHub Release body with `node scripts/release-notes.js 1.4.1` (substitute the release version). It preserves the sections and Markdown and appends a comparison with the preceding changelog version. Discord uses the same release body, shortened when necessary.

### Cut a release

1. Update `package.json`, both lockfiles, and the dated changelog entry together. Push the release commit to `main` and wait for CI to pass.
2. Tag that commit with the package version, without a `v` prefix, and push the tag. For example, run `git tag -a 1.5.0 -m "Basecoat 1.5.0" <tested-commit>` followed by `git push origin refs/tags/1.5.0`.
3. GitHub Actions creates the GitHub Release from the tagged changelog and stages the package on npm. No local GitHub CLI login or browser submission is required for this path.
4. Approve the staged version in your npm account’s **Staged Packages** tab, or run `npm stage approve <stage-id>`. npm requires maintainer 2FA.

The jobs in `.github/workflows/release.yml` then handle publication and deployment. A manually published, non-prerelease GitHub Release can also start the existing staging flow.

- **publish** checks that the tag is on `main` and matches the version in `package.json`, runs `npm run check`, and stages the version on npm with `npm stage publish`, using trusted publishing. A staged version is not installable until a maintainer approves it. If the version is already staged or published, this step is skipped.
- **deploy-site** waits until the version is live on npm, then points `release` at the tag, and Cloudflare builds and deploys the site. It checks every 30 seconds for up to about 5h50m. If you approve later than that, the job fails with a message: after approving, use Re-run failed jobs on that run, which re-runs deploy-site and then announce. If staging fails or you reject the version, the site is not deployed.
- **announce** posts the release notes to Discord, only after deploy-site succeeded. By then the version is installable from npm and `release` has moved, so Cloudflare is building the new site (that takes a few minutes).

Do not run `npm publish` by hand. Versions reach npm only through this workflow and your approval. The workflow needs no npm token and adds a provenance statement linking each version to the commit it was built from. Prereleases are not staged, deployed or announced.

You can also run the Release workflow manually from the Actions tab, with a tag and a mode. A manual run never publishes to npm.

- `deploy` (default) deploys a docs-only fix, redeploys, or rolls back the site. Push a tag for the commit on `main` and select it in the workflow; the commit's package version must already be on npm. It moves `release` to that tag and doesn't post to Discord.
- `announce` posts the tag's GitHub release to Discord again, for example after a failed post. It doesn't deploy.
- `deploy and announce` does both, and announces only if the deploy succeeded.

Thanks for helping!
