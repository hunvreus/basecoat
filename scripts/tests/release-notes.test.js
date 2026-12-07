import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseNotes } from '../release-notes.js';

const log = '## [Unreleased]\n\n## [1.2.0] - 2026-12-07\n\n### Fixed\n\n- Fixed **Tooltip**.\n\n### Documentation\n\n- Link to [Calendar](/calendar).\n\n## [1.1.0]\n\n### Added\n\n- Initial release.\n';
test('release notes preserve Markdown, headings, and the exact version range', () => {
  assert.equal(releaseNotes(log, '1.2.0'), '## Fixed\n\n- Fixed **Tooltip**.\n\n## Documentation\n\n- Link to [Calendar](/calendar).\n\n[Full changelog](https://github.com/hunvreus/basecoat/compare/1.1.0...1.2.0)');
  assert.equal(releaseNotes(log, '1.1.0'), '## Added\n\n- Initial release.');
});
test('release notes reject missing, empty, or unversioned entries', () => {
  for (const version of ['1.3.0', 'Unreleased', 'v1.2.0']) assert.throws(() => releaseNotes(log, version));
  assert.throws(() => releaseNotes('## [1.2.0]\n\n### Fixed\n', '1.2.0'));
});
