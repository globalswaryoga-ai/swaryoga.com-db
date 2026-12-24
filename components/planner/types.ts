export type PlannerRepeatType = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
export type PlannerRepeatUnit = 'hours' | 'days' | 'weeks' | 'months';
export type PlannerAlertMode = 'notification' | 'alarm' | 'both';
export type PlannerRingtone = 'classic_bell' | 'morning_flute' | 'chime' | 'loud_alarm';
export type PlannerPriority = 'low' | 'medium' | 'high';
export type PlannerItemType = 'vision' | 'action_plan' | 'goal' | 'word' | 'diamond_person' | 'event' | 'day_plan';
export type PlannerDaySlot = 'morning' | 'working' | 'evening' | 'night';
export type PlannerEventSubtype = 'meeting' | 'event' | 'birthday';
export type PlannerPowerWordStatus = 'pending' | 'working_progress' | 'done';
export type PlannerCategorySection = 'task' | 'vision' | 'word' | 'diamond' | 'event';

export interface PlannerUser {
  id: string;
  email: string;
  phone: string;
  name: string;
  timezone: string;
  whatsappOptIn: boolean;
  dailyDigestTime: string;
}

export interface PlannerCategory {
  id: string;
  userId: string;
  section?: PlannerCategorySection;
  name: string;
  color: string;
  icon: string;
  defaultRingtone: PlannerRingtone;
  sortOrder: number;
}

export interface PlannerSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface PlannerTask {
  id: string;
  userId: string;
  categoryId: string;
  title: string;
  notes: string;
  subtasks: PlannerSubtask[];
  priority: PlannerPriority;
  dueDate: string;
  dueTime: string;
  repeatType: PlannerRepeatType;
  repeatDays: number[];
  repeatInterval: number;
  repeatUnit: PlannerRepeatUnit;
  repeatEndDate: string;
  alertMode: PlannerAlertMode;
  ringtone: PlannerRingtone;
  preReminderMins: number;
  whatsappReminder: boolean;
  status: 'pending' | 'completed' | 'snoozed';
  nextTriggerAt: string;
  completedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlannerMilestoneSubItem {
  id: string;
  kind: 'goal' | 'task' | 'reminder';
  title: string;
  startDate: string;
  endDate: string;
  time: string;
  repeatType?: PlannerRepeatType;
  alertMode?: PlannerAlertMode;
  whatsappReminder?: boolean;
  done: boolean;
  linkedTaskId?: string;
}

export interface PlannerActionMilestone {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  time: string;
  notes?: string;
  items: PlannerMilestoneSubItem[];
}

export interface PlannerItem {
  id: string;
  userId: string;
  itemType: PlannerItemType;
  title: string;
  category: string;
  data: Record<string, any>;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export const RINGTONE_LABELS: Record<PlannerRingtone, string> = {
  classic_bell: '🔔 Classic Bell',
  morning_flute: '🎵 Morning Flute',
  chime: '✨ Soft Chime',
  loud_alarm: '🚨 Loud Urgent Alarm',
};
