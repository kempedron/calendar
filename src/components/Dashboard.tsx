"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarTile } from "@/components/CalendarTile";
import { EntertainmentTile } from "@/components/EntertainmentTile";
import { HabitsTile } from "@/components/HabitsTile";
import { NewsTile } from "@/components/NewsTile";
import { ProfileBanner } from "@/components/ProfileBanner";
import { getTodayKey, validateBirthDate } from "@/lib/date";
import {
  TAROT_MAX_REDRAWS_PER_DAY,
  createDiceRoll,
  drawRandomTarotCard,
} from "@/lib/entertainment";
import {
  type AdaptationQueryHints,
  buildAdaptationQueryHints,
  rankNewsArticles,
} from "@/lib/news-ranking";
import {
  createDefaultState,
  loadPersistedState,
  savePersistedState,
} from "@/lib/storage";
import { getZodiacSign } from "@/lib/zodiac";
import type {
  DiceRollRecord,
  HabitColor,
  NewsApiResponse,
  NewsVote,
  PersistedAppState,
  RankedNewsArticle,
  RawNewsArticle,
  UserProfile,
} from "@/types";

export function Dashboard() {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedAppState>(() =>
    createDefaultState()
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);

  // Real news fetch state
  const [rawArticles, setRawArticles] = useState<RawNewsArticle[]>([]);
  const [newsLoading, setNewsLoading] = useState<boolean>(true);
  const [newsMeta, setNewsMeta] = useState<Pick<
    NewsApiResponse,
    | "provider"
    | "query"
    | "cached"
    | "fetchedAt"
    | "nextPage"
    | "adaptedQuery"
    | "fetchMode"
    | "errorCode"
    | "errorMessage"
    | "hint"
  > | null>(null);
  const [lastFetchedAdaptationSig, setLastFetchedAdaptationSig] =
    useState<string>("||");

  // Pagination & refresh cycle refs for fetching fresh batches on "Обновить"
  const refreshCycleRef = useRef<number>(0);
  const nextPageRef = useRef<string | null>(null);
  const oldestPublishedAtRef = useRef<string | null>(null);
  const providerRef = useRef<"gnews" | "newsdata">("gnews");
  const lastFetchedSigRef = useRef<string>("||");
  const hasLoadedOnceRef = useRef<boolean>(false);

  // Hydrate persisted state from localStorage safely on client mount
  useEffect(() => {
    const loaded = loadPersistedState();
    setState(loaded);
    setSelectedDate(getTodayKey());
    setHydrated(true);
  }, []);

  // Persist every state change to localStorage after initial hydration
  useEffect(() => {
    if (!hydrated) return;
    savePersistedState(state);
  }, [state, hydrated]);

  // Derived profile attributes
  const birthValidation = useMemo(
    () => validateBirthDate(state.profile.birthDate),
    [state.profile.birthDate]
  );
  const zodiac = useMemo(
    () => (birthValidation.valid ? getZodiacSign(state.profile.birthDate) : null),
    [birthValidation.valid, state.profile.birthDate]
  );

  // Adaptation hints derived from user's likes/dislikes for server query building
  const adaptationHints = useMemo(
    () => buildAdaptationQueryHints(state.profile.interests, state.newsFeedback),
    [state.profile.interests, state.newsFeedback]
  );
  const adaptationHintsRef = useRef<AdaptationQueryHints>(adaptationHints);
  adaptationHintsRef.current = adaptationHints;

  // Fetch real news from our server proxy (/api/news)
  const interestsParam = state.profile.interests.join(",");

  const fetchNews = useCallback(
    async (opts?: {
      force?: boolean;
      resetCursor?: boolean;
      overrideHints?: AdaptationQueryHints;
    }) => {
      const force = opts?.force ?? false;
      const hints = opts?.overrideHints ?? adaptationHintsRef.current;
      const adaptationChanged = hints.signature !== lastFetchedSigRef.current;
      const shouldResetCursor = opts?.resetCursor || adaptationChanged;

      setNewsLoading(true);
      try {
        const params = new URLSearchParams();
        if (interestsParam) params.set("interests", interestsParam);
        if (hints.boostedInterests.length > 0) {
          params.set("boost", hints.boostedInterests.join(","));
        }
        if (hints.mutedInterests.length > 0) {
          params.set("mute", hints.mutedInterests.join(","));
        }
        if (hints.likedTerms.length > 0) {
          params.set("likedTerms", hints.likedTerms.join(","));
        }

        if (shouldResetCursor) {
          refreshCycleRef.current = 0;
          nextPageRef.current = null;
          oldestPublishedAtRef.current = null;
        } else if (force) {
          // User clicked "Обновить" with same preferences -> fetch next fresh page / mode
          if (
            providerRef.current === "newsdata" &&
            nextPageRef.current &&
            refreshCycleRef.current < 3
          ) {
            params.set("nextPage", nextPageRef.current);
            refreshCycleRef.current += 1;
          } else {
            const nextStep = (refreshCycleRef.current + 1) % 3;
            refreshCycleRef.current = nextStep;
            if (nextStep === 1) {
              params.set("mode", "relevance");
            } else if (nextStep === 2 && oldestPublishedAtRef.current) {
              const oldestMs = new Date(oldestPublishedAtRef.current).getTime();
              if (!Number.isNaN(oldestMs)) {
                params.set("mode", "archive");
                params.set("before", new Date(oldestMs - 1000).toISOString());
              } else {
                params.set("mode", "relevance");
              }
            }
          }
        }

        if (force) {
          params.set("force", "1");
          params.set("_t", String(Date.now()));
        }

        const res = await fetch(`/api/news?${params.toString()}`, {
          cache: "no-store",
        });

        const data = (await res.json()) as NewsApiResponse;
        providerRef.current = data.provider;
        setNewsMeta({
          provider: data.provider,
          query: data.query,
          cached: data.cached,
          fetchedAt: data.fetchedAt,
          nextPage: data.nextPage,
          adaptedQuery: data.adaptedQuery,
          fetchMode: data.fetchMode,
          errorCode: data.errorCode,
          errorMessage: data.errorMessage,
          hint: data.hint,
        });

        if (data.ok && Array.isArray(data.articles)) {
          setRawArticles(data.articles);
          lastFetchedSigRef.current = hints.signature;
          setLastFetchedAdaptationSig(hints.signature);
          nextPageRef.current = data.nextPage ?? null;

          // Track oldest article timestamp for GNews chronological stepping
          let oldestIso: string | null = null;
          for (const art of data.articles) {
            if (!oldestIso || art.publishedAt < oldestIso) {
              oldestIso = art.publishedAt;
            }
          }
          oldestPublishedAtRef.current = oldestIso;
        } else {
          setRawArticles([]);
        }
      } catch (err) {
        setRawArticles([]);
        setNewsMeta({
          provider: providerRef.current,
          query: "",
          cached: false,
          fetchedAt: new Date().toISOString(),
          errorCode: "NETWORK_ERROR",
          errorMessage:
            "Не удалось выполнить запрос к серверу новостей. Проверьте подключение.",
          hint: err instanceof Error ? err.message : undefined,
        });
      } finally {
        setNewsLoading(false);
      }
    },
    [interestsParam]
  );

  useEffect(() => {
    if (!hydrated) return;
    const isInitialLoad = !hasLoadedOnceRef.current;
    hasLoadedOnceRef.current = true;
    void fetchNews({ force: !isInitialLoad, resetCursor: true });
  }, [hydrated, fetchNews]);

  // Rank & adapt articles transparently whenever raw articles, profile, or feedback change
  const { ranked: rankedArticles, adaptation } = useMemo(
    () => rankNewsArticles(rawArticles, state.profile, state.newsFeedback),
    [rawArticles, state.profile, state.newsFeedback]
  );

  // Handlers
  const handleSaveProfile = (nextProfile: UserProfile) => {
    setState((prev) => ({
      ...prev,
      profile: nextProfile,
    }));
  };

  const handleAddHabit = (
    title: string,
    color: HabitColor,
    dateKey: string
  ) => {
    const newHabit = {
      id: `hab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: dateKey,
      title,
      color,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      habits: [...prev.habits, newHabit],
    }));
  };

  const handleDeleteHabit = (habitId: string) => {
    setState((prev) => {
      const nextLogs: Record<string, string[]> = {};
      for (const [dateKey, ids] of Object.entries(prev.habitLogs)) {
        const filtered = ids.filter((id) => id !== habitId);
        if (filtered.length > 0) nextLogs[dateKey] = filtered;
      }
      return {
        ...prev,
        habits: prev.habits.filter((h) => h.id !== habitId),
        habitLogs: nextLogs,
      };
    });
  };

  const handleToggleHabitForDate = (habitId: string, dateKey: string) => {
    setState((prev) => {
      const existing = prev.habitLogs[dateKey] ?? [];
      const exists = existing.includes(habitId);
      const updated = exists
        ? existing.filter((id) => id !== habitId)
        : [...existing, habitId];

      const nextLogs = { ...prev.habitLogs };
      if (updated.length === 0) {
        delete nextLogs[dateKey];
      } else {
        nextLogs[dateKey] = updated;
      }

      return {
        ...prev,
        habitLogs: nextLogs,
      };
    });
  };

  const handleDrawTarot = (dateKey: string, isRedraw: boolean) => {
    setState((prev) => {
      const existing = prev.tarotDraws[dateKey];
      if (isRedraw && existing && existing.redrawCount >= TAROT_MAX_REDRAWS_PER_DAY) {
        return prev;
      }
      const { card, isReversed } = drawRandomTarotCard(
        isRedraw ? existing?.cardId : undefined
      );
      return {
        ...prev,
        tarotDraws: {
          ...prev.tarotDraws,
          [dateKey]: {
            date: dateKey,
            cardId: card.id,
            isReversed,
            redrawCount: isRedraw ? (existing?.redrawCount ?? 0) + 1 : 0,
            drawnAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleResetTarot = (dateKey: string) => {
    setState((prev) => {
      const nextDraws = { ...prev.tarotDraws };
      delete nextDraws[dateKey];
      return {
        ...prev,
        tarotDraws: nextDraws,
      };
    });
  };

  const handleRollDice = (dateKey: string): DiceRollRecord => {
    const roll = createDiceRoll(dateKey);
    setState((prev) => {
      const current = prev.diceRolls[dateKey] ?? [];
      return {
        ...prev,
        diceRolls: {
          ...prev.diceRolls,
          [dateKey]: [roll, ...current],
        },
      };
    });
    return roll;
  };

  const handleClearDiceDay = (dateKey: string) => {
    setState((prev) => {
      const nextRolls = { ...prev.diceRolls };
      delete nextRolls[dateKey];
      return {
        ...prev,
        diceRolls: nextRolls,
      };
    });
  };

  const handleVoteArticle = (article: RankedNewsArticle, vote: NewsVote) => {
    setState((prev) => {
      const existing = prev.newsFeedback[article.id];
      const nextFeedback = { ...prev.newsFeedback };

      // Clicking the same vote again un-votes it cleanly
      if (existing && existing.vote === vote) {
        delete nextFeedback[article.id];
      } else {
        nextFeedback[article.id] = {
          articleId: article.id,
          url: article.url,
          title: article.title,
          sourceName: article.sourceName,
          matchedInterests: article.matchedInterests,
          keywords: article.extractedKeywords,
          vote,
          updatedAt: new Date().toISOString(),
        };
      }

      return {
        ...prev,
        newsFeedback: nextFeedback,
      };
    });
  };

  const handleResetAdaptation = () => {
    setState((prev) => ({
      ...prev,
      newsFeedback: {},
    }));
    void fetchNews({
      force: true,
      resetCursor: true,
      overrideHints: {
        boostedInterests: [],
        mutedInterests: [],
        likedTerms: [],
        signature: "||",
      },
    });
  };

  const handleOpenProfileEditor = useCallback(
    (section: "profile" | "interests" | "birthdate" = "profile") => {
      setIsProfileEditorOpen(true);
      // Wait for editor DOM to mount before scrolling smoothly to the top
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const targetId =
            section === "interests" ? "profile-interests" : "profile-section";
          const targetEl =
            document.getElementById(targetId) ??
            document.getElementById("profile-section");
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
          if (section === "birthdate") {
            const birthInput = document.getElementById("profile-birthdate");
            if (birthInput instanceof HTMLInputElement) {
              setTimeout(() => birthInput.focus({ preventScroll: true }), 350);
            }
          }
        });
      });
    },
    []
  );

  if (!hydrated) {
    return (
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="h-36 rounded-3xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-6">
            <div className="h-80 rounded-3xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-72 rounded-3xl bg-white border border-slate-200 animate-pulse" />
          </div>
          <div className="lg:col-span-8 space-y-6">
            <div className="h-72 rounded-3xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-96 rounded-3xl bg-white border border-slate-200 animate-pulse" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6">
      {/* Top Profile Banner */}
      <ProfileBanner
        profile={state.profile}
        isEditorOpen={isProfileEditorOpen}
        onToggleEditor={setIsProfileEditorOpen}
        onSaveProfile={handleSaveProfile}
      />

      {/* Quick section jump bar for narrow/mobile viewports */}
      <nav
        aria-label="Навигация по разделам кабинета"
        className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
      >
        <a
          href="#calendar-section"
          className="shrink-0 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-2xs"
        >
          📅 Календарь
        </a>
        <a
          href="#habits-section"
          className="shrink-0 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-2xs"
        >
          ✅ Привычки
        </a>
        <a
          href="#entertainment-section"
          className="shrink-0 rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-violet-700 shadow-2xs"
        >
          ✨ Гороскоп и Таро
        </a>
        <a
          href="#news-section"
          className="shrink-0 rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 shadow-2xs"
        >
          📰 Новости
        </a>
      </nav>

      {/* Main Responsive Personal Cabinet Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Left Column: Calendar + Habits */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-5 sm:space-y-6">
          <CalendarTile
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            habits={state.habits}
            habitLogs={state.habitLogs}
            tarotDraws={state.tarotDraws}
          />

          <HabitsTile
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            habits={state.habits}
            habitLogs={state.habitLogs}
            onAddHabit={handleAddHabit}
            onDeleteHabit={handleDeleteHabit}
            onToggleHabitForDate={handleToggleHabitForDate}
          />
        </div>

        {/* Right Column: Entertainment + Real Adaptive News */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5 sm:space-y-6">
          <EntertainmentTile
            selectedDate={selectedDate}
            zodiac={zodiac}
            tarotDraw={state.tarotDraws[selectedDate] ?? null}
            diceRolls={state.diceRolls[selectedDate] ?? []}
            onOpenProfileEditor={() => handleOpenProfileEditor("birthdate")}
            onDrawTarot={handleDrawTarot}
            onResetTarot={handleResetTarot}
            onRollDice={handleRollDice}
            onClearDiceDay={handleClearDiceDay}
          />

          <NewsTile
            profile={state.profile}
            rankedArticles={rankedArticles}
            adaptation={adaptation}
            adaptationPendingRefresh={
              adaptationHints.signature !== lastFetchedAdaptationSig
            }
            loading={newsLoading}
            meta={newsMeta}
            onRefresh={(force) => void fetchNews({ force })}
            onVoteArticle={handleVoteArticle}
            onResetAdaptation={handleResetAdaptation}
            onOpenProfileEditor={handleOpenProfileEditor}
          />
        </div>
      </div>

      {/* Footer note */}
      <footer className="pt-2 pb-4 text-center text-xs text-slate-400">
        АстраДень
      </footer>
    </main>
  );
}
