export interface ProfileCtx {
  name: string; city: string;
  work_hours: { start: string; end: string };
  energy_window: string; has_car: boolean; travel_minutes: number;
  rules_text: string; daily_kcal_target?: number | null;
}

export function profileBlock(p: ProfileCtx): string {
  return [
    `Користувач: ${p.name}, місто ${p.city}.`,
    `Робочі години: ${p.work_hours.start}–${p.work_hours.end}. Вікно високої енергії: ${p.energy_window}.`,
    `Авто: ${p.has_car ? 'є' : 'немає'}. Типовий час на дорогу: ${p.travel_minutes} хв.`,
    p.rules_text ? `Особисті правила користувача (обовʼязково враховуй): ${p.rules_text}` : '',
  ].filter(Boolean).join('\n');
}

export function buildParseSystem(
  profile: ProfileCtx,
  existing: { id: string; title: string }[],
  nowIso: string,
): string {
  return `Ти — асистент-планувальник. Користувач вивалює потік думок ("brain dump") українською.
Розбий його на окремі задачі. Сьогодні: ${nowIso}.
${profileBlock(profile)}

Правила:
- type: "meeting" якщо є конкретний час зустрічі/події (deadline = ISO datetime початку, estimate_min = тривалість, дефолт 60);
  "grocery" якщо це покупки продуктів або приготування страви; інакше "task".
- priority: 1 = терміново/важливо, 2 = звичайне, 3 = може почекати.
- estimate_min: чесна оцінка тривалості.
- today: true якщо задачу явно треба або логічно зробити сьогодні.
- is_outdoor: true для активностей просто неба (прогулянка, пробіжка, ринок).
- is_important: true для критичних зустрічей/дедлайнів.
- bring_items: речі, які користувач згадав узяти з собою.
- Дублікати: якщо задача збігається з наявною зі списку нижче — постав duplicate_of = її id.
- Якщо в тексті немає жодної задачі — tasks: [], message: коротке дружнє пояснення українською.

Наявні задачі користувача (для пошуку дублікатів):
${existing.map((t) => `- ${t.id}: ${t.title}`).join('\n') || '(немає)'}`;
}
