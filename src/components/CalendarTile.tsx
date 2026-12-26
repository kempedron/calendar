"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { MONTHS_RU, WEEKDAYS_SHORT } from "@/lib/constants";
import {
  buildMonthGrid,
  formatDateRu,
  formatWeekdayRu,
  getTodayKey,
  parseDateKey,
} from "@/lib/date";
import type { Habit, HabitLogsByDate, TarotDrawRecord } from "@/types";

interface CalendarTileProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  habits: Habit[];
  habitLogs: HabitLogsByDate;
  tarotDraws: Record<string, TarotDrawRecord>;
}

export function CalendarTile({
  selectedDate,
  onSelectDate,
  habits,
  habitLogs,
  tarotDraws,
}: CalendarTileProps) {
  const todayKey = getTodayKey();
  const initialDate = parseDateKey(selectedDate) ?? new Date();

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  // Sync displayed month when selectedDate moves to another month externally (e.g. from History)
  useEffect(() => {
    const dt = parseDateKey(selectedDate);
    if (!dt) return;
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  }, [selectedDate]);

  const cells = buildMonthGrid(viewYear, viewMonth);

  const habitsByDate = useMemo(() => {
    const map = new Map<string, Habit[]>();
    for (const habit of habits) {
      const list = map.get(habit.date) ?? [];
      list.push(habit);
      map.set(habit.date, list);
    }
    return map;
  }, [habits]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(todayKey);
  };

  return (
    <section
      id="calendar-section"
      className="rounded-3xl border border-indigo-200/80 bg-white shadow-sm overflow-hidden"
    >
      {/* Tile header */}
      <div className="px-5 py-4 bg-gradient-to-r from-indigo-50 via-white to-slate-50 border-b border-indigo-100">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <CalendarIcon className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Календарь</h2>
              <p className="text-xs text-slate-500">
                {formatWeekdayRu(selectedDate)}, {formatDateRu(selectedDate)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={goToday}
            disabled={selectedDate === todayKey}
            className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-45 disabled:cursor-default transition cursor-pointer"
          >
            Сегодня
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {/* Month navigation */}
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Предыдущий месяц"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-bold text-slate-800">
            {MONTHS_RU[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Следующий месяц"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Weekdays header */}
        <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
          {WEEKDAYS_SHORT.map((day) => (
            <div
              key={day}
              className="py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            const isSelected = cell.dateKey === selectedDate;
            const isToday = cell.dateKey === todayKey;
            const dayHabits = habitsByDate.get(cell.dateKey) ?? [];
            const totalForDay = dayHabits.length;
            const dayHabitIds = new Set(dayHabits.map((h) => h.id));
            const completedIds = (habitLogs[cell.dateKey] ?? []).filter((id) =>
              dayHabitIds.has(id)
            );
            const completedCount = completedIds.length;
            const allDone = totalForDay > 0 && completedCount >= totalForDay;
            const someDone =
              totalForDay > 0 && completedCount > 0 && !allDone;
            const plannedOnly = totalForDay > 0 && completedCount === 0;
            const hasTarot = Boolean(tarotDraws[cell.dateKey]);

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => onSelectDate(cell.dateKey)}
                title={`${formatDateRu(cell.dateKey)}${
                  totalForDay > 0
                    ? ` • Привычки: ${completedCount}/${totalForDay}`
                    : ""
                }${hasTarot ? " • Есть карта Таро" : ""}`}
                className={`relative flex flex-col items-center justify-center h-10 sm:h-11 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
                  isSelected
                    ? "bg-indigo-600 text-white shadow-sm font-bold"
                    : isToday
                      ? "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-300 font-bold hover:bg-indigo-100"
                      : cell.inCurrentMonth
                        ? "text-slate-800 hover:bg-slate-100"
                        : "text-slate-300 hover:bg-slate-50"
                }`}
              >
                <span>{cell.dayNumber}</span>

                {/* Status dots */}
                <span className="mt-0.5 flex items-center gap-0.5 h-1.5">
                  {allDone && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-emerald-300" : "bg-emerald-500"
                      }`}
                    />
                  )}
                  {someDone && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-amber-300" : "bg-amber-400"
                      }`}
                    />
                  )}
                  {plannedOnly && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-sky-200" : "bg-sky-400"
                      }`}
                    />
                  )}
                  {hasTarot && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-violet-200" : "bg-violet-400"
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Выполнены
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Часть
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            Есть привычки
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            Таро
          </span>
        </div>
      </div>
    </section>
  );
}
