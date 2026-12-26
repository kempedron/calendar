import { addDays } from "@/lib/date";
import type { Habit, HabitLogsByDate } from "@/types";

export function isHabitCompletedOnDate(
  logs: HabitLogsByDate,
  habitId: string,
  dateKey: string
): boolean {
  const ids = logs[dateKey];
  return Array.isArray(ids) && ids.includes(habitId);
}

export function getHabitsForDate(habits: Habit[], dateKey: string): Habit[] {
  return habits.filter((h) => h.date === dateKey);
}

export interface DayHabitItem {
  habit: Habit;
  completed: boolean;
}

export interface DayHistoryEntry {
  dateKey: string;
  items: DayHabitItem[];
  completedCount: number;
  totalCount: number;
}

/**
 * Returns all days that have at least one habit, sorted newest-first,
 * with per-habit completion status for that exact day.
 */
export function getHabitsHistoryByDay(
  habits: Habit[],
  logs: HabitLogsByDate,
  limit = 30
): DayHistoryEntry[] {
  const grouped = new Map<string, Habit[]>();
  for (const habit of habits) {
    const list = grouped.get(habit.date) ?? [];
    list.push(habit);
    grouped.set(habit.date, list);
  }

  return Array.from(grouped.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, limit)
    .map(([dateKey, dayHabits]) => {
      const items = dayHabits.map((habit) => ({
        habit,
        completed: isHabitCompletedOnDate(logs, habit.id, dateKey),
      }));
      const completedCount = items.filter((i) => i.completed).length;
      return {
        dateKey,
        items,
        completedCount,
        totalCount: items.length,
      };
    });
}

export interface HabitOverviewStats {
  totalDaysWithHabits: number;
  totalHabits: number;
  totalCompleted: number;
  completionRate: number;
  activeDayStreak: number;
}

/**
 * Overall statistics across all recorded days.
 * activeDayStreak counts consecutive days ending at referenceDateKey (or yesterday)
 * where at least one habit for that day was completed.
 */
export function getHabitsOverviewStats(
  habits: Habit[],
  logs: HabitLogsByDate,
  referenceDateKey: string
): HabitOverviewStats {
  const byDay = getHabitsHistoryByDay(habits, logs, 3650);
  const totalDaysWithHabits = byDay.length;
  const totalHabits = byDay.reduce((sum, d) => sum + d.totalCount, 0);
  const totalCompleted = byDay.reduce((sum, d) => sum + d.completedCount, 0);
  const completionRate =
    totalHabits > 0 ? Math.round((totalCompleted / totalHabits) * 100) : 0;

  const daysWithCompletion = new Set(
    byDay.filter((d) => d.completedCount > 0).map((d) => d.dateKey)
  );

  let activeDayStreak = 0;
  let cursor = referenceDateKey;
  if (!daysWithCompletion.has(cursor)) {
    cursor = addDays(cursor, -1);
  }
  while (daysWithCompletion.has(cursor)) {
    activeDayStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    totalDaysWithHabits,
    totalHabits,
    totalCompleted,
    completionRate,
    activeDayStreak,
  };
}

/**
 * Calculates consecutive-day completion streak for habits sharing the same title
 * ending at the habit's own date.
 */
export function getTitleStreakForDate(
  habitTitle: string,
  dateKey: string,
  habits: Habit[],
  logs: HabitLogsByDate
): number {
  const norm = habitTitle.trim().toLowerCase();
  const completedDates = new Set<string>();
  for (const h of habits) {
    if (
      h.title.trim().toLowerCase() === norm &&
      isHabitCompletedOnDate(logs, h.id, h.date)
    ) {
      completedDates.add(h.date);
    }
  }

  let streak = 0;
  let cursor = dateKey;
  while (completedDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
