import skill from '../../../skills/basecoat/SKILL.md?raw';

export function GET() {
  return new Response(skill, {
    headers: { 'content-type': 'text/markdown; charset=utf-8' },
  });
}
