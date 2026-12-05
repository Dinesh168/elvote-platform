/** TC-PC-6 (docs/test-cases/booth-issues-events-colours.md). */
import { isLight, partyColour, NO_PARTY_COLOUR, REAL_PARTY_COLOURS } from './partyColours';

it('known code → its colour, unknown → grey', () => {
  expect(partyColour({ AAP: '#0072B0' }, 'AAP')).toBe('#0072B0');
  expect(partyColour({ AAP: '#0072B0' }, 'IND')).toBe(NO_PARTY_COLOUR);
  expect(partyColour(undefined, 'AAP')).toBe(NO_PARTY_COLOUR);
});
it('flags light colours so they get an outline', () => {
  expect(isLight('#FF9933')).toBe(false);
  expect(isLight('#FFFF66')).toBe(true);
  expect(isLight('#0F204A')).toBe(false);
});
it('real party swatches are the Wikipedia colours', () => {
  expect(REAL_PARTY_COLOURS).toEqual(expect.arrayContaining([
    { code: 'BJP', colour: '#FF9933' }, { code: 'INC', colour: '#138808' }, { code: 'AAP', colour: '#0072B0' },
    { code: 'SAD', colour: '#8B1A1A' }, { code: 'SP', colour: '#FF2222' }, { code: 'BSP', colour: '#22409A' },
  ]));
});
