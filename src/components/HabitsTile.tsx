"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Flame,
  History,
  ListChecks,
  Plus,
  Trash2,
} from "lucide-react";
import { HABIT_COLORS } from "@/lib/constants";
import { formatDateRu, getTodayKey } from "@/lib/date";
import {
  getHabitsForDate,
  getHabitsHistoryByDay,
  getHabitsOverviewStats,
  getTitleStreakForDate,
  isHabitCompletedOnDate,
} from "@/lib/habits";
import type { Habit, HabitColor, HabitLogsByDate } from "@/types";

interface HabitsTileProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  habits: Habit[];
  habitLogs: HabitLogsByDate;
  onAddHabit: (title: string, color: HabitColor, dateKey: string) => void;
  onDeleteHabit: (habitId: string) => void;
  onToggleHabitForDate: (habitId: string, dateKey: string) => void;
}

const STARTER_HABITS: Array<{ title: string; color: HabitColor }> = [
  { title: "Выпить 2 л воды", color: "sky" },
  { title: "Чтение 20 минут", color: "indigo" },
  { title: "Прогулка 30 минут", color: "emerald" },
  { title: "Утренняя зарядка", color: "amber" },
];

const COLOR_KEYS = Object.keys(HABIT_COLORS) as HabitColor[];

export function HabitsTile({
  selectedDate,
  onSelectDate,
  habits,
  habitLogs,
  onAddHabit,
  onDeleteHabit,
  onToggleHabitForDate,
}: HabitsTileProps) {
  const [tab, setTab] = useState<"day" | "history">("day");
  const [newTitle, setNewTitle] = useState("");
  const [newColor, setNewColor] = useState<HabitColor>("emerald");
  const [inputError, setInputError] = useState<string | null>(null);

  const todayKey = getTodayKey();

  // Only habits belonging to the currently selected calendar date
  const dayHabits = useMemo(
    () => getHabitsForDate(habits, selectedDate),
    [habits, selectedDate]
  );

  const completedCount = useMemo(
    () =>
      dayHabits.filter((h) =>
        isHabitCompletedOnDate(habitLogs, h.id, selectedDate)
      ).length,
    [dayHabits, habitLogs, selectedDate]
  );

  const completionPct =
    dayHabits.length > 0
      ? Math.round((completedCount / dayHabits.length) * 100)
      : 0;

  const historyByDay = useMemo(
    () => getHabitsHistoryByDay(habits, habitLogs, 30),
    [habits, habitLogs]
  );

  const overviewStats = useMemo(
    () => getHabitsOverviewStats(habits, habitLogs, todayKey),
    [habits, habitLogs, todayKey]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setInputError("Введите название привычки.");
      return;
    }
    if (trimmed.length > 60) {
      setInputError("Название не должно превышать 60 символов.");
      return;
    }
    onAddHabit(trimmed, newColor, selectedDate);
    setNewTitle("");
    setInputError(null);
  };

  return (
    <section
      id="habits-section"
      className="rounded-3xl border border-emerald-200/80 bg-white shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-emerald-50 via-white to-teal-50/50 border-b border-emerald-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <CheckCircle2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Привычки</h2>
              <p className="text-xs text-slate-500">
                На{" "}
                <span className="font-semibold text-emerald-700">
                  {formatDateRu(selectedDate)}
                </span>
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab("day")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition cursor-pointer ${
                tab === "day"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              День
              {dayHabits.length > 0 && (
                <span className="rounded-full bg-emerald-100 px-1.5 text-[10px] text-emerald-800">
                  {dayHabits.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition cursor-pointer ${
                tab === "history"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              История
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {tab === "day" ? (
          <div className="space-y-4">
            {/* Progress bar for selected date */}
            {dayHabits.length > 0 && (
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span className="text-emerald-900">
                    Прогресс выбранного дня
                  </span>
                  <span className="text-emerald-700">
                    {completedCount} из {dayHabits.length} ({completionPct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-emerald-200/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Add habit form (creates habit specifically for selectedDate) */}
            <form onSubmit={handleAdd} className="space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    setInputError(null);
                  }}
                  placeholder="Название привычки..."
                  maxLength={60}
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Добавить</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 mr-1">Цвет:</span>
                  {COLOR_KEYS.map((colorKey) => {
                    const palette = HABIT_COLORS[colorKey];
                    const selected = newColor === colorKey;
                    return (
                      <button
                        key={colorKey}
                        type="button"
                        onClick={() => setNewColor(colorKey)}
                        aria-label={palette.label}
                        className={`h-5 w-5 rounded-full ${palette.dot} transition cursor-pointer ${
                          selected
                            ? `ring-2 ring-offset-2 ${palette.ring} scale-110`
                            : "opacity-65 hover:opacity-100"
                        }`}
                      />
                    );
                  })}
                </div>
                {inputError && (
                  <span className="text-xs font-medium text-rose-600">
                    {inputError}
                  </span>
                )}
              </div>
            </form>

            {/* Day habits list or empty state */}
            {dayHabits.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/30 p-5 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-800">
                  На {formatDateRu(selectedDate)} привычек пока нет
                </p>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Добавленные привычки закрепляются за выбранной датой календаря. Выберите другой день, чтобы увидеть его список.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {STARTER_HABITS.map((starter) => (
                    <button
                      key={starter.title}
                      type="button"
                      onClick={() =>
                        onAddHabit(starter.title, starter.color, selectedDate)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 transition cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      {starter.title}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="space-y-2">
                {dayHabits.map((habit) => {
                  const done = isHabitCompletedOnDate(
                    habitLogs,
                    habit.id,
                    selectedDate
                  );
                  const palette =
                    HABIT_COLORS[habit.color] ?? HABIT_COLORS.emerald;
                  const titleStreak = done
                    ? getTitleStreakForDate(
                        habit.title,
                        selectedDate,
                        habits,
                        habitLogs
                      )
                    : 0;

                  return (
                    <li
                      key={habit.id}
                      className={`group flex items-center justify-between gap-3 rounded-2xl border p-3 transition ${
                        done
                          ? `${palette.bgDone} ${palette.borderDone}`
                          : `${palette.bg} ${palette.border}`
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onToggleHabitForDate(habit.id, selectedDate)
                        }
                        className="flex flex-1 min-w-0 items-center gap-3 text-left cursor-pointer"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                            done
                              ? `${palette.dot} border-transparent text-white shadow-xs`
                              : `${palette.checkBorder} bg-white/90`
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span
                            className={`block truncate text-sm font-semibold ${
                              done
                                ? "line-through text-slate-500"
                                : "text-slate-900"
                            }`}
                          >
                            {habit.title}
                          </span>
                          <span className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-600">
                            {titleStreak > 1 ? (
                              <span className="inline-flex items-center gap-0.5 font-medium text-amber-700">
                                <Flame className="h-3 w-3" />
                                Серия подряд: {titleStreak} дн.
                              </span>
                            ) : (
                              <span>{done ? "Выполнено" : "Запланировано"}</span>
                            )}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteHabit(habit.id)}
                        aria-label={`Удалить привычку ${habit.title}`}
                        title="Удалить привычку"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-white/80 hover:text-rose-600 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          /* History by day tab */
          <div className="space-y-4 animate-fade-up">
            {historyByDay.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                История пока пуста — добавьте привычки на любой выбранный день во вкладке «День».
              </div>
            ) : (
              <>
                {/* Overview stats */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                    <p className="text-lg font-bold text-slate-900">
                      {overviewStats.totalDaysWithHabits}
                    </p>
                    <p className="text-[11px] text-slate-500">Дней</p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 text-center">
                    <p className="text-lg font-bold text-emerald-700">
                      {overviewStats.totalCompleted}/{overviewStats.totalHabits}
                    </p>
                    <p className="text-[11px] text-emerald-800/80">
                      Выполнено ({overviewStats.completionRate}%)
                    </p>
                  </div>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 text-center">
                    <p className="text-lg font-bold text-amber-700 inline-flex items-center justify-center gap-0.5">
                      <Flame className="h-4 w-4" />
                      {overviewStats.activeDayStreak}
                    </p>
                    <p className="text-[11px] text-amber-800/80">Серия дней</p>
                  </div>
                </div>

                {/* Day-by-day history list */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Привычки по дням (нажмите на дату для перехода)
                  </h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {historyByDay.map((entry) => {
                      const isCurrentSelected = entry.dateKey === selectedDate;
                      const allDone =
                        entry.totalCount > 0 &&
                        entry.completedCount === entry.totalCount;

                      return (
                        <button
                          key={entry.dateKey}
                          type="button"
                          onClick={() => {
                            onSelectDate(entry.dateKey);
                            setTab("day");
                          }}
                          className={`w-full rounded-2xl border p-3 text-left transition cursor-pointer space-y-2 ${
                            isCurrentSelected
                              ? "border-indigo-300 bg-indigo-50/50 ring-1 ring-indigo-200"
                              : "border-slate-200/90 bg-white hover:border-emerald-300 hover:bg-emerald-50/20"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800">
                              {formatDateRu(entry.dateKey)}
                              {isCurrentSelected && (
                                <span className="ml-1.5 text-[10px] font-semibold text-indigo-600">
                                  (выбран)
                                </span>
                              )}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                allDone
                                  ? "bg-emerald-100 text-emerald-800"
                                  : entry.completedCount > 0
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {entry.completedCount}/{entry.totalCount}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {entry.items.map(({ habit, completed }) => {
                              const p =
                                HABIT_COLORS[habit.color] ??
                                HABIT_COLORS.emerald;
                              return (
                                <span
                                  key={habit.id}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                                    completed
                                      ? `${p.bgDone} ${p.borderDone} ${p.text}`
                                      : `${p.bg} ${p.border} text-slate-700 opacity-85`
                                  }`}
                                >
                                  {completed ? (
                                    <Check className="h-3 w-3 stroke-[3]" />
                                  ) : (
                                    <Circle className="h-2.5 w-2.5 opacity-60" />
                                  )}
                                  <span
                                    className={completed ? "line-through" : ""}
                                  >
                                    {habit.title}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
