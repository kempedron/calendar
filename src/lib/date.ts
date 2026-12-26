import { MONTHS_RU_GENITIVE } from "@/lib/constants";
import type { AgeGroupInfo } from "@/types";

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Local date string YYYY-MM-DD (avoids UTC shift issues) */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date | null {
  const match = DATE_REGEX.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function addDays(dateKey: string, deltaDays: number): string {
  const parsed = parseDateKey(dateKey) ?? new Date();
  const next = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate() + deltaDays
  );
  return toDateKey(next);
}

export function formatDateRu(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  if (!dt) return dateKey;
  return `${dt.getDate()} ${MONTHS_RU_GENITIVE[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatShortDayRu(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  if (!dt) return dateKey;
  return `${dt.getDate()} ${MONTHS_RU_GENITIVE[dt.getMonth()].slice(0, 3)}`;
}

export function formatWeekdayRu(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  if (!dt) return "";
  const names = [
    "Воскресенье",
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
  ];
  return names[dt.getDay()];
}

export function formatRelativeDateTimeRu(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const diffMs = Date.now() - dt.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "только что";
  if (diffMin < 60) return `${diffMin} мин. назад`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ч. назад`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} дн. назад`;
  return `${dt.getDate()} ${MONTHS_RU_GENITIVE[dt.getMonth()]} ${dt.getFullYear()}`;
}

export interface BirthDateValidationResult {
  valid: boolean;
  error?: string;
  age?: number;
  daysUntilBirthday?: number;
}

const DMY_REGEX = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/** Convert canonical YYYY-MM-DD into DD/MM/YYYY for text input display */
export function isoToDmy(isoDateKey: string): string {
  const match = DATE_REGEX.exec(isoDateKey.trim());
  if (!match) return "";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Parse and validate DD/MM/YYYY birth date string */
export function parseAndValidateDmyBirthDate(
  dmyInput: string
): BirthDateValidationResult & { iso?: string } {
  const trimmed = dmyInput.trim();
  if (!trimmed) {
    return { valid: false, error: "Укажите дату рождения в формате ДД/ММ/ГГГГ." };
  }

  const match = DMY_REGEX.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      error: "Введите дату в формате ДД/ММ/ГГГГ, например 15/07/1995.",
    };
  }

  const day = match[1];
  const month = match[2];
  const year = match[3];
  const iso = `${year}-${month}-${day}`;
  const check = validateBirthDate(iso);

  return check.valid ? { ...check, iso } : check;
}

export function validateBirthDate(birthDate: string): BirthDateValidationResult {
  if (!birthDate.trim()) {
    return { valid: false, error: "Укажите дату рождения" };
  }

  const parsed = parseDateKey(birthDate);
  if (!parsed) {
    return {
      valid: false,
      error: "Некорректная дата рождения. Проверьте день, месяц и год.",
    };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (parsed > today) {
    return {
      valid: false,
      error: "Дата рождения не может быть в будущем.",
    };
  }

  let age = today.getFullYear() - parsed.getFullYear();
  const hadBirthdayThisYear =
    today.getMonth() > parsed.getMonth() ||
    (today.getMonth() === parsed.getMonth() &&
      today.getDate() >= parsed.getDate());
  if (!hadBirthdayThisYear) {
    age -= 1;
  }

  if (age > 120) {
    return {
      valid: false,
      error: "Проверьте год рождения: возраст не может превышать 120 лет.",
    };
  }

  if (age < 5) {
    return {
      valid: false,
      error: "Укажите реальную дату рождения (возраст от 5 лет).",
    };
  }

  // Next birthday calculation
  const nextBdayYear = hadBirthdayThisYear
    ? today.getFullYear() + 1
    : today.getFullYear();
  const nextBday = new Date(nextBdayYear, parsed.getMonth(), parsed.getDate());
  const isBirthdayToday =
    today.getMonth() === parsed.getMonth() &&
    today.getDate() === parsed.getDate();
  const daysUntilBirthday = isBirthdayToday
    ? 0
    : Math.ceil((nextBday.getTime() - today.getTime()) / 86_400_000);

  return { valid: true, age, daysUntilBirthday };
}

export function pluralizeYears(age: number): string {
  const mod100 = age % 100;
  const mod10 = age % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${age} лет`;
  if (mod10 === 1) return `${age} год`;
  if (mod10 >= 2 && mod10 <= 4) return `${age} года`;
  return `${age} лет`;
}

export function pluralizeDays(days: number): string {
  const mod100 = days % 100;
  const mod10 = days % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${days} дней`;
  if (mod10 === 1) return `${days} день`;
  if (mod10 >= 2 && mod10 <= 4) return `${days} дня`;
  return `${days} дней`;
}

export function getAgeGroup(age: number): AgeGroupInfo {
  if (age < 18) {
    return {
      id: "teen",
      label: "до 18 лет",
      newsFocusLabel: "образование, технологии и игры",
      keywords: ["школ", "учеб", "олимпиад", "игр", "гаджет", "наук", "студент", "космос"],
    };
  }
  if (age <= 25) {
    return {
      id: "young_adult",
      label: "18–25 лет",
      newsFocusLabel: "старт карьеры, образование, ИТ и тренды",
      keywords: ["университет", "стартап", "карьер", "ии", "нейросет", "игр", "путешеств", "музык", "тренд"],
    };
  }
  if (age <= 40) {
    return {
      id: "adult",
      label: "26–40 лет",
      newsFocusLabel: "карьера, технологии, финансы и лайфстайл",
      keywords: ["карьер", "финанс", "технолог", "инвестиц", "бизнес", "ипотек", "путешеств", "работ", "рынок"],
    };
  }
  if (age <= 60) {
    return {
      id: "mature",
      label: "41–60 лет",
      newsFocusLabel: "экономика, здоровье, наука и аналитика",
      keywords: ["экономик", "здоров", "аналитик", "налог", "медицин", "энергет", "недвижим", "авто", "сем"],
    };
  }
  return {
    id: "senior",
    label: "61+ лет",
    newsFocusLabel: "здоровье, общество, культура и наука",
    keywords: ["здоров", "медицин", "культур", "истор", "пенс", "наук", "природ", "книг", "театр"],
  };
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

/** Builds a 35- or 42-cell Monday-first calendar grid for (year, monthIndex 0..11) */
export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Convert JS Sun=0..Sat=6 to Mon=0..Sun=6
  const startWeekday = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const totalCells = startWeekday + daysInMonth <= 35 ? 35 : 42;
  const cells: CalendarCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const dayOffset = i - startWeekday;
    const cellDate = new Date(year, monthIndex, 1 + dayOffset);
    cells.push({
      dateKey: toDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }

  return cells;
}
