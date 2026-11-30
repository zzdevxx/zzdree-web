import type { APIRoute } from 'astro';

import {
  CATEGORY_COUNTS,
  PORTFOLIO_METRICS,
  PROJECTS,
  PUBLIC_PORTALS,
  RELEASES,
} from '../data/projects';

const categorySummary = (Object.keys(CATEGORY_COUNTS) as Array<keyof typeof CATEGORY_COUNTS>)
  .filter((key) => key !== 'all' && key !== 'archived')
  .map((key) => `${key}: ${CATEGORY_COUNTS[key]}`)
  .join(', ');

const portalLines = PUBLIC_PORTALS.map((portal) => (
  `- ${portal.title}: https://zzdree.my.id${portal.liveUrl ?? ''} (category: ${portal.category})`
));

const projectLines = PROJECTS.map((project) => (
  `- ${project.title} [${project.category}, ${project.status}]: ${project.summary}`
));

const document = [
  '# zzdree.my.id - Andreas Restuawanta Christwara',
  '',
  '> Public engineering portfolio and project hub in Semarang, Indonesia.',
  '> Generated from src/data/projects.ts. Do not maintain a separate project list by hand.',
  '',
  '## Routes',
  '',
  '- Root: https://zzdree.my.id/ (301 redirect)',
  '- Home: https://zzdree.my.id/home',
  '- About: https://zzdree.my.id/aboutme',
  '- Banklycs portal: https://zzdree.my.id/banklycs/',
  '- ZZLUXORA portal: https://zzdree.my.id/zzluxora/',
  '- Kinglight portal: https://zzdree.my.id/kinglight/',
  '- IN26 Master portal: https://zzdree.my.id/in26/',
  '',
  '## Public profile',
  '',
  '- Name: Andreas Restuawanta Christwara',
  '- Public code handle: @zzdevxx',
  '- Public social handle: @zzdree_',
  '- Location: Semarang, Indonesia',
  '- Focus: computer engineering, audio signal processing, stage lighting systems, embedded firmware, cloud edge web, and multimedia production',
  '- Public profile sources: GitHub, GitLab, Codeberg, and the public social links on the home page',
  '',
  '## Registry metrics',
  '',
  `- Public catalog: ${PORTFOLIO_METRICS.totalProjects} projects`,
  `- Portfolio categories: ${categorySummary}`,
  `- Public portals: ${PORTFOLIO_METRICS.publicPortals}`,
  `- Linked repositories: ${PORTFOLIO_METRICS.linkedRepositories}`,
  '',
  '## Published releases',
  '',
  `- Banklycs: ${RELEASES.banklycs.version} (${RELEASES.banklycs.installer})`,
  `- ZZLUXORA: ${RELEASES.zzluxora.version} (${RELEASES.zzluxora.installer})`,
  `- Kinglight: ${RELEASES.kinglight.version} (Windows x64 installer and portable archive)`,
  '',
  '## Portals',
  '',
  ...portalLines,
  '- IN26 Master portal: https://zzdree.my.id/in26/ (category: web)',
  '',
  '## Project catalog',
  '',
  ...projectLines,
  '',
  '## Stack',
  '',
  'Web: Astro 7, Next.js 16, React 19, Tailwind CSS v4, Cloudflare Workers',
  'Systems: Node.js 26, Python 3.15, .NET 10, SQLite FTS5, Cloudflare D1',
  'Stage: PySide6, NumPy, Art-Net, DMX512, QLC+ fixture definitions',
  '',
  '## Contact',
  '',
  'Email: hello@zzdree.my.id',
  'GitHub: https://github.com/zzdevxx',
  'GitLab: https://gitlab.com/zzdevxx',
  'Codeberg: https://codeberg.org/zzdevxx',
  '',
].join('\n');

export const GET: APIRoute = () => new Response(document, {
  headers: {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'public, max-age=300, must-revalidate',
  },
});
