/** TC-CF-1..6, TC-CF-11 (docs/test-cases/candidate-first.md): who is the big name in the header and the Settings / Me card. */
import { readFileSync } from 'fs';
import { join } from 'path';
import { identity, sameName } from './identity';

const look = (o: Record<string, unknown> = {}) => ({ appName: null, logoUrl: null, colour: null, candidateName: 'Brinder Singh Dhillon', candidatePhotoUrl: '/files/c.jpg', ballotNo: null, ...o });
const team = (o: Record<string, unknown> = {}) => ({ partyName: 'Indian National Congress', look: look(o) });

describe('identity', () => {
  it('TC-CF-1 admin who is the candidate: own name, candidate photo, party small', () => {
    const r = identity('admin', team(), ' brinder  singh DHILLON ');
    expect(r.title).toBe('brinder  singh DHILLON'.trim());
    expect(r.photo).toBe('/files/c.jpg');
    expect(r.party).toBe('Indian National Congress');
    expect(sameName('Brinder Singh Dhillon', 'brinder singh  dhillon')).toBe(true);
  });

  it('TC-CF-2 another admin: own name, initials (never the candidate photo)', () => {
    const r = identity('admin', team(), 'Suresh Kumar');
    expect(r.title).toBe('Suresh Kumar');
    expect(r.photo).toBeNull();
    expect(r.initials).toBe('SK');
  });

  it('TC-CF-3 volunteer: the team candidate, photo, party small', () => {
    const r = identity('volunteer', team(), 'Ramesh Kumar');
    expect(r.title).toBe('Brinder Singh Dhillon');
    expect(r.photo).toBe('/files/c.jpg');
    expect(r.party).toBe('Indian National Congress');
  });

  it('TC-CF-4 volunteer, no candidate, no app name: party once', () => {
    const r = identity('volunteer', team({ candidateName: null, candidatePhotoUrl: null }), 'Ramesh');
    expect(r.title).toBe('Indian National Congress');
    expect(r.party).toBeNull();
    expect(r.photo).toBeNull();
  });

  it('TC-CF-5 volunteer, no candidate, app name set: app name big, party small', () => {
    const r = identity('volunteer', team({ candidateName: null, appName: 'INC Kharar' }), 'Ramesh');
    expect(r.title).toBe('INC Kharar');
    expect(r.party).toBe('Indian National Congress');
  });

  it('TC-CF-6 admin with no name yet: party as title, never empty, not repeated', () => {
    const r = identity('admin', team(), '  ');
    expect(r.title).toBe('Indian National Congress');
    expect(r.party).toBeNull();
  });

  it('TC-PP-9 admin with an own photo: own photo wins over the candidate photo', () => {
    expect(identity('admin', team(), 'Brinder Singh Dhillon', '/files/me.jpg').photo).toBe('/files/me.jpg');
    expect(identity('admin', team(), 'Suresh Kumar', '/files/me.jpg').photo).toBe('/files/me.jpg');
  });

  it('TC-PP-10 volunteer with an own photo: header still shows the candidate', () => {
    const r = identity('volunteer', team(), 'Ramesh', '/files/me.jpg');
    expect(r.title).toBe('Brinder Singh Dhillon');
    expect(r.photo).toBe('/files/c.jpg');
  });

  it('TC-CF-11 volunteer Home has no candidate card', () => {
    const src = readFileSync(join(__dirname, '../../app/(tabs)/(home)/home.tsx'), 'utf8');
    expect(src).not.toMatch(/CandidateBanner/);
  });
});
