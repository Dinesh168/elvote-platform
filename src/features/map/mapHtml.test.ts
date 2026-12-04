/** TC-SF-4 (docs/test-cases/security-fixes.md): every outside script and stylesheet of the map is pinned. */
import { mapHtml } from './mapHtml';

it('TC-SF-4 each https script / stylesheet has an integrity hash and crossorigin', () => {
  const html = mapHtml({ bridge: 'parent', accent: '#000', fitLabel: '' });
  const tags = html.match(/<(script|link)\b[^>]*(src|href)="https:[^"]+"[^>]*>/g) ?? [];
  expect(tags).toHaveLength(4);
  for (const t of tags) {
    expect(t).toMatch(/integrity="sha384-[A-Za-z0-9+/=]{64}"/);
    expect(t).toContain('crossorigin="anonymous"');
  }
});

// TC-AB-10 (docs/test-cases/assembly-boundary.md): the page draws the assembly outline and Fit includes it.
it('TC-AB-10 handles the boundary message', () => {
  const html = mapHtml({ bridge: 'parent', accent: '#123456', fitLabel: '' });
  expect(html).toContain("m.type==='boundary'");
  expect(html).toContain('L.geoJSON(');
  expect(html).toContain('allBounds()');
});

// TC-WM-4 (spec whatsapp-mylocation M1): the admin's own position as a blue dot, map centred on it.
it('TC-WM-4 handles the my-location message', () => {
  const html = mapHtml({ bridge: 'parent', accent: '#123456', fitLabel: '' });
  expect(html).toContain("m.type==='me'");
  expect(html).toContain('class="me"');
});
