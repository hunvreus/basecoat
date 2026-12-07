// Print the tagged changelog entry as the GitHub Release body.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function releaseNotes(changelog, version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Expected a stable version such as 1.4.1');
  const entries = [...changelog.matchAll(/^## \[([^\]]+)\][^\n]*$/gm)];
  const index = entries.findIndex(entry => entry[1] === version);
  if (index < 0) throw new Error(`No changelog entry for ${version}`);
  const entry = entries[index];
  const previous = entries[index + 1];
  const body = changelog.slice(entry.index + entry[0].length, previous?.index).trim();
  if (!/^### .+/m.test(body) || !/^- .+/m.test(body)) throw new Error(`Missing release sections or bullets for ${version}`);
  const compare = previous ? `\n\n[Full changelog](https://github.com/hunvreus/basecoat/compare/${previous[1]}...${version})` : '';
  return body.replace(/^### /gm, '## ') + compare;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(releaseNotes(readFileSync('CHANGELOG.md', 'utf8'), process.argv[2]));
}
