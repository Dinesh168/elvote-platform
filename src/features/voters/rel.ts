/** Relation word in the app's language (spec bilingual-roll L3): S/o → पुत्र / ਪੁੱਤਰ. */
import type { TFunction } from 'i18next';
import type { Relation } from '@/api/types';

// spec ward-relation R2/R3: H/o = husband of, Rel = another relative.
const KEY: Record<Relation, string> = { 'S/o': 'so', 'W/o': 'wo', 'D/o': 'do', 'H/o': 'ho', Rel: 'rel' };
export const relText = (t: TFunction, r: Relation) => t(`rel.${KEY[r] ?? 'so'}`);
