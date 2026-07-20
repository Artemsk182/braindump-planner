import { adminClient } from './supabase.js';
import { sendTelegram } from './telegram.js';
import { getForecast, rainHours } from './weather.js';
import { findOverlaps, toMin } from './planner.js';
import type { PlanSlot } from './schemas.js';

export function dedupKey(userId: string, date: string, kind: string, ref: string): string {
  return `${userId}:${date}:${kind}:${ref}`;
}

export function dueLeaveSlots(slots: PlanSlot[], nowMin: number): PlanSlot[] {
  return slots.filter((s) =>
    (s.kind === 'travel' || s.kind === 'buffer') &&
    nowMin >= toMin(s.start) - 5 && nowMin < toMin(s.start) + 10);
}

export function dueBringTasks(
  tasks: { id: string; title: string; bring_items: string[] }[],
  slots: PlanSlot[], nowMin: number,
): { id: string; title: string; bring_items: string[] }[] {
  return tasks.filter((t) => {
    if (!t.bring_items.length) return false;
    const s = slots.find((x) => x.task_id === t.id);
    if (!s) return false;
    const diff = toMin(s.start) - nowMin;
    return diff > 0 && diff <= 60;
  });
}

async function notifyOnce(
  db: ReturnType<typeof adminClient>, userId: string, chatId: number,
  kind: 'leave' | 'conflict' | 'weather' | 'bring', key: string, text: string,
): Promise<void> {
  const { error } = await db.from('notifications')
    .insert({ user_id: userId, kind, dedup_key: key, payload: { text } });
  if (error && error.code !== '23505') {
    console.error('notifyOnce insert error', error);
    return;
  }
  if (!error) await sendTelegram(chatId, text);
}

export async function runCron(): Promise<{ users: number }> {
  const db = adminClient();
  const date = new Date().toISOString().slice(0, 10);
  const { data: users } = await db.from('profiles').select('*').not('telegram_chat_id', 'is', null);
  for (const u of users ?? []) {
    const { data: plans } = await db.from('plans').select('*').eq('user_id', u.user_id)
      .eq('date', date).order('version', { ascending: false }).limit(1);
    const plan = plans?.[0];
    if (!plan) continue;
    const { data: tasks } = await db.from('tasks').select('*').eq('user_id', u.user_id).eq('scheduled_date', date);
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const slots = plan.slots as PlanSlot[];
    const byId = new Map((tasks ?? []).map((t) => [t.id, t]));

    for (const s of dueLeaveSlots(slots, nowMin)) {
      const next = slots.find((x) => toMin(x.start) >= toMin(s.end) && x.task_id);
      const target = next ? byId.get(next.task_id!)?.title ?? 'подію' : 'подію';
      await notifyOnce(db, u.user_id, u.telegram_chat_id, 'leave',
        dedupKey(u.user_id, date, 'leave', s.start),
        `🚗 ${s.start} — час ${s.kind === 'travel' ? 'виїжджати' : 'готуватись'}: далі «${target}».`);
    }

    for (const [a, b] of findOverlaps(slots)) {
      await notifyOnce(db, u.user_id, u.telegram_chat_id, 'conflict',
        dedupKey(u.user_id, date, 'conflict', `${slots[a].start}-${slots[b].start}`),
        `⚠️ Конфлікт у плані: слоти ${slots[a].start} і ${slots[b].start} перетинаються. Відкрий додаток і переплануй.`);
    }

    for (const t of dueBringTasks(tasks ?? [], slots, nowMin)) {
      await notifyOnce(db, u.user_id, u.telegram_chat_id, 'bring',
        dedupKey(u.user_id, date, 'bring', t.id),
        `🎒 Перед «${t.title}» не забудь: ${t.bring_items.join(', ')}.`);
    }

    const outdoor = (tasks ?? []).filter((t) => t.is_outdoor && t.status !== 'done');
    if (outdoor.length) {
      const fc = await getForecast(u.city);
      if (fc) {
        const rain = new Set(rainHours(fc));
        for (const t of outdoor) {
          const s = slots.find((x) => x.task_id === t.id);
          if (!s) continue;
          const hrs = [];
          for (let h = Math.floor(toMin(s.start) / 60); h <= Math.floor(toMin(s.end) / 60); h++) hrs.push(h);
          if (hrs.some((h) => rain.has(h))) {
            await notifyOnce(db, u.user_id, u.telegram_chat_id, 'weather',
              dedupKey(u.user_id, date, 'weather', t.id),
              `🌧 На час «${t.title}» (${s.start}) обіцяють дощ. Переплануй у додатку, якщо критично.`);
          }
        }
      }
    }
  }
  return { users: users?.length ?? 0 };
}
