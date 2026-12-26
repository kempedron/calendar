"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Cake,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Sparkles,
  User,
  X,
} from "lucide-react";
import {
  INTEREST_PRESETS,
  getInterestEmoji,
  getInterestLabel,
} from "@/lib/constants";
import {
  getAgeGroup,
  isoToDmy,
  parseAndValidateDmyBirthDate,
  pluralizeDays,
  pluralizeYears,
  validateBirthDate,
} from "@/lib/date";
import { getZodiacSign } from "@/lib/zodiac";
import type { UserProfile } from "@/types";

interface ProfileBannerProps {
  profile: UserProfile;
  isEditorOpen: boolean;
  onToggleEditor: (open: boolean) => void;
  onSaveProfile: (next: UserProfile) => void;
}

function formatDmyMask(nextRaw: string, prevValue: string): string {
  // Support pasting ISO format YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nextRaw.trim());
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }

  const digits = nextRaw.replace(/\D/g, "").slice(0, 8);
  const isTypingForward = nextRaw.length >= prevValue.length;

  if (digits.length === 2 && isTypingForward && /[/.]$/.test(nextRaw)) {
    return `${digits}/`;
  }
  if (digits.length === 4 && isTypingForward && /[/.]$/.test(nextRaw)) {
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/`;
  }
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function ProfileBanner({
  profile,
  isEditorOpen,
  onToggleEditor,
  onSaveProfile,
}: ProfileBannerProps) {
  const [name, setName] = useState(profile.name);
  const [birthDateInput, setBirthDateInput] = useState(() =>
    isoToDmy(profile.birthDate)
  );
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [customInterest, setCustomInterest] = useState("");
  const [birthError, setBirthError] = useState<string | null>(null);
  const [interestError, setInterestError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync local draft when profile changes externally or editor opens
  useEffect(() => {
    setName(profile.name);
    setBirthDateInput(isoToDmy(profile.birthDate));
    setInterests(profile.interests);
    setBirthError(null);
    setInterestError(null);
  }, [profile, isEditorOpen]);

  const savedBirthCheck = validateBirthDate(profile.birthDate);
  const savedZodiac = savedBirthCheck.valid
    ? getZodiacSign(profile.birthDate)
    : null;
  const savedAgeGroup =
    savedBirthCheck.valid && typeof savedBirthCheck.age === "number"
      ? getAgeGroup(savedBirthCheck.age)
      : null;

  const draftBirthCheck =
    birthDateInput.trim().length === 10
      ? parseAndValidateDmyBirthDate(birthDateInput)
      : null;
  const draftZodiac =
    draftBirthCheck?.valid && draftBirthCheck.iso
      ? getZodiacSign(draftBirthCheck.iso)
      : null;

  const toggleInterest = (id: string) => {
    setInterestError(null);
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const addCustomInterest = () => {
    const cleaned = customInterest.trim().replace(/\s+/g, " ");
    if (!cleaned) return;
    if (cleaned.length < 2) {
      setInterestError("Введите интерес длиной хотя бы 2 символа.");
      return;
    }
    if (cleaned.length > 32) {
      setInterestError("Слишком длинное название (до 32 символов).");
      return;
    }
    const duplicate = interests.some(
      (item) =>
        item.toLowerCase() === cleaned.toLowerCase() ||
        getInterestLabel(item).toLowerCase() === cleaned.toLowerCase()
    );
    if (duplicate) {
      setInterestError("Этот интерес уже добавлен.");
      return;
    }
    setInterests((prev) => [...prev, cleaned]);
    setCustomInterest("");
    setInterestError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBirthError(null);
    setInterestError(null);

    let normalizedBirthIso = "";
    if (birthDateInput.trim()) {
      const check = parseAndValidateDmyBirthDate(birthDateInput);
      if (!check.valid || !check.iso) {
        setBirthError(
          check.error ?? "Введите дату в формате ДД/ММ/ГГГГ, например 15/07/1995."
        );
        return;
      }
      normalizedBirthIso = check.iso;
    }

    if (interests.length === 0) {
      setInterestError("Выберите хотя бы один интерес для подбора новостей.");
      return;
    }

    onSaveProfile({
      name: name.trim(),
      birthDate: normalizedBirthIso,
      interests,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
    onToggleEditor(false);
  };

  const customInterestsOnly = interests.filter(
    (item) => !INTEREST_PRESETS.some((p) => p.id === item)
  );

  return (
    <section
      id="profile-section"
      className="scroll-mt-4 rounded-3xl border border-slate-200/90 bg-white shadow-sm overflow-hidden"
    >
      {/* Top summary bar */}
      <div className="p-5 sm:p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20 text-2xl backdrop-blur-sm">
              {savedZodiac ? (
                <span aria-hidden="true">{savedZodiac.symbol}</span>
              ) : (
                <User className="h-6 w-6 text-indigo-200" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                  {profile.name
                    ? `Привет, ${profile.name}`
                    : "АстраДень — личный кабинет"}
                </h1>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-200 ring-1 ring-emerald-400/30">
                    <Check className="h-3.5 w-3.5" />
                    Профиль обновлён
                  </span>
                )}
              </div>

              {/* Calculated Age & Zodiac chips */}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                {savedBirthCheck.valid &&
                typeof savedBirthCheck.age === "number" &&
                savedZodiac ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 font-medium text-white ring-1 ring-white/15">
                      <Cake className="h-3.5 w-3.5 text-amber-300" />
                      {pluralizeYears(savedBirthCheck.age)}
                      {savedAgeGroup && (
                        <span className="text-indigo-200/90">
                          • {savedAgeGroup.label}
                        </span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/25 px-3 py-1 font-medium text-violet-100 ring-1 ring-violet-300/30">
                      <span>{savedZodiac.symbol}</span>
                      <span>{savedZodiac.name}</span>
                      <span className="text-violet-200/80">
                        ({savedZodiac.element})
                      </span>
                    </span>
                    {savedBirthCheck.daysUntilBirthday === 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-3 py-1 font-medium text-amber-100 ring-1 ring-amber-300/40">
                        🎉 С днём рождения!
                      </span>
                    ) : typeof savedBirthCheck.daysUntilBirthday === "number" ? (
                      <span className="text-slate-300 text-xs">
                        До ДР: {pluralizeDays(savedBirthCheck.daysUntilBirthday)}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleEditor(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-medium text-amber-100 ring-1 ring-amber-300/40 hover:bg-amber-400/30 transition cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Укажите дату рождения — рассчитаем возраст, знак зодиака и гороскоп
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleEditor(!isEditorOpen)}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm hover:bg-indigo-50 transition cursor-pointer"
            >
              <span>{isEditorOpen ? "Скрыть настройки" : "Настроить профиль и интересы"}</span>
              {isEditorOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Active interests quick strip */}
        <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-300 mr-1">
            Интересы ({profile.interests.length}):
          </span>
          {profile.interests.length > 0 ? (
            profile.interests.map((interest) => (
              <span
                key={interest}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-100 ring-1 ring-white/10"
              >
                <span>{getInterestEmoji(interest)}</span>
                <span>{getInterestLabel(interest)}</span>
              </span>
            ))
          ) : (
            <span className="text-xs text-amber-200">
              Интересы не выбраны — новости будут показаны без тематического фокуса
            </span>
          )}
        </div>
      </div>

      {/* Collapsible profile editor */}
      {isEditorOpen && (
        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 bg-slate-50/80 border-t border-slate-200 space-y-5 animate-fade-up"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Имя (необязательно)
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder="Например, Алексей"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div>
              <label
                htmlFor="profile-birthdate"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Дата рождения (ДД/ММ/ГГГГ)
              </label>
              <input
                id="profile-birthdate"
                type="text"
                inputMode="numeric"
                autoComplete="bday"
                maxLength={10}
                value={birthDateInput}
                placeholder="ДД/ММ/ГГГГ (напр. 15/07/1995)"
                onChange={(e) => {
                  const formatted = formatDmyMask(
                    e.target.value,
                    birthDateInput
                  );
                  setBirthDateInput(formatted);
                  if (!formatted.trim()) {
                    setBirthError(null);
                  } else if (formatted.length === 10) {
                    const check = parseAndValidateDmyBirthDate(formatted);
                    setBirthError(check.valid ? null : (check.error ?? null));
                  } else {
                    setBirthError(null);
                  }
                }}
                onBlur={() => {
                  if (!birthDateInput.trim()) {
                    setBirthError(null);
                    return;
                  }
                  const check = parseAndValidateDmyBirthDate(birthDateInput);
                  setBirthError(check.valid ? null : (check.error ?? null));
                }}
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  birthError
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-200"
                }`}
              />
              {birthError ? (
                <p
                  role="alert"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {birthError}
                </p>
              ) : draftBirthCheck?.valid &&
                typeof draftBirthCheck.age === "number" &&
                draftZodiac ? (
                <p className="mt-1.5 text-xs font-medium text-emerald-700">
                  Рассчитано: {pluralizeYears(draftBirthCheck.age)},{" "}
                  {draftZodiac.symbol} {draftZodiac.name} ({draftZodiac.dateRange})
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-slate-500">
                  Формат: день/месяц/год (например, 15/07/1995). Используется для возраста, знака зодиака и гороскопа.
                </p>
              )}
            </div>
          </div>

          {/* Interests selector */}
          <div id="profile-interests" className="scroll-mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-sm font-semibold text-slate-800">
                Ваши интересы (влияют на запрос и порядок новостей)
              </label>
              <span className="text-xs text-slate-500">
                Выбрано: {interests.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {INTEREST_PRESETS.map((preset) => {
                const active = interests.includes(preset.id);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => toggleInterest(preset.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-medium transition cursor-pointer border ${
                      active
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50"
                    }`}
                  >
                    <span>{preset.emoji}</span>
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom interests chips */}
            {customInterestsOnly.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Свои интересы:</span>
                {customInterestsOnly.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-violet-100 border border-violet-200 px-2.5 py-1 text-xs font-medium text-violet-900"
                  >
                    ✨ {item}
                    <button
                      type="button"
                      onClick={() => toggleInterest(item)}
                      aria-label={`Удалить интерес ${item}`}
                      className="rounded-full p-0.5 hover:bg-violet-200 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Add custom interest input */}
            <div className="mt-3 flex flex-col sm:flex-row gap-2 max-w-md">
              <input
                type="text"
                value={customInterest}
                onChange={(e) => {
                  setCustomInterest(e.target.value);
                  setInterestError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomInterest();
                  }
                }}
                placeholder="Добавить свой интерес (напр. Архитектура)"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              <button
                type="button"
                onClick={addCustomInterest}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Добавить
              </button>
            </div>

            {interestError && (
              <p
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {interestError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <p className="text-xs text-slate-500">
              Изменения сохраняются в браузере (localStorage) и сразу пересчитывают подборку новостей.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleEditor(false)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200/70 transition cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition cursor-pointer"
              >
                <Check className="h-4 w-4" />
                Сохранить профиль
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
