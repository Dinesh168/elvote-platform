/** TC-TM-1..5, TC-TM-10 (docs/test-cases/task-marking.md): what a task shows and counts. */
import type { Task, Voter } from '@/api/types';
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import pa from '@/i18n/pa.json';
import { showTabs, taskBase, taskIdFor, taskLink, taskList, willLeave } from './taskView';

const v = (id: string, group?: string) => ({ id, booth: 1, sno: Number(id), name: `V${id}`, age: 30, gender: 'M', group, residence: 'here' } as unknown as Voter);
const visits = (visited: string[]): Task => ({ id: 't1', name: 'Door to door', booths: [1], criteria: {}, mode: 'visits', visited } as Task);
const ids = (xs: Voter[]) => xs.map((x) => x.id);

describe('task view (TM1, TM2)', () => {
  const voters = [v('1', 'our'), v('2', 'our'), v('3'), v('4')];
  const task = visits(['1', '2']); // 1 and 2 were marked Ours inside the task

  it('TC-TM-1 a voter just marked stays on To visit until the card closes', () => {
    expect(ids(taskList(voters, task, 'todo', false, null))).toEqual(['3', '4']);
    expect(ids(taskList(voters, task, 'todo', false, '2'))).toEqual(['2', '3', '4']);
    expect(ids(taskList(voters, task, 'done', false, null))).toEqual(['1', '2']);
  });

  it('TC-TM-2 older task with a group rule: a voter marked out of the rule stays while kept', () => {
    const old = { id: 'o', name: 'Target voters', booths: [1], criteria: { group: 'target' }, mode: 'contacts' } as Task;
    const vs = [v('1', 'our'), v('2', 'target')];
    expect(ids(taskList(vs, old, 'todo', false, '1'))).toEqual(['1', '2']);
    expect(ids(taskList(vs, old, 'todo', false, null))).toEqual(['2']);
  });

  it('TC-TM-3 a kept voter that no longer fits the task view will leave the list', () => {
    expect(willLeave(voters[1], task, 'todo', false)).toBe(true);
    expect(willLeave(voters[2], task, 'todo', false)).toBe(false);
    expect(willLeave(voters[1], task, 'done', false)).toBe(false);
  });

  it('TC-TM-4 counts at the top count the whole task, on either tab', () => {
    const base = taskBase(voters, task, null);
    expect(base.filter((x) => x.group === 'our')).toHaveLength(2);
    expect(base).toHaveLength(4);
    expect(taskBase(voters, null, null)).toHaveLength(4);
  });

  it('TC-TM-5 a group chip lists the whole task and hides the To visit / Done switch', () => {
    expect(ids(taskList(voters, task, 'todo', true, null))).toEqual(['1', '2', '3', '4']);
    expect(showTabs(task, false)).toBe(true);
    expect(showTabs(task, true)).toBe(false);
    expect(showTabs(null, false)).toBe(false);
  });
});

describe('strings (TM3, TM4, TM2)', () => {
  it('TC-TM-10 clear / edit / visited words in en, hi and pa', () => {
    for (const l of [en, hi, pa] as unknown as Record<string, Record<string, string>>[]) {
      expect(l.voters.cleared).toContain('{{name}}');
      expect(l.voters.editPhone).toBeTruthy();
      expect(l.tv.tag).toBeTruthy();
    }
  });
});

describe('a task opens on its own page (TM6, TM7)', () => {
  it('TC-TM-18 the task link opens the Home-stack page with Back to Tasks', () => {
    expect(taskLink('t1', 'v9', 'Tasks')).toEqual({ pathname: '/h-list', params: { task: 't1', open: 'v9', from: 'Tasks' } });
    expect(taskLink('t1', undefined, 'Tasks')).toEqual({ pathname: '/h-list', params: { task: 't1', from: 'Tasks' } });
  });
  it('TC-TM-19 only the pushed task page uses a task; the Voters tab never does', () => {
    expect(taskIdFor(false, 'X')).toBeNull();
    expect(taskIdFor(true, 'X')).toBe('X');
    expect(taskIdFor(true, undefined)).toBeNull();
  });
  it('TC-TM-20 the Tasks screen opens tasks with the task link', () => {
    const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
    const path = jest.requireActual<typeof import('node:path')>('node:path');
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/(home)/tasks.tsx'), 'utf8');
    expect(src).toContain('taskLink(');
    expect(src).not.toContain("pathname: '/voters'");
  });
});
