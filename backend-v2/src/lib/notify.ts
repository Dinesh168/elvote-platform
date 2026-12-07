/**
 * Request and decision notifications (spec accounts-access AC11): phone push + web push, in each person's
 * language. Best-effort and asynchronous to the request; the app always shows the same state itself.
 */
import { core } from '../db/pools.js';
import { sendPush, type PushMessage } from './push.js';

export type NoticeType = 'volunteer_request' | 'admin_request' | 'approved' | 'rejected' | 'removed' | 'remind_booth' | 'remind_days' | 'remind_call' | 'event_reminder' | 'team_message' | 'task_new' | 'booths_changed';
type Lang = 'en' | 'hi' | 'pa';
type P = Record<string, string>;

const WHEN: Record<Lang, Record<string, string>> = {
  en: { '15': 'In 15 minutes', '60': 'In 1 hour', '1440': 'Tomorrow' },
  hi: { '15': '15 मिनट में', '60': '1 घंटे में', '1440': 'कल' },
  pa: { '15': '15 ਮਿੰਟ ਵਿੱਚ', '60': '1 ਘੰਟੇ ਵਿੱਚ', '1440': 'ਕੱਲ੍ਹ' },
};
const when = (l: Lang, m: string) => WHEN[l][m] ?? WHEN[l]['60'];
const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  hi: ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'],
  pa: ['ਜਨ', 'ਫ਼ਰ', 'ਮਾਰਚ', 'ਅਪ੍ਰੈ', 'ਮਈ', 'ਜੂਨ', 'ਜੁਲਾ', 'ਅਗ', 'ਸਤੰ', 'ਅਕਤੂ', 'ਨਵੰ', 'ਦਸੰ'],
};
/** "12 Dec" from YYYY-MM-DD (the drive's end day). */
const shortDate = (d: string, l: Lang) => `${Number(d.slice(8, 10))} ${MONTHS[l][Number(d.slice(5, 7)) - 1] ?? ''}`.trim();

/** spec notifications N3: ready-made team messages, delivered in each volunteer's language. */
// spec message-volunteers M4: the three quiet-volunteer alerts are on the same page ({who} = admin's name and mobile).
export const TEAM_TEMPLATES = ['booth_needs_you', 'days_left', 'call_me', 'meet_voters', 'team_meeting', 'send_work', 'thanks'] as const;
export type TeamTemplate = (typeof TEAM_TEMPLATES)[number];
const TEAM_TEXT: Record<TeamTemplate, Record<Lang, string>> = {
  booth_needs_you: {
    en: 'Your booth needs you today 🙏 Please start meeting voters.',
    hi: 'आज आपके बूथ को आपकी ज़रूरत है 🙏 कृपया मतदाताओं से मिलना शुरू करें।',
    pa: 'ਅੱਜ ਤੁਹਾਡੇ ਬੂਥ ਨੂੰ ਤੁਹਾਡੀ ਲੋੜ ਹੈ 🙏 ਕਿਰਪਾ ਕਰਕੇ ਵੋਟਰਾਂ ਨੂੰ ਮਿਲਣਾ ਸ਼ੁਰੂ ਕਰੋ।',
  },
  days_left: {
    en: 'Few days left. Let us meet everyone, every vote counts.',
    hi: 'कुछ ही दिन बाकी हैं। सबसे मिलें, हर वोट ज़रूरी है।',
    pa: 'ਕੁਝ ਦਿਨ ਬਾਕੀ ਹਨ। ਸਭ ਨੂੰ ਮਿਲੋ, ਹਰ ਵੋਟ ਜ਼ਰੂਰੀ ਹੈ।',
  },
  call_me: {
    en: 'Call me if you need help: {who}',
    hi: 'मदद चाहिए तो मुझे कॉल करें: {who}',
    pa: 'ਮਦਦ ਚਾਹੀਦੀ ਹੋਵੇ ਤਾਂ ਮੈਨੂੰ ਕਾਲ ਕਰੋ: {who}',
  },
  meet_voters: {
    en: 'Please meet the voters in your booth today 🙏',
    hi: 'कृपया आज अपने बूथ के मतदाताओं से मिलें 🙏',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਅੱਜ ਆਪਣੇ ਬੂਥ ਦੇ ਵੋਟਰਾਂ ਨੂੰ ਮਿਲੋ 🙏',
  },
  team_meeting: {
    en: 'Team meeting today. Please come on time.',
    hi: 'आज टीम मीटिंग है। कृपया समय पर आएँ।',
    pa: 'ਅੱਜ ਟੀਮ ਮੀਟਿੰਗ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਸਮੇਂ ਸਿਰ ਆਓ।',
  },
  send_work: {
    en: 'Please open the app with internet on, so your saved work is sent.',
    hi: 'कृपया इंटरनेट चालू करके ऐप खोलें, ताकि आपका सहेजा काम भेजा जा सके।',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਇੰਟਰਨੈੱਟ ਚਾਲੂ ਕਰਕੇ ਐਪ ਖੋਲ੍ਹੋ, ਤਾਂ ਜੋ ਤੁਹਾਡਾ ਸੰਭਾਲਿਆ ਕੰਮ ਭੇਜਿਆ ਜਾਵੇ।',
  },
  thanks: {
    en: 'Thank you for your hard work! 💪',
    hi: 'आपकी मेहनत के लिए धन्यवाद! 💪',
    pa: 'ਤੁਹਾਡੀ ਮਿਹਨਤ ਲਈ ਧੰਨਵਾਦ! 💪',
  },
};
/** Own text (params.text) is sent exactly as written; a template (params.template) is shown in each person's language. */
const teamBody = (l: Lang, p: P) => (p.template
  ? (TEAM_TEXT[p.template as TeamTemplate]?.[l] ?? p.template).replace('{who}', [p.name, p.mobile ? `+91 ${p.mobile}` : ''].filter(Boolean).join(' '))
  : p.text);

const T: Record<NoticeType, Record<Lang, { title: string; body: (p: P) => string }>> = {
  volunteer_request: {
    en: { title: 'New volunteer request', body: (p) => `${p.name} · booths ${p.booths}` },
    hi: { title: 'नया स्वयंसेवक अनुरोध', body: (p) => `${p.name} · बूथ ${p.booths}` },
    pa: { title: 'ਨਵੀਂ ਵਲੰਟੀਅਰ ਬੇਨਤੀ', body: (p) => `${p.name} · ਬੂਥ ${p.booths}` },
  },
  admin_request: {
    en: { title: 'New admin request', body: (p) => `${p.name} · ${p.party} · ${p.area}` },
    hi: { title: 'नया एडमिन अनुरोध', body: (p) => `${p.name} · ${p.party} · ${p.area}` },
    pa: { title: 'ਨਵੀਂ ਐਡਮਿਨ ਬੇਨਤੀ', body: (p) => `${p.name} · ${p.party} · ${p.area}` },
  },
  approved: {
    en: { title: "You're approved ✅", body: (p) => `${p.party} · ${p.area}. Tap to open.` },
    hi: { title: 'आपको मंज़ूरी मिल गई ✅', body: (p) => `${p.party} · ${p.area}. खोलने के लिए दबाएँ।` },
    pa: { title: 'ਤੁਹਾਨੂੰ ਮਨਜ਼ੂਰੀ ਮਿਲ ਗਈ ✅', body: (p) => `${p.party} · ${p.area}. ਖੋਲ੍ਹਣ ਲਈ ਦਬਾਓ।` },
  },
  rejected: {
    en: { title: 'Request not approved', body: (p) => p.reason },
    hi: { title: 'अनुरोध मंज़ूर नहीं हुआ', body: (p) => p.reason },
    pa: { title: 'ਬੇਨਤੀ ਮਨਜ਼ੂਰ ਨਹੀਂ ਹੋਈ', body: (p) => p.reason },
  },
  remind_booth: {
    en: { title: 'Your booth needs you today 🙏', body: (p) => `${p.party} · ${p.area}. Tap to start meeting voters.` },
    hi: { title: 'आज आपके बूथ को आपकी ज़रूरत है 🙏', body: (p) => `${p.party} · ${p.area}. मतदाताओं से मिलना शुरू करें।` },
    pa: { title: 'ਅੱਜ ਤੁਹਾਡੇ ਬੂਥ ਨੂੰ ਤੁਹਾਡੀ ਲੋੜ ਹੈ 🙏', body: (p) => `${p.party} · ${p.area}. ਵੋਟਰਾਂ ਨੂੰ ਮਿਲਣਾ ਸ਼ੁਰੂ ਕਰੋ।` },
  },
  remind_days: {
    en: { title: 'Few days left — let us meet everyone', body: (p) => `${p.party} · ${p.area}. Every voter counts.` },
    hi: { title: 'कुछ ही दिन बाकी — सबसे मिलें', body: (p) => `${p.party} · ${p.area}. हर वोट ज़रूरी है।` },
    pa: { title: 'ਕੁਝ ਦਿਨ ਬਾਕੀ — ਸਭ ਨੂੰ ਮਿਲੋ', body: (p) => `${p.party} · ${p.area}. ਹਰ ਵੋਟ ਜ਼ਰੂਰੀ ਹੈ।` },
  },
  remind_call: {
    en: { title: 'Call me if you need help', body: (p) => `${p.name} · ${p.party} · ${p.area}` },
    hi: { title: 'मदद चाहिए तो मुझे कॉल करें', body: (p) => `${p.name} · ${p.party} · ${p.area}` },
    pa: { title: 'ਮਦਦ ਚਾਹੀਦੀ ਹੋਵੇ ਤਾਂ ਮੈਨੂੰ ਕਾਲ ਕਰੋ', body: (p) => `${p.name} · ${p.party} · ${p.area}` },
  },
  // spec booth-issues-events-colours O1
  event_reminder: {
    en: { title: '📅 Team event', body: (p) => `${when('en', p.remind)}: ${p.title} · ${p.time} · Contact ${p.contact}` },
    hi: { title: '📅 टीम कार्यक्रम', body: (p) => `${when('hi', p.remind)}: ${p.title} · ${p.time} · संपर्क ${p.contact}` },
    pa: { title: '📅 ਟੀਮ ਪ੍ਰੋਗਰਾਮ', body: (p) => `${when('pa', p.remind)}: ${p.title} · ${p.time} · ਸੰਪਰਕ ${p.contact}` },
  },
  team_message: {
    en: { title: '📣 Message from your team', body: (p) => teamBody('en', p) },
    hi: { title: '📣 आपकी टीम का संदेश', body: (p) => teamBody('hi', p) },
    pa: { title: '📣 ਤੁਹਾਡੀ ਟੀਮ ਦਾ ਸੁਨੇਹਾ', body: (p) => teamBody('pa', p) },
  },
  // spec web-house-task-ist T1 (end = YYYY-MM-DD)
  task_new: {
    en: { title: '🚩 New task', body: (p) => `${p.name} · until ${shortDate(p.end, 'en')}` },
    hi: { title: '🚩 नया काम', body: (p) => `${p.name} · ${shortDate(p.end, 'hi')} तक` },
    pa: { title: '🚩 ਨਵਾਂ ਕੰਮ', body: (p) => `${p.name} · ${shortDate(p.end, 'pa')} ਤੱਕ` },
  },
  // spec admin-booths AB2: added / removed = "97, 98" or '' (the phone reloads its booths when this arrives)
  booths_changed: {
    en: { title: 'Your booths changed', body: (p) => [p.added ? `Added: ${p.added}` : '', p.removed ? `Removed: ${p.removed}` : ''].filter(Boolean).join(' · ') },
    hi: { title: 'आपके बूथ बदल गए', body: (p) => [p.added ? `जोड़े गए: ${p.added}` : '', p.removed ? `हटाए गए: ${p.removed}` : ''].filter(Boolean).join(' · ') },
    pa: { title: 'ਤੁਹਾਡੇ ਬੂਥ ਬਦਲ ਗਏ', body: (p) => [p.added ? `ਜੋੜੇ ਗਏ: ${p.added}` : '', p.removed ? `ਹਟਾਏ ਗਏ: ${p.removed}` : ''].filter(Boolean).join(' · ') },
  },
  removed: {
    en: { title: 'Access removed', body: (p) => `Your access to ${p.party} · ${p.area} was removed.` },
    hi: { title: 'पहुँच हटा दी गई', body: (p) => `${p.party} · ${p.area} की आपकी पहुँच हटा दी गई।` },
    pa: { title: 'ਪਹੁੰਚ ਹਟਾ ਦਿੱਤੀ ਗਈ', body: (p) => `${p.party} · ${p.area} ਤੱਕ ਤੁਹਾਡੀ ਪਹੁੰਚ ਹਟਾ ਦਿੱਤੀ ਗਈ।` },
  },
};

/** Where tapping the notification opens the app. */
const URL: Record<NoticeType, string> = {
  volunteer_request: '/admin/team',
  admin_request: '/platform/requests',
  approved: '/',
  rejected: '/waiting',
  removed: '/',
  booths_changed: '/',
  remind_booth: '/',
  remind_days: '/',
  remind_call: '/',
  event_reminder: '/calendar',
  team_message: '/notifications',
  task_new: '/tasks',
};

let log: (e: Error) => void = () => undefined;
export function setNotifyLog(l: (e: Error) => void) {
  log = l;
}

/**
 * Sends one notice to these users (all their phones and browsers) and keeps a copy for each of them (spec notifications N1)
 * so it can be read again in the app. `partyAcId`: the team it is about, when there is one.
 */
export async function notify(userIds: string[], type: NoticeType, params: P, partyAcId?: string | null) {
  if (!userIds.length) return;
  try {
    await send(userIds, type, params, partyAcId ?? null);
  } catch (e) {
    log(e as Error); // never fail the request because a notification could not be prepared
  }
}

const langOf = (l: string) => (['en', 'hi', 'pa'].includes(l) ? l : 'en') as Lang;

async function send(userIds: string[], type: NoticeType, params: P, partyAcId: string | null) {
  const people = await core.query<{ id: string; lang: string }>(
    `SELECT id, lang FROM users WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL AND status = 'active'`, [userIds]);
  if (people.rows.length) {
    const texts = people.rows.map((u) => {
      const t = T[type][langOf(u.lang)];
      return { title: t.title, body: t.body(params) };
    });
    await core.query(
      `INSERT INTO notifications (user_id, party_constituency_id, type, title, body, url)
       SELECT u, $1, $2, t, b, $3 FROM unnest($4::uuid[], $5::text[], $6::text[]) AS x(u, t, b)`,
      [partyAcId, type, URL[type], people.rows.map((u) => u.id), texts.map((x) => x.title), texts.map((x) => x.body)]);
  }
  const r = await core.query<{ token: string; platform: string; lang: string }>(
    `SELECT t.token, t.platform, u.lang FROM push_tokens t JOIN users u ON u.id = t.user_id
      WHERE t.user_id = ANY($1::uuid[]) AND u.deleted_at IS NULL AND u.status = 'active'`, [userIds]);
  const msgs: PushMessage[] = r.rows.map((x) => {
    const t = T[type][langOf(x.lang)];
    return { to: x.token, title: t.title, body: t.body(params), data: { type, url: URL[type], platform: x.platform } };
  });
  await sendPush(msgs, log);
}

/** spec notifications N1: kept 90 days. Returns how many were deleted. */
export async function purgeOldNotifications(): Promise<number> {
  const r = await core.query(`DELETE FROM notifications WHERE created_at < now() - interval '90 days'`);
  await core.query(`DELETE FROM team_messages WHERE created_at < now() - interval '90 days'`);
  return r.rowCount ?? 0;
}

/** Approved admins of one customer (assembly). */
export async function adminsOf(partyAcId: string): Promise<string[]> {
  const r = await core.query<{ user_id: string }>(
    `SELECT user_id FROM memberships WHERE party_constituency_id = $1 AND role = 'admin' AND status = 'approved'`, [partyAcId]);
  return r.rows.map((x) => x.user_id);
}

export async function superAdmins(): Promise<string[]> {
  const r = await core.query<{ user_id: string }>('SELECT user_id FROM platform_admins WHERE revoked_at IS NULL');
  return r.rows.map((x) => x.user_id);
}

/** Area text for a customer: "Rampur (PB 66)". */
export async function areaOf(partyAcId: string): Promise<{ party: string; area: string }> {
  const r = await core.query<{ party: string; ac_name: string; state_code: string; ac_no: number }>(
    `SELECT p.name AS party, pc.ac_name, trim(pc.state_code) AS state_code, pc.ac_no
       FROM party_constituencies pc JOIN parties p ON p.id = pc.party_id WHERE pc.id = $1`, [partyAcId]);
  const x = r.rows[0];
  return x ? { party: x.party, area: `${x.ac_name} (${x.state_code} ${x.ac_no})` } : { party: '', area: '' };
}

/** spec admin-booths AB2: tell a volunteer their booths changed (nothing when nothing changed). */
export async function tellBooths(userId: string, ch: { added: number[]; removed: number[] }, partyAcId: string | null) {
  if (!ch.added.length && !ch.removed.length) return;
  await notify([userId], 'booths_changed', { added: ch.added.join(', '), removed: ch.removed.join(', ') }, partyAcId);
}
