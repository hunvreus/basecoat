import { createHash } from 'node:crypto';
import skill from '../../../skills/basecoat/SKILL.md?raw';

function parseFrontmatter(source: string) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const values: Record<string, string> = {};
  if (!match) return values;
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z][\w-]*)\s*:\s*(.*)$/);
    if (!field) continue;
    values[field[1]] = field[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

export function GET({ site }: { site?: URL }) {
  const origin = site?.toString().replace(/\/$/, '') || 'https://basecoatui.com';
  const { name = 'basecoat', description = '' } = parseFrontmatter(skill);
  const digest = `sha256:${createHash('sha256').update(Buffer.from(skill, 'utf8')).digest('hex')}`;

  const payload = {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name,
        type: 'skill-md',
        description,
        url: `${origin}/.well-known/agent-skills/${name}/SKILL.md`,
        digest,
      },
    ],
  };

  return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
