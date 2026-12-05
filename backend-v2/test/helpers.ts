import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

export let app: FastifyInstance;
export async function start() {
  app = await buildApp();
  return app;
}

export async function login(mobile: string) {
  const r = await app.inject({ method: 'POST', url: '/v1/auth/otp/verify', payload: { mobile, code: '123456' } });
  if (r.statusCode !== 200) throw new Error(`login ${mobile}: ${r.body}`);
  const { accessToken, refreshToken } = r.json();
  return { token: accessToken as string, refreshToken: refreshToken as string };
}

export function call(token: string) {
  const req = (method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: unknown) =>
    app.inject({ method, url, payload: payload as never, headers: { authorization: `Bearer ${token}` } });
  return {
    get: (url: string) => req('GET', url),
    post: (url: string, body?: unknown) => req('POST', url, body ?? {}),
    put: (url: string, body?: unknown) => req('PUT', url, body ?? {}),
    patch: (url: string, body?: unknown) => req('PATCH', url, body ?? {}),
    del: (url: string) => req('DELETE', url),
  };
}

export async function membership(token: string, pred: (m: { role: string; acNo: number; stateCode: string; partyName: string }) => boolean) {
  const me = (await call(token).get('/v1/me')).json();
  const m = me.memberships.find(pred);
  if (!m) throw new Error('membership not found');
  return m.id as string;
}

/** spec booth-issues-events-colours A4: the team code is fixed once made — read it, or make it the first time. */
export async function teamCode(c: ReturnType<typeof call>, mid: string): Promise<string> {
  const cur = (await c.get(`/v1/m/${mid}/join-code`)).json();
  if (cur.code) return cur.code as string;
  const r = await c.post(`/v1/m/${mid}/join-code`);
  if (r.statusCode !== 200) throw new Error(`join-code ${r.statusCode}: ${r.body}`);
  return r.json().code as string;
}
