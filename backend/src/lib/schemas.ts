import { z } from 'zod';

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const ParsedTaskSchema = z.object({
  title: z.string(),
  type: z.enum(['task', 'meeting', 'grocery']),
  priority: z.number().int().min(1).max(3),
  estimate_min: z.number().int().min(5).max(480),
  deadline: z.string().nullable(), // ISO datetime або null
  tags: z.array(z.string()),
  is_outdoor: z.boolean(),
  is_important: z.boolean(),
  today: z.boolean(),
  duplicate_of: z.string().nullable(), // id наявної схожої задачі
  bring_items: z.array(z.string()),
  location_name: z.string().nullable(), // назва місця користувача (як у списку) або null
});

export const ParseResultSchema = z.object({
  tasks: z.array(ParsedTaskSchema),
  message: z.string().nullable(), // для порожнього/незадачного дампу
});

export const PlanSlotSchema = z.object({
  task_id: z.string().nullable(),
  kind: z.enum(['task', 'buffer', 'travel', 'meal']),
  start: HHMM,
  end: HHMM,
  note: z.string().nullable(),
});

export const PlanResultSchema = z.object({
  slots: z.array(PlanSlotSchema),
  overflow: z.array(z.object({ task_id: z.string(), reason: z.string() })),
  explanation: z.string(),
});

export const ReplanResultSchema = PlanResultSchema.extend({
  changes: z.array(z.string()),
});

export const GroceryResultSchema = z.object({
  items: z.array(z.object({ name: z.string(), qty: z.string() })),
  kbju: z.object({
    kcal: z.number(), protein_g: z.number(), fat_g: z.number(), carbs_g: z.number(),
  }),
  tip: z.string(),
});

export const IntentSchema = z.object({
  intent: z.enum(['question', 'tasks']),
});

export const AssistIntentSchema = z.object({
  intent: z.enum(['question', 'change']),
});

export type ParsedTask = z.infer<typeof ParsedTaskSchema>;
export type ParseResult = z.infer<typeof ParseResultSchema>;
export type PlanSlot = z.infer<typeof PlanSlotSchema>;
export type PlanResult = z.infer<typeof PlanResultSchema>;
export type ReplanResult = z.infer<typeof ReplanResultSchema>;
export type GroceryResult = z.infer<typeof GroceryResultSchema>;
export type Intent = z.infer<typeof IntentSchema>;
