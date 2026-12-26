"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Dices,
  Info,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Stars,
  Trash2,
  Wand2,
} from "lucide-react";
import { formatDateRu } from "@/lib/date";
import {
  DICE_COOLDOWN_MS,
  DICE_MAX_ROLLS_PER_DAY,
  ENTERTAINMENT_RULES,
  TAROT_MAX_REDRAWS_PER_DAY,
  generateDailyHoroscope,
  getTarotCardById,
} from "@/lib/entertainment";
import type {
  DiceRollRecord,
  TarotDrawRecord,
  ZodiacInfo,
} from "@/types";

interface EntertainmentTileProps {
  selectedDate: string;
  zodiac: ZodiacInfo | null;
  tarotDraw: TarotDrawRecord | null;
  diceRolls: DiceRollRecord[];
  onOpenProfileEditor: () => void;
  onDrawTarot: (dateKey: string, isRedraw: boolean) => void;
  onResetTarot: (dateKey: string) => void;
  onRollDice: (dateKey: string) => DiceRollRecord;
  onClearDiceDay: (dateKey: string) => void;
}

type EntertainmentTab = "horoscope" | "tarot" | "dice";

const PIP_POSITIONS: Record<1 | 2 | 3 | 4 | 5 | 6, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function DiceFaceSvg({
  value,
  rolling,
}: {
  value: 1 | 2 | 3 | 4 | 5 | 6 | null;
  rolling: boolean;
}) {
  const pips = value ? PIP_POSITIONS[value] : [];
  return (
    <div
      className={`relative flex h-24 w-24 items-center justify-center rounded-2xl border-2 shadow-md transition ${
        rolling
          ? "animate-dice-tumble border-amber-400 bg-amber-50"
          : value
            ? "border-violet-200 bg-white"
            : "border-dashed border-violet-300 bg-violet-50/60"
      }`}
    >
      {value ? (
        <svg viewBox="0 0 100 100" className="h-20 w-20" aria-label={`Грань ${value}`}>
          {pips.map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r="9.5"
              className="fill-indigo-950"
            />
          ))}
        </svg>
      ) : (
        <span className="text-3xl font-bold text-violet-300 select-none">?</span>
      )}
    </div>
  );
}

export function EntertainmentTile({
  selectedDate,
  zodiac,
  tarotDraw,
  diceRolls,
  onOpenProfileEditor,
  onDrawTarot,
  onResetTarot,
  onRollDice,
  onClearDiceDay,
}: EntertainmentTileProps) {
  const [activeTab, setActiveTab] = useState<EntertainmentTab>("horoscope");
  const [isCardAnimating, setIsCardAnimating] = useState(false);
  const [isDiceRolling, setIsDiceRolling] = useState(false);
  const [rollingPreviewValue, setRollingPreviewValue] = useState<
    1 | 2 | 3 | 4 | 5 | 6
  >(3);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(0);

  const rollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
      if (rollTimeoutRef.current) clearTimeout(rollTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const id = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (now >= cooldownUntil) clearInterval(id);
    }, 150);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  const horoscope = useMemo(() => {
    if (!zodiac) return null;
    return generateDailyHoroscope(zodiac, selectedDate);
  }, [zodiac, selectedDate]);

  const tarotCard = tarotDraw ? getTarotCardById(tarotDraw.cardId) : null;
  const remainingRedraws = tarotDraw
    ? Math.max(0, TAROT_MAX_REDRAWS_PER_DAY - tarotDraw.redrawCount)
    : TAROT_MAX_REDRAWS_PER_DAY;

  const latestRoll = diceRolls.length > 0 ? diceRolls[0] : null;
  const diceLimitReached = diceRolls.length >= DICE_MAX_ROLLS_PER_DAY;
  const cooldownActive = cooldownUntil > nowTick && cooldownUntil > Date.now();

  const handleTarotAction = (isRedraw: boolean) => {
    setIsCardAnimating(true);
    setTimeout(() => {
      onDrawTarot(selectedDate, isRedraw);
      setIsCardAnimating(false);
    }, 240);
  };

  const handleDiceAction = () => {
    if (isDiceRolling || diceLimitReached || cooldownActive) return;
    setIsDiceRolling(true);

    rollIntervalRef.current = setInterval(() => {
      setRollingPreviewValue(
        ((Math.floor(Math.random() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6)
      );
    }, 90);

    rollTimeoutRef.current = setTimeout(() => {
      if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
      onRollDice(selectedDate);
      setIsDiceRolling(false);
      const until = Date.now() + DICE_COOLDOWN_MS;
      setCooldownUntil(until);
      setNowTick(Date.now());
    }, 680);
  };

  return (
    <section
      id="entertainment-section"
      className="rounded-3xl border border-violet-200/80 bg-white shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-violet-50 via-purple-50/40 to-amber-50/60 border-b border-violet-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-xs">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Развлечения дня
                </h2>
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 border border-amber-200">
                  Развлекательный контент
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Выбранная дата:{" "}
                <span className="font-semibold text-violet-700">
                  {formatDateRu(selectedDate)}
                </span>
              </p>
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="inline-flex rounded-xl bg-white/90 p-1 border border-violet-100 text-xs font-semibold shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab("horoscope")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                activeTab === "horoscope"
                  ? "bg-violet-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-violet-700"
              }`}
            >
              <Stars className="h-3.5 w-3.5" />
              Гороскоп
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("tarot")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                activeTab === "tarot"
                  ? "bg-violet-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-violet-700"
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Таро
              {tarotDraw && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    activeTab === "tarot" ? "bg-amber-300" : "bg-violet-500"
                  }`}
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("dice")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                activeTab === "dice"
                  ? "bg-violet-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-violet-700"
              }`}
            >
              <Dices className="h-3.5 w-3.5" />
              Кубик
              {diceRolls.length > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    activeTab === "dice"
                      ? "bg-white/20 text-white"
                      : "bg-violet-100 text-violet-700"
                  }`}
                >
                  {diceRolls.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Entertainment disclaimer */}
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-amber-50/80 border border-amber-200/70 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
          <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-600" />
          <span>{ENTERTAINMENT_RULES.disclaimer}</span>
        </p>
      </div>

      {/* Tab Body */}
      <div className="p-5">
        {/* 1. HOROSCOPE & INTENTION */}
        {activeTab === "horoscope" && (
          <div className="animate-fade-up">
            {!horoscope ? (
              <div className="rounded-2xl border border-dashed border-violet-200 bg-violet-50/40 p-6 text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
                  <Stars className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Для персонального гороскопа нужна дата рождения
                  </p>
                  <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                    Укажите дату рождения в профиле — мы автоматически определим знак зодиака и покажем развлекательную установку и гороскоп для любой выбранной даты календаря.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenProfileEditor}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 transition cursor-pointer"
                >
                  Открыть настройки профиля
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Intention card */}
                <div className="rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-purple-700 p-4 sm:p-5 text-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-violet-100 mb-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <span className="text-base">{horoscope.sign.symbol}</span>
                      {horoscope.sign.name} • Стихия {horoscope.sign.element}
                    </span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium">
                      Установка дня (развлечение)
                    </span>
                  </div>
                  <p className="text-base sm:text-lg font-semibold leading-snug">
                    «{horoscope.intention}»
                  </p>
                </div>

                {/* General forecast */}
                <div className="rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-violet-800">
                      Гороскоп на {formatDateRu(selectedDate)}
                    </h3>
                    <div className="flex items-center gap-3 text-xs text-slate-600">
                      <span>
                        Число дня: <b className="text-violet-700">{horoscope.luckyNumber}</b>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        Цвет:
                        <span
                          className="inline-block h-3 w-3 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: horoscope.luckyColor.hex }}
                        />
                        <b className="text-slate-800">{horoscope.luckyColor.name}</b>
                      </span>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700">
                    {horoscope.summary}
                  </p>
                </div>

                {/* 3 aspects */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 mb-1">
                      Дела и фокус
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {horoscope.focusWork}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700 mb-1">
                      Общение
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {horoscope.focusCommunication}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                      Энергия и ритм
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {horoscope.focusEnergy}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. TAROT CARD */}
        {activeTab === "tarot" && (
          <div className="space-y-4 animate-fade-up">
            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-5 items-center">
              {/* Interactive 3D Card */}
              <div className="mx-auto w-[184px] h-[272px] tarot-perspective">
                <div
                  className={`relative h-full w-full tarot-card-inner ${
                    tarotCard && !isCardAnimating ? "is-flipped" : ""
                  }`}
                >
                  {/* Card Back */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!tarotDraw) handleTarotAction(false);
                    }}
                    disabled={Boolean(tarotDraw)}
                    className={`tarot-face absolute inset-0 rounded-2xl border-2 border-amber-300/70 bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-900 p-3 text-amber-200 shadow-lg flex flex-col items-center justify-between ${
                      !tarotDraw ? "cursor-pointer hover:scale-[1.02] transition" : ""
                    }`}
                  >
                    <div className="w-full h-full rounded-xl border border-amber-300/40 flex flex-col items-center justify-between p-3">
                      <span className="text-[10px] tracking-[0.25em] uppercase text-amber-300/80">
                        Таро дня
                      </span>
                      <div className="flex flex-col items-center gap-2">
                        <span className="text-4xl text-amber-300">✦</span>
                        <span className="text-xs font-medium text-indigo-200 text-center">
                          Нажмите, чтобы вытянуть карту
                        </span>
                      </div>
                      <span className="text-[10px] tracking-[0.2em] uppercase text-amber-300/70">
                        22 Аркана
                      </span>
                    </div>
                  </button>

                  {/* Card Front */}
                  <div
                    className="tarot-face tarot-face-front absolute inset-0 rounded-2xl p-2.5 text-white shadow-lg border border-white/25 flex flex-col justify-between"
                    style={
                      tarotCard
                        ? {
                            background: `linear-gradient(155deg, ${tarotCard.accentFrom}, ${tarotCard.accentTo})`,
                          }
                        : undefined
                    }
                  >
                    {tarotCard && tarotDraw && (
                      <div className="h-full w-full rounded-xl border border-white/35 bg-black/15 p-3 flex flex-col items-center justify-between text-center">
                        <div className="flex w-full items-center justify-between text-[11px] font-bold tracking-wider">
                          <span>{tarotCard.roman}</span>
                          <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[9px] uppercase">
                            {tarotDraw.isReversed ? "Перевёрнута" : "Прямая"}
                          </span>
                        </div>

                        <div
                          className={`my-auto flex flex-col items-center gap-2 transition-transform duration-500 ${
                            tarotDraw.isReversed ? "rotate-180" : ""
                          }`}
                        >
                          <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/45 bg-white/10 text-4xl shadow-inner">
                            {tarotCard.glyph}
                          </div>
                        </div>

                        <div>
                          <p className="text-sm font-bold leading-tight">
                            {tarotCard.name}
                          </p>
                          <p className="text-[10px] text-white/80 mt-0.5">
                            {tarotCard.archetype}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Card details & actions */}
              <div className="space-y-3">
                {!tarotDraw || !tarotCard ? (
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Карта Таро на {formatDateRu(selectedDate)}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                        Карта появится только после вашего действия. Сосредоточьтесь на вопросе дня и нажмите кнопку ниже, чтобы открыть один из 22 Старших Арканов.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTarotAction(false)}
                      disabled={isCardAnimating}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-violet-700 hover:to-indigo-700 transition cursor-pointer disabled:opacity-60"
                    >
                      <Wand2 className="h-4 w-4" />
                      Вытянуть карту дня
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 animate-fade-up">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-slate-900">
                        {tarotCard.roman}. {tarotCard.name}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          tarotDraw.isReversed
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {tarotDraw.isReversed
                          ? "Перевёрнутое положение"
                          : "Прямое положение"}
                      </span>
                      {tarotDraw.redrawCount > 0 && (
                        <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
                          Повторная карта
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {tarotCard.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>

                    <p className="text-sm leading-relaxed text-slate-700">
                      {tarotDraw.isReversed
                        ? tarotCard.reversedMeaning
                        : tarotCard.uprightMeaning}
                    </p>

                    <div className="rounded-xl bg-violet-50 border border-violet-100 px-3.5 py-2.5 text-xs text-violet-900">
                      <span className="font-bold">Совет карты: </span>
                      {tarotCard.advice}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleTarotAction(true)}
                        disabled={remainingRedraws === 0 || isCardAnimating}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3.5 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {remainingRedraws > 0
                          ? `Перетянуть карту (осталось ${remainingRedraws}/${TAROT_MAX_REDRAWS_PER_DAY})`
                          : "Лимит перетяжек на этот день исчерпан"}
                      </button>

                      <button
                        type="button"
                        onClick={() => onResetTarot(selectedDate)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Сбросить карту дня
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Explicit replay rule explanation */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
              <span className="font-bold text-slate-800">Правила повторного получения: </span>
              {ENTERTAINMENT_RULES.tarot}
            </div>
          </div>
        )}

        {/* 3. VIRTUAL DICE */}
        {activeTab === "dice" && (
          <div className="space-y-4 animate-fade-up">
            <div className="flex flex-col sm:flex-row items-center gap-5 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/60 via-white to-amber-50/40 p-5">
              <DiceFaceSvg
                value={
                  isDiceRolling
                    ? rollingPreviewValue
                    : latestRoll
                      ? latestRoll.value
                      : null
                }
                rolling={isDiceRolling}
              />

              <div className="flex-1 text-center sm:text-left space-y-2.5">
                {isDiceRolling ? (
                  <div>
                    <h3 className="text-base font-bold text-violet-900">
                      Кубик катится...
                    </h3>
                    <p className="text-xs text-slate-500">
                      Определяем случайную грань от 1 до 6
                    </p>
                  </div>
                ) : latestRoll ? (
                  <div>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-xs font-bold text-white">
                        Выпало: {latestRoll.value}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">
                        {latestRoll.title}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                      {latestRoll.message}
                    </p>
                  </div>
                ) : (
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Бросок кубика на {formatDateRu(selectedDate)}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Результат появится после нажатия. Используйте кубик как лёгкую развлекательную подсказку или способ выбрать действие.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleDiceAction}
                    disabled={isDiceRolling || diceLimitReached || cooldownActive}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-violet-700 disabled:opacity-55 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <Dices className="h-4 w-4" />
                    {isDiceRolling
                      ? "Бросаем..."
                      : diceLimitReached
                        ? `Достигнут лимит (${DICE_MAX_ROLLS_PER_DAY}/${DICE_MAX_ROLLS_PER_DAY})`
                        : cooldownActive
                          ? "Подождите секунду..."
                          : latestRoll
                            ? "Бросить ещё раз"
                            : "Бросить кубик"}
                  </button>

                  {diceRolls.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onClearDiceDay(selectedDate)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Очистить броски дня
                    </button>
                  )}

                  <span className="text-xs text-slate-500">
                    Бросков за дату: <b>{diceRolls.length}</b> / {DICE_MAX_ROLLS_PER_DAY}
                  </span>
                </div>
              </div>
            </div>

            {/* Day roll history */}
            {diceRolls.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  История бросков за {formatDateRu(selectedDate)}
                </h4>
                <div className="flex flex-wrap gap-2">
                  {diceRolls.map((roll, idx) => (
                    <div
                      key={roll.id}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                        idx === 0
                          ? "border-violet-300 bg-violet-50 text-violet-900 font-semibold"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-indigo-950 text-[11px] font-bold text-white">
                        {roll.value}
                      </span>
                      <span>{roll.title}</span>
                      <span className="text-[10px] opacity-60">
                        {new Date(roll.rolledAt).toLocaleTimeString("ru-RU", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Explicit dice replay rules */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
              <span className="font-bold text-slate-800">Правила повторного броска: </span>
              {ENTERTAINMENT_RULES.dice}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
