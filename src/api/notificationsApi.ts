/** spec notifications: a person's own notices (N1/N2) and an admin's team message (N3). */
import { http } from './http';

export interface Notice { id: string; type: string; title: string; body: string; url: string; createdAt: string; read: boolean }
export const TEAM_TEMPLATES = ['booth_needs_you', 'days_left', 'call_me', 'meet_voters', 'team_meeting', 'send_work', 'thanks'] as const;
export type TeamTemplate = (typeof TEAM_TEMPLATES)[number];
export type AudienceKind = 'all' | 'zones' | 'blocks' | 'areas' | 'booths' | 'people';
export interface TeamMessage { audience: { kind: AudienceKind; ids: string[] }; template?: TeamTemplate; text?: string; preview?: boolean }

export const notificationsApi = {
  list: (before?: string) => http.get<{ unread: number; items: Notice[] }>(`/v1/notifications${before ? `?before=${encodeURIComponent(before)}` : ''}`),
  unread: () => http.get<{ unread: number }>('/v1/notifications/unread'),
  read: (ids?: string[]) => http.post<{ marked: number }>('/v1/notifications/read', ids ? { ids } : {}),
  teamMessage: (mid: string, b: TeamMessage) => http.post<{ count: number; sent: number; left?: number; skipped: number | string[]; phones?: number; appOnly?: number }>(`/v1/m/${mid}/team/message`, b),
};
