/** TC-TV-8..10 (docs/test-cases/task-visits.md): the phone tracks each task's visits on its own. */
import type { Task, Voter } from '@/api/types';
import { nextVoter, taskProgress } from '@/features/voters/nextVoter';
import { isVisited, useLocalVisits, withVisits } from './visits';

const v = (id: string, group?: string) => ({ id, booth: 1, sno: Number(id), name: `V${id}`, age: 30, gender: 'M', group, residence: 'here' } as unknown as Voter);
const task = (id: string, visited?: string[]): Task => ({ id, name: id, booths: [1], criteria: {}, mode: visited ? 'visits' : 'contacts', visited } as Task);

beforeEach(() => useLocalVisits.setState({ byTask: {} }));

describe('task visits on the phone', () => {
  it('TC-TV-8 a visits task: done = this task\'s visits, not "has a group"', () => {
    const voters = [v('1', 'our'), v('2'), v('3')];
    const t1 = task('t1', ['2']);
    expect(taskProgress(voters, 1, t1)).toEqual({ done: 1, of: 3 });
    expect(nextVoter(voters, 1, t1)?.id).toBe('1'); // met before the task → still to visit for it
    const old = task('old');
    expect(taskProgress(voters, 1, old)).toEqual({ done: 1, of: 3 }); // old rule: has a group
  });
  it('TC-TV-9 a visit made on the phone counts at once (offline), for that task only', () => {
    useLocalVisits.getState().add('t1', '3');
    const t1 = withVisits(task('t1', ['2']));
    const t2 = withVisits(task('t2', []));
    expect(isVisited(t1, '3')).toBe(true);
    expect(isVisited(t2, '3')).toBe(false);
    expect(taskProgress([v('1'), v('2'), v('3')], 1, t1)).toEqual({ done: 2, of: 3 });
  });
  it('TC-TV-10 the voter list offers Met ✓ and To visit / Done inside a visits task', () => {
    const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
    const path = jest.requireActual<typeof import('node:path')>('node:path');
    const list = fs.readFileSync(path.join(__dirname, '../easy/VoterListScreen.tsx'), 'utf8');
    expect(list).toContain('taskVisit=');
    expect(list).toContain("t('tv.toVisit')");
    expect(fs.readFileSync(path.join(__dirname, '../voters/VoterRow.tsx'), 'utf8')).toContain("t('tv.met'");
    expect(fs.readFileSync(path.join(__dirname, '../../app/admin/task.tsx'), 'utf8')).toContain("t('tpage.byVolunteer')");
  });
});
