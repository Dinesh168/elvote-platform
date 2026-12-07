/** TC-WR-5 (docs/test-cases/ward-relation.md): relation words in the app language. */
import { i18n, initI18n } from '@/i18n';
import type { Relation } from '@/api/types';
import { relText } from './rel';

beforeAll(async () => { await initI18n('en'); });

it('TC-WR-5 S/o, W/o, D/o unchanged; H/o and Rel new; unknown → S/o', () => {
  const words = (lng: string) => (['S/o', 'W/o', 'D/o', 'H/o', 'Rel', 'F' as Relation] as Relation[]).map((r) => relText(i18n.getFixedT(lng), r));
  expect(words('en')).toEqual(['S/o', 'W/o', 'D/o', 'H/o', 'Rel.', 'S/o']);
  expect(words('hi')).toEqual(['पुत्र', 'पत्नी', 'पुत्री', 'पति', 'संबंधी', 'पुत्र']);
  expect(words('pa')).toEqual(['ਪੁੱਤਰ', 'ਪਤਨੀ', 'ਧੀ', 'ਪਤੀ', 'ਰਿਸ਼ਤੇਦਾਰ', 'ਪੁੱਤਰ']);
});
