import { getTodayKey, parseDateKey, toDateKey } from "@/lib/date";
import type { Habit, PersistedAppState } from "@/types";

export const STORAGE_KEY = "personal_calendar_hub_state_v1";
export const STATE_VERSION = 1;

function normalizeHabitRecord(raw: unknown): Habit | null {
  if (!raw || typeof raw !== "object") return null;
  const h = raw as Partial<Habit>;
  if (typeof h.id !== "string" || typeof h.title !== "string") return null;

  let dateKey =
    typeof h.date === "string" && parseDateKey(h.date) ? h.date : "";
  if (!dateKey && typeof h.createdAt === "string") {
    const dt = new Date(h.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      dateKey = toDateKey(dt);
    }
  }
  if (!dateKey) {
    dateKey = getTodayKey();
  }

  return {
    id: h.id,
    date: dateKey,
    title: h.title,
    color: h.color ?? "emerald",
    createdAt:
      typeof h.createdAt === "string" ? h.createdAt : new Date().toISOString(),
  };
}

export function createDefaultState(): PersistedAppState {
  return {
    version: STATE_VERSION,
    profile: {
      name: "",
      birthDate: "",
      interests: ["tech", "science", "cinema"],
      updatedAt: new Date().toISOString(),
    },
    habits: [],
    habitLogs: {},
    tarotDraws: {},
    diceRolls: {},
    newsFeedback: {},
  };
}

export function loadPersistedState(): PersistedAppState {
  if (typeof window === "undefined") {
    return createDefaultState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();

    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const defaults = createDefaultState();

    return {
      version: STATE_VERSION,
      profile: {
        name:
          typeof parsed.profile?.name === "string"
            ? parsed.profile.name
            : defaults.profile.name,
        birthDate:
          typeof parsed.profile?.birthDate === "string"
            ? parsed.profile.birthDate
            : defaults.profile.birthDate,
        interests: Array.isArray(parsed.profile?.interests)
          ? parsed.profile.interests.filter(
              (item): item is string => typeof item === "string" && item.trim().length > 0
            )
          : defaults.profile.interests,
        updatedAt:
          typeof parsed.profile?.updatedAt === "string"
            ? parsed.profile.updatedAt
            : defaults.profile.updatedAt,
      },
      habits: Array.isArray(parsed.habits)
        ? parsed.habits
            .map(normalizeHabitRecord)
            .filter((item): item is Habit => item !== null)
        : [],
      habitLogs:
        parsed.habitLogs && typeof parsed.habitLogs === "object"
          ? parsed.habitLogs
          : {},
      tarotDraws:
        parsed.tarotDraws && typeof parsed.tarotDraws === "object"
          ? parsed.tarotDraws
          : {},
      diceRolls:
        parsed.diceRolls && typeof parsed.diceRolls === "object"
          ? parsed.diceRolls
          : {},
      newsFeedback:
        parsed.newsFeedback && typeof parsed.newsFeedback === "object"
          ? parsed.newsFeedback
          : {},
    };
  } catch {
    return createDefaultState();
  }
}

export function savePersistedState(state: PersistedAppState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
