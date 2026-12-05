/** TC-JC-8 (docs/test-cases/booth-issues-events-colours.md). */
import { teamCodeHtml } from './teamCodePdf';

it('builds a printable page with the code, team, QR and link', async () => {
  const html = await teamCodeHtml({ code: 'K7P2Q9XM', link: 'https://x.test/join?code=K7P2Q9XM', team: 'JVP · AC 66 Rampur', howTo: 'Scan & join', codeLabel: 'Team code' });
  expect(html).toContain('K7P2Q9XM');
  expect(html).toContain('JVP · AC 66 Rampur');
  expect(html).toContain('<svg');
  expect(html).toContain('Scan &amp; join');
});
