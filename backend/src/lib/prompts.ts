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

export function buildPlanSystem(p: ProfileCtx, dateStr: string, weatherLine: string): string {
  return `Ти — планувальник дня. Склади реалістичний таймлайн на ${dateStr} українською.
${profileBlock(p)}
${weatherLine}

Правила планування (строго):
- Зустрічі (type=meeting) фіксовані: слот рівно в їхній час (deadline = початок).
- Перед зустрічами з is_important=true — слот kind=buffer 20 хв безпосередньо перед.
- Якщо до зустрічі треба їхати — слот kind=travel на ${p.travel_minutes} хв перед (перед буфером).
- Важкі/пріоритетні задачи — у вікно енергії (${p.energy_window}).
- Робочі задачи тільки в межах робочих годин; особисті — поза ними або в перерви.
- Слоти НЕ перетинаються. Між задачами 5–10 хв паузи не обовʼязкові, але не планувати впритул 4+ год підряд.
- ГОЛОВНЕ — чесність: якщо сумарний час задач перевищує доступний час дня, поклади найменш пріоритетні в overflow з reason українською ("у дні лишилось N год, ця задача P3").
- Обід ~30-60 хв як kind=meal, якщо день робочий.
- task_id у слотах = id задачі з наданого списку; для buffer/travel/meal — null.
- explanation: 1-3 речення — чому план саме такий (що зранку і чому, де ризики).`;
}

export function buildReplanSystem(p: ProfileCtx, dateStr: string, weather: string): string {
  return `Ти — планувальник дня. Користувач має план на ${dateStr}, але обставини змінились.
Перебудуй план з урахуванням нового обмеження користувача. Виконані задачі (done) не чіпай — залиш їхні слоти як були.
${profileBlock(p)}
${weather}
Правила ті самі: зустрічі фіксовані, буфери перед важливими, без перетинів, чесний overflow.
Додатково поверни changes: список коротких рядків українською — що саме змінилось відносно старого плану.`;
}

export function buildGrocerySystem(): string {
  return `Ти — кулінарний помічник. Користувач назвав страву або список покупок українською.
Поверни:
- items: інгредієнти/товари з кількостями (qty — рядок типу "500 г", "2 шт", "1 пучок") на 2 порції, якщо це страва; якщо це просто список покупок — самі товари.
- kbju: оцінка на 1 порцію страви (kcal, protein_g, fat_g, carbs_g); для простого списку — сумарна прикидка основних продуктів.
- tip: одна коротка порада (здоровіша заміна, лайфхак приготування або зауваження по КБЖУ).`;
}
