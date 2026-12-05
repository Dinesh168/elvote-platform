/** Booth issues API (spec issues B2). Used by volunteers, admins and the super-admin inside a team. */
import { http } from './http';

export const ISSUE_CATEGORIES = ['road', 'water', 'electricity', 'sanitation', 'health', 'welfare', 'other'] as const;
export const ISSUE_STATUSES = ['open', 'in_progress', 'resolved'] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export interface Issue {
  id: string; booth: number; category: IssueCategory; title: string; details: string | null; status: IssueStatus;
  lat: number | null; lng: number | null;
  createdBy: { id: string; name: string; role: 'volunteer' | 'admin' | 'super_admin' };
  mine: boolean; createdAt: string; updatedAt: string; resolvedAt: string | null;
  /** spec booth-issues-events-colours A3: who last changed it. */
  updatedBy?: { id: string; name: string; role: 'volunteer' | 'admin' | 'super_admin' } | null;
}
export interface IssueList { issues: Issue[]; counts: Record<IssueStatus, number>; next: string | null }
export interface NewIssue { id: string; booth: number; category: IssueCategory; title: string; details?: string; lat?: number; lng?: number; clientAt?: string }
export type IssuePatch = Partial<{ title: string; details: string | null; category: IssueCategory; status: IssueStatus }>;
export interface IssueFilter { booth?: number; status?: IssueStatus; category?: IssueCategory; before?: string; limit?: number }

const base = (mid: string) => `/v1/m/${mid}/issues`;

export const issuesApi = {
  list: (mid: string, f: IssueFilter = {}) => {
    const q = Object.entries(f).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
    return http.get<IssueList>(`${base(mid)}${q ? `?${q}` : ''}`);
  },
  create: (mid: string, b: NewIssue) => http.post<Issue>(base(mid), b),
  update: (mid: string, id: string, p: IssuePatch) => http.patch<Issue>(`${base(mid)}/${id}`, p),
  remove: (mid: string, id: string) => http.del<{ ok: boolean }>(`${base(mid)}/${id}`),
};

