/**
 * Team calendar (spec booth-issues-events-colours A5/A6/V3). Month grid (Monday first, India days), the chosen day's
 * events, the next events, a detail sheet (call / WhatsApp the contact) and — admins only — schedule, edit, cancel.
 * Volunteers get only the events of their own area (the server filters) and no edit buttons.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { adminApi } from '@/api/adminApi';
import { eventsApi, EVENT_KINDS, REMIND_OPTIONS, type EventKind, type EventPlaceIn, type PlaceLevel, type TeamEvent } from '@/api/eventsApi';
import { AppText, Button, Field, Group, Icon, IconSquare, LargeTitle, Row, Screen, SegmentedControl, Select, Sheet } from '@/design/components';
import { ConfirmDialog } from '@/design/components/ConfirmDialog';
import { themed } from '@/design/theme';
import { colors, radius, spacing } from '@/design/tokens';
import { QueryState } from '@/features/common/QueryState';
import { useBoothText, useRegionalData } from '@/features/data';
import { useAllBoothStats } from '@/features/easy/admin/scope';
import { TeamBar } from '@/features/shell/TeamBar';
import { waLink } from '@/features/slip/slip';
import { useActiveMembership } from '@/stores/session';
import { DateField } from './DateField';
import { addDays, byDay, dayKey, hhmm, istDateTime, KIND_COLOR, KIND_ICON, MAX_AHEAD_DAYS, meetingLevels, monthGrid, reminderAt, reminderPast, TIMES, timeLabel, validEvent } from './logic';

type Who = 'admin' | 'volunteer';
const locale = (lang: string) => (lang === 'hi' ? 'hi-IN' : lang === 'pa' ? 'pa-IN' : 'en-IN');
const dayText = (day: string, lang: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(`${day}T00:00:00.000Z`).toLocaleDateString(locale(lang), { timeZone: 'UTC', ...o });

/** "Booth 12 · School" / "Zone North" / "Village Rampur" / "Whole assembly". */
export function usePlaceText() {
  const { t } = useTranslation();
  const { boothLabel } = useBoothText();
  return (p: TeamEvent['place']) =>
    p.level === 'booth' && p.booth ? t('events.atBooth', { b: boothLabel(p.booth) })
      : p.level === 'zone' ? t('events.atZone', { z: p.zoneName ?? '—' })
        : p.level === 'block' ? t('events.atBlock', { v: p.block ?? '' })
          // spec trend-meetings-places P1: old village meetings read as an area
          : p.level === 'area' || p.level === 'village' ? t('events.atArea', { v: p.area ?? p.village ?? '' })
            : t('events.place.assembly');
}

export function CalendarView({ who }: { who: Who }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const m = useActiveMembership();
  const mid = m?.id ?? '';
  const admin = who === 'admin';
  const [now] = useState(() => Date.now()); // fixed for this visit (render must stay pure)
  const today = dayKey(new Date(now));
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [day, setDay] = useState(today);
  const [open, setOpen] = useState<TeamEvent | null>(null);
  const [form, setForm] = useState<{ edit?: TeamEvent; day: string } | null>(null);
  const placeText = usePlaceText();

  const grid = useMemo(() => monthGrid(ym.y, ym.m), [ym]);
  const from = grid[0].key;
  const to = grid[41].key;
  const q = useQuery({ queryKey: ['events', mid, from, to], queryFn: () => eventsApi.list(mid, from, to), enabled: !!mid });
  const up = useQuery({ queryKey: ['events', mid, today, addDays(today, 30)], queryFn: () => eventsApi.list(mid, today, addDays(today, 30)), enabled: !!mid });
  const days = useMemo(() => byDay(q.data?.events ?? []), [q.data]);
  const list = days.get(day) ?? [];
  const next = (up.data?.events ?? []).filter((e) => Date.parse(e.endsAt) > now && dayKey(e.startsAt) !== day).slice(0, 10);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['events', mid] });
    void qc.invalidateQueries({ queryKey: ['meetingSummary', mid] }); // spec trend-meetings-places A1
    void qc.invalidateQueries({ queryKey: ['meetingList', mid] });
  };
  const move = (n: number) => setYm((x) => { const d = new Date(Date.UTC(x.y, x.m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const monthName = new Date(Date.UTC(ym.y, ym.m, 1)).toLocaleDateString(locale(i18n.language), { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const weekdays = grid.slice(0, 7).map((g) => dayText(g.key, i18n.language, { weekday: 'narrow' }));

  const eventRow = (e: TeamEvent, i: number, n: number, withDay = false) => (
    <Row key={e.id} title={e.title} leading={<IconSquare name={KIND_ICON[e.kind]} bg={KIND_COLOR[e.kind]} />} chevron last={i === n - 1}
      subtitle={[withDay ? dayText(dayKey(e.startsAt), i18n.language) : null, `${timeLabel(hhmm(e.startsAt))}–${timeLabel(hhmm(e.endsAt))}`, t(`events.kind.${e.kind}`), placeText(e.place)].filter(Boolean).join(' · ')}
      onPress={() => setOpen(e)} />
  );

  const scheduleBtn = <Button kind="filled" compact label={`+ ${t('events.schedule')}`} onPress={() => setForm({ day: day < today ? today : day })} />;
  return (
    // On phones the team bar replaces the top bar, so the Schedule button goes into the team bar too (fix 2026-12-03).
    <Screen width="medium" header={admin ? <TeamBar trailing={scheduleBtn} /> : undefined} back={admin ? undefined : t('tabs.home')}
      trailing={admin ? scheduleBtn : undefined}>
      <LargeTitle title={t('events.title')} subtitle={admin ? t('events.subAdmin') : t('events.subVol')} />
      <View style={s.month}>
        <View style={s.monthHead}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('events.prevMonth')} onPress={() => move(-1)} style={s.arrow}><Icon name="chevron-back" size={24} color={colors.accent} /></Pressable>
          <AppText variant="title2" weight="bold" style={s.flex} align="center">{monthName}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={t('events.nextMonth')} onPress={() => move(1)} style={s.arrow}><Icon name="chevron-forward" size={24} color={colors.accent} /></Pressable>
        </View>
        <View style={s.week}>{weekdays.map((w, i) => <AppText key={i} variant="caption" weight="semibold" color={colors.textSecondary} style={s.cellText}>{w}</AppText>)}</View>
        <View style={s.grid}>
          {grid.map((g) => {
            const evs = days.get(g.key) ?? [];
            const sel = g.key === day;
            return (
              <Pressable key={g.key} accessibilityRole="button" accessibilityState={{ selected: sel }}
                accessibilityLabel={`${dayText(g.key, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}, ${t('events.nEvents', { count: evs.length })}`}
                onPress={() => { setDay(g.key); if (!g.inMonth) setYm({ y: Number(g.key.slice(0, 4)), m: Number(g.key.slice(5, 7)) - 1 }); }}
                style={[s.cell, sel && s.cellSel, g.key === today && !sel && s.cellToday]}>
                <AppText variant="body" weight={sel || g.key === today ? 'bold' : undefined} color={sel ? colors.textOnAccent : g.inMonth ? colors.text : colors.textTertiary}>{String(g.day)}</AppText>
                <View style={s.dots}>{evs.slice(0, 3).map((e) => <View key={e.id} style={[s.dot, { backgroundColor: sel ? colors.textOnAccent : KIND_COLOR[e.kind] }]} />)}</View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {!q.data ? (
        <QueryState loading={q.isLoading} error={q.isError} err={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Group header={dayText(day, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}>
          {list.length ? list.map((e, i) => eventRow(e, i, list.length)) : <View style={s.empty}><AppText variant="callout" color={colors.textSecondary}>{t('events.noneDay')}</AppText></View>}
        </Group>
      )}
      {next.length ? <Group header={t('events.upcoming')}>{next.map((e, i) => eventRow(e, i, next.length, true))}</Group> : null}

      {open && !form ? <EventSheet e={open} admin={admin} mid={mid} placeText={placeText} onEdit={() => setForm({ edit: open, day: dayKey(open.startsAt) })}
        onDone={(changed) => { setOpen(null); if (changed) refresh(); }} /> : null}
      {form && admin ? <EventForm mid={mid} edit={form.edit} day={form.day} onDone={(changed, d) => { setForm(null); setOpen(null); if (d) setDay(d); if (changed) refresh(); }} /> : null}
    </Screen>
  );
}

/** spec delete-button D1: Delete is red (danger); Cancel meeting is a light button, so the two never look alike. */
export const MEETING_BUTTON = { cancel: 'tinted', delete: 'danger' } as const;

function EventSheet({ e, admin, mid, placeText, onEdit, onDone }: { e: TeamEvent; admin: boolean; mid: string; placeText: (p: TeamEvent['place']) => string; onEdit: () => void; onDone: (changed: boolean) => void }) {
  const { t, i18n } = useTranslation();
  const [ask, setAsk] = useState<'cancel' | 'delete' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const wa = waLink(e.contactPhone, '');
  const act = () => {
    const del = ask === 'delete';
    setAsk(null);
    void (del ? eventsApi.remove(mid, e.id) : eventsApi.cancel(mid, e.id)).then(() => onDone(true), (x: Error) => setErr(x.message));
  };
  return (
    <Sheet visible title={e.title} onClose={() => onDone(false)}>
      <View style={s.form}>
        <View style={s.headRow}>
          <IconSquare name={KIND_ICON[e.kind]} bg={KIND_COLOR[e.kind]} />
          <AppText variant="headline" style={s.flex}>{t(`events.kind.${e.kind}`)}</AppText>
        </View>
        <Line icon="calendar" text={`${dayText(dayKey(e.startsAt), i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })} · ${timeLabel(hhmm(e.startsAt))}–${timeLabel(hhmm(e.endsAt))}`} />
        <Line icon="location" text={placeText(e.place)} />
        <Line icon="person" text={`${e.contactName} · ${e.contactPhone}`} />
        <Line icon="notifications" text={e.remindMin ? t(`events.remind.${e.remindMin}`) : t('events.remind.0')} />
        {e.notes ? <AppText variant="body">{e.notes}</AppText> : null}
        <View style={s.acts}>
          <Button kind="success" label={t('events.call', { name: e.contactName })} onPress={() => void Linking.openURL(`tel:${e.contactPhone}`)} style={s.flex} />
          {wa ? <Button kind="tinted" label={t('events.whatsapp')} onPress={() => void Linking.openURL(wa)} style={s.flex} /> : null}
        </View>
        {err ? <AppText variant="callout" color={colors.danger} accessibilityRole="alert">{err}</AppText> : null}
        {admin ? (
          <View style={s.acts}>
            <Button kind="tinted" label={t('events.edit')} onPress={onEdit} style={s.flex} />
            <Button kind={MEETING_BUTTON.cancel} label={t('events.cancel')} icon={<Icon name="close-circle-outline" size={20} color={colors.accent} />}
              onPress={() => setAsk('cancel')} style={s.flex} />
          </View>
        ) : null}
        {/* spec phones-meetings-search A3 + delete-button: Delete is the red one, on its own row */}
        {admin ? <Button kind={MEETING_BUTTON.delete} block label={t('events.delete')} icon={<Icon name="trash" size={20} color={colors.textOnAccent} />}
          onPress={() => setAsk('delete')} /> : null}
      </View>
      <ConfirmDialog visible={ask !== null} title={t(ask === 'delete' ? 'events.deleteTitle' : 'events.cancelTitle')}
        message={t(ask === 'delete' ? 'events.deleteText' : 'events.cancelText')} onDismiss={() => setAsk(null)}
        actions={[{ label: t('common.cancel'), style: 'cancel', onPress: () => setAsk(null) },
          { label: t(ask === 'delete' ? 'events.delete' : 'events.cancel'), style: ask === 'delete' ? 'destructive' : 'default', onPress: act }]} />
    </Sheet>
  );
}

function Line({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={s.headRow}>
      <Icon name={icon} size={20} color={colors.textSecondary} />
      <AppText variant="body" style={s.flex}>{text}</AppText>
    </View>
  );
}

/** Distinct names (English key) with the regional name as the label when asked. */
function uniqNames(pairs: (readonly [string | null | undefined, string | null | undefined])[], regional: boolean) {
  const m = new Map<string, string>();
  for (const [en, loc] of pairs) if (en && !m.has(en)) m.set(en, (regional && loc) || en);
  return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label }));
}

function EventForm({ mid, edit, day: day0, onDone }: { mid: string; edit?: TeamEvent; day: string; onDone: (changed: boolean, day?: string) => void }) {
  const { t, i18n } = useTranslation();
  const { boothLabel } = useBoothText();
  const today = dayKey(new Date());
  const [kind, setKind] = useState<EventKind>(edit?.kind ?? 'outreach');
  const [title, setTitle] = useState(edit?.title ?? '');
  const [day, setDay] = useState(day0);
  const [start, setStart] = useState(edit ? hhmm(edit.startsAt) : '10:00');
  const [end, setEnd] = useState(edit ? hhmm(edit.endsAt) : '11:00');
  const [picked, setLevel] = useState<PlaceLevel>(edit?.place.level ?? 'area');
  const [zoneId, setZoneId] = useState<string | null>(edit?.place.zoneId ?? null);
  const [booth, setBooth] = useState<string | null>(edit?.place.booth ? String(edit.place.booth) : null);
  const [village] = useState<string | null>(edit?.place.village ?? null);
  const [block, setBlock] = useState<string | null>(edit?.place.block ?? null);
  const [area, setArea] = useState<string | null>(edit?.place.area ?? null);
  const [contactName, setContactName] = useState(edit?.contactName ?? '');
  const [contactPhone, setContactPhone] = useState(edit?.contactPhone ?? '');
  const [remind, setRemind] = useState<number>(edit?.remindMin ?? 60);
  const [notes, setNotes] = useState(edit?.notes ?? '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const zonesQ = useQuery({ queryKey: ['zones', mid], queryFn: () => adminApi.zones(mid), enabled: !!mid });
  const raw = useQuery({ queryKey: ['rawBooths', mid], queryFn: api.getBooths, enabled: !!mid, staleTime: 10 * 60_000 }).data ?? [];
  // spec trend-meetings-places A3: blocks and areas as the server stores them (area = booths.area or the village).
  const stats = useAllBoothStats().data?.booths ?? [];
  const regional = useRegionalData();
  const blocks = uniqNames(stats.map((b) => [b.block, b.blockLocal]), regional);
  const areas = uniqNames(stats.map((b) => [b.area, b.areaLocal]), regional);
  const zones = zonesQ.data?.zones ?? [];
  // spec dash-menu-text M1: Area (2+ areas) or Booth; an edited meeting keeps its own place. A new meeting starts on Area when offered.
  const levels = meetingLevels({ areas: areas.length, editLevel: edit?.place.level });
  const level: PlaceLevel = levels.includes(picked) ? picked : levels[0];
  const placeOk = level === 'assembly' || (level === 'zone' && !!zoneId) || (level === 'booth' && !!booth) || (level === 'village' && !!village)
    || (level === 'block' && !!block) || (level === 'area' && !!area);
  const errs = tried ? validEvent({ title, day, start, end, contactName, contactPhone, placeOk }) : {};
  // spec schedule-date-remind S1: calendar from today (or the saved day, when editing an older one) to 62 days ahead
  const minDay = day0 < today ? day0 : today;
  const maxDay = addDays(today, MAX_AHEAD_DAYS - 1);
  // S2: when the reminder goes off; a time already passed is not sent
  const remindIso = reminderAt(day, start, remind);
  const remindGone = reminderPast(day, start, remind);

  const save = async () => {
    setTried(true);
    if (Object.keys(validEvent({ title, day, start, end, contactName, contactPhone, placeOk })).length) return;
    const place: EventPlaceIn = level === 'zone' ? { level, zoneId: zoneId! } : level === 'booth' ? { level, booth: Number(booth) } : level === 'village' ? { level, village: village! }
      : level === 'block' ? { level, block: block! } : level === 'area' ? { level, area: area! } : { level: 'assembly' };
    const body = {
      kind, title: title.trim(), startsAt: istDateTime(day, start), endsAt: istDateTime(day, end), place,
      contactName: contactName.trim(), contactPhone: contactPhone.replace(/\D/g, '').slice(-10), remindMin: remindGone ? 0 : remind,
    };
    setBusy(true);
    setErr(null);
    try {
      if (edit) await eventsApi.update(mid, edit.id, { ...body, notes: notes.trim() || null });
      else await eventsApi.create(mid, { ...body, ...(notes.trim() ? { notes: notes.trim() } : {}) });
      onDone(true, day);
    } catch (e) {
      setErr((e as { status?: number }).status === 0 ? t('events.needNet') : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible title={edit ? t('events.edit') : t('events.new')} onClose={() => onDone(false)}>
      <View style={s.form}>
        {/* spec trend-meetings-places A3: Where → Which one → Type → Title → Date → Start / End → Point of contact → Save */}
        <Select<PlaceLevel> label={t('events.where')} value={level} onChange={(v) => setLevel(v ?? levels[0])}
          options={levels.map((l) => ({ value: l, label: t(`events.place.${l}`) }))} />
        {level === 'zone' ? <Select<string> label={t('events.pick.zone')} searchable value={zoneId} onChange={setZoneId} options={zones.map((z) => ({ value: z.id, label: z.name }))} /> : null}
        {level === 'block' ? <Select<string> label={t('events.pick.block')} searchable value={block} onChange={setBlock} options={blocks} /> : null}
        {level === 'area' ? <Select<string> label={t('events.pick.area')} searchable value={area} onChange={setArea} options={areas} /> : null}
        {level === 'booth' ? <Select<string> label={t('events.pick.booth')} searchable value={booth} onChange={setBooth} options={raw.map((b) => ({ value: String(b.no), label: boothLabel(b.no, b.name ?? '') }))} /> : null}
        {level === 'village' ? <AppText variant="callout">{t('events.atArea', { v: village ?? '' })}</AppText> : null}
        {errs.place ? <AppText variant="callout" color={colors.danger}>{t('events.err.place')}</AppText> : null}
        <Select<EventKind> label={t('events.type')} value={kind} onChange={(v) => setKind(v ?? 'outreach')} options={EVENT_KINDS.map((k) => ({ value: k, label: t(`events.kind.${k}`) }))} />
        <Field label={t('events.titleLabel')} hint={t('events.titleHint')} value={title} onChangeText={setTitle} maxLength={120} error={errs.title ? t('events.err.title') : null} />
        <DateField label={t('events.date')} value={day} onChange={setDay} min={minDay} max={maxDay} today={today} />
        <View style={s.acts}>
          <View style={s.flex}><Select<string> label={t('events.start')} value={start} onChange={(v) => { setStart(v); if (end <= v) setEnd(TIMES[Math.min(TIMES.indexOf(v) + 4, TIMES.length - 1)]); }} options={TIMES.map((x) => ({ value: x, label: timeLabel(x) }))} /></View>
          <View style={s.flex}><Select<string> label={t('events.end')} value={end} onChange={setEnd} options={TIMES.map((x) => ({ value: x, label: timeLabel(x) }))} /></View>
        </View>
        {errs.end ? <AppText variant="callout" color={colors.danger}>{t('events.err.end')}</AppText> : null}
        <AppText variant="headline">{t('events.contact')}</AppText>
        <Field label={t('events.contactName')} value={contactName} onChangeText={setContactName} maxLength={80} error={errs.contactName ? t('events.err.contactName') : null} />
        <Field label={t('events.contactPhone')} value={contactPhone} onChangeText={(x) => setContactPhone(x.replace(/[^\d+ ]/g, '').slice(0, 14))} keyboardType="phone-pad" prefix="+91"
          error={errs.contactPhone ? t('events.err.phone') : null} />
        <Select<string> label={t('events.remindLabel')} value={String(remind)} onChange={(v) => setRemind(Number(v))}
          options={REMIND_OPTIONS.map((r) => ({ value: String(r), label: t(`events.remind.${r}`) }))} />
        {remindIso ? (
          <AppText variant="footnote" color={remindGone ? colors.danger : colors.textSecondary} accessibilityRole={remindGone ? 'alert' : undefined}>
            {remindGone ? t('events.remindGone') : t('events.remindAt', { time: timeLabel(hhmm(remindIso)), day: dayText(dayKey(remindIso), i18n.language) })}
          </AppText>
        ) : null}
        <Field label={t('events.notes')} value={notes} onChangeText={setNotes} maxLength={1000} multiline numberOfLines={3} />
        {err ? <AppText variant="callout" color={colors.danger} accessibilityRole="alert">{err}</AppText> : null}
        <Button kind="filled" block label={t('events.save')} disabled={busy} onPress={() => void save()} />
      </View>
    </Sheet>
  );
}

const s = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  month: { marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface },
  monthHead: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', marginTop: spacing.sm },
  cellText: { width: `${100 / 7}%`, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, gap: 2 },
  cellSel: { backgroundColor: colors.accent },
  cellToday: { borderWidth: 2, borderColor: colors.accent },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  empty: { padding: spacing.lg },
  form: { padding: spacing.lg, gap: spacing.md },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  acts: { flexDirection: 'row', gap: spacing.sm },
}));
