export type TaskType = 'task' | 'meeting' | 'grocery';
export type TaskStatus = 'inbox' | 'today' | 'done' | 'backlog';

export interface Task {
  id: string; user_id: string; dump_id: string | null;
  title: string; type: TaskType; priority: 1 | 2 | 3;
  estimate_min: number; deadline: string | null; tags: string[];
  status: TaskStatus; scheduled_date: string | null;
  is_outdoor: boolean; is_important: boolean; bring_items: string[];
  kbju: { kcal: number; protein_g: number; fat_g: number; carbs_g: number } | null;
  location_id: string | null;
}

export interface PlanSlot {
  task_id: string | null;
  kind: 'task' | 'buffer' | 'travel' | 'meal';
  start: string; end: string; note: string | null;
}

export interface Plan {
  id: string; date: string; version: number;
  slots: PlanSlot[];
  overflow: { task_id: string; reason: string }[];
  explanation: string;
}
