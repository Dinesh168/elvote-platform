/** TC-GM-1..3 (docs/test-cases/google-map.md): Google Maps with a key, Leaflet without; the page code is valid. */
import { mapHtml } from './mapHtml';

const scripts = (html: string) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

describe('google-map', () => {
  it('TC-GM-1 with a key: loads Google Maps, falls back to Leaflet on failure; inline code parses', () => {
    const html = mapHtml({ bridge: 'rn', accent: '#123456', fitLabel: '', googleKey: 'AIzaTESTkey_1234567890abcdef' });
    expect(html).toContain('maps.googleapis.com/maps/api/js?key=AIzaTESTkey_1234567890abcdef');
    expect(html).toContain('window.gm_authFailure=fallback');
    expect(html).toContain("integrity:'sha384-"); // the fallback still loads only pinned Leaflet files
    expect(html).not.toMatch(/<script src="https:\/\/cdn/); // nothing static from the CDN in Google mode
    // eslint-disable-next-line no-new-func
    for (const js of scripts(html)) expect(() => new Function(js)).not.toThrow();
  });
  it('TC-GM-2 without a key (or a bad one): Leaflet only, as before; inline code parses', () => {
    for (const k of [undefined, '', 'bad key with spaces"<']) {
      const html = mapHtml({ bridge: 'parent', accent: '#123456', fitLabel: '', googleKey: k });
      expect(html).not.toContain('maps.googleapis.com');
      expect(html).toContain('impl=initLeaflet()');
      // eslint-disable-next-line no-new-func
      for (const js of scripts(html)) expect(() => new Function(js)).not.toThrow();
    }
  });
  it('TC-GM-3 both map frames pass the key from the build settings', () => {
    const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
    const path = jest.requireActual<typeof import('node:path')>('node:path');
    for (const f of ['MapView.tsx', 'MapView.native.tsx']) expect(fs.readFileSync(path.join(__dirname, f), 'utf8')).toContain('googleKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY');
  });
});
