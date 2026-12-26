"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Newspaper,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { getInterestLabel } from "@/lib/constants";
import {
  formatRelativeDateTimeRu,
  getAgeGroup,
  validateBirthDate,
} from "@/lib/date";
import type {
  AdaptationSummary,
  NewsApiResponse,
  NewsProviderId,
  NewsVote,
  RankedNewsArticle,
  UserProfile,
} from "@/types";

interface NewsTileProps {
  profile: UserProfile;
  rankedArticles: RankedNewsArticle[];
  adaptation: AdaptationSummary;
  adaptationPendingRefresh: boolean;
  loading: boolean;
  meta: Pick<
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
  > | null;
  onRefresh: (force: boolean) => void;
  onVoteArticle: (article: RankedNewsArticle, vote: NewsVote) => void;
  onResetAdaptation: () => void;
  onOpenProfileEditor: (section?: "profile" | "interests" | "birthdate") => void;
}

const PROVIDER_LABELS: Record<NewsProviderId, string> = {
  gnews: "GNews.io",
  newsdata: "NewsData.io",
};

export function NewsTile({
  profile,
  rankedArticles,
  adaptation,
  adaptationPendingRefresh,
  loading,
  meta,
  onRefresh,
  onVoteArticle,
  onResetAdaptation,
  onOpenProfileEditor,
}: NewsTileProps) {
  const [showAdaptationPanel, setShowAdaptationPanel] = useState(false);
  const [expandedArticleId, setExpandedArticleId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const birthCheck = validateBirthDate(profile.birthDate);
  const ageGroup =
    birthCheck.valid && typeof birthCheck.age === "number"
      ? getAgeGroup(birthCheck.age)
      : null;

  const totalVotes = adaptation.totalLikes + adaptation.totalDislikes;
  const activeProvider: NewsProviderId = meta?.provider ?? "gnews";

  return (
    <section
      id="news-section"
      className="rounded-3xl border border-sky-200/80 bg-white shadow-sm overflow-hidden"
    >
      {/* Tile Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-sky-50 via-white to-blue-50/50 border-b border-sky-100">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs">
              <Newspaper className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Реальные новости дня
                </h2>
                <span className="inline-flex items-center rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-800 border border-sky-200">
                  {PROVIDER_LABELS[activeProvider]} • только реальные источники
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Подборка по профилю и интересам с прозрачной адаптацией
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdaptationPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                showAdaptationPanel || totalVotes > 0
                  ? "border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Адаптация
              {totalVotes > 0 && (
                <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] leading-none text-white">
                  {totalVotes}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onRefresh(true)}
              disabled={loading}
              className={`relative inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-55 transition cursor-pointer ${
                adaptationPendingRefresh
                  ? "bg-indigo-600 hover:bg-indigo-700 ring-2 ring-indigo-300"
                  : "bg-sky-600 hover:bg-sky-700"
              }`}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              {adaptationPendingRefresh ? "Обновить по оценкам" : "Обновить"}
            </button>
          </div>
        </div>

        {/* Ranking inputs transparency strip */}
        <div className="mt-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 px-3.5 py-2.5 text-xs space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-slate-800">
              Что влияет на порядок новостей:
            </span>
            <span className="text-slate-600">
              Интересы:{" "}
              <b className="text-slate-800">
                {profile.interests.length > 0
                  ? profile.interests.map(getInterestLabel).join(", ")
                  : "не выбраны"}
              </b>{" "}
              <button
                type="button"
                onClick={() => onOpenProfileEditor("interests")}
                className="underline text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                (изменить)
              </button>
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-600">
              Профиль:{" "}
              {ageGroup ? (
                <b className="text-slate-800">
                  {ageGroup.label} ({ageGroup.newsFocusLabel})
                </b>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenProfileEditor("birthdate")}
                  className="underline text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  укажите дату рождения
                </button>
              )}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-600">
              Адаптация:{" "}
              <b className={totalVotes > 0 ? "text-indigo-700" : "text-slate-700"}>
                {totalVotes > 0
                  ? `активна (👍 ${adaptation.totalLikes} / 👎 ${adaptation.totalDislikes})`
                  : "ожидает ваших оценок"}
              </b>
            </span>
          </div>

          {meta?.query && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
              <span className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span>Запрос к {PROVIDER_LABELS[activeProvider]}:</span>
                <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200 text-slate-700 break-all">
                  {meta.query}
                </code>
                {meta.adaptedQuery && (
                  <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                    адаптирован по оценкам
                  </span>
                )}
              </span>
              {meta.fetchedAt && !meta.errorCode && (
                <span className="shrink-0">
                  Обновлено {formatRelativeDateTimeRu(meta.fetchedAt)}
                  {meta.cached
                    ? " (кэш)"
                    : meta.fetchMode === "relevance"
                      ? " (по релевантности)"
                      : meta.fetchMode === "archive"
                        ? " (предыдущие)"
                        : meta.fetchMode === "page"
                          ? " (след. страница)"
                          : " (свежий запрос)"}
                </span>
              )}
            </div>
          )}

          {adaptationPendingRefresh && !loading && !meta?.errorCode && (
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs text-indigo-900">
              <span>
                Ваши оценки изменили приоритеты тем — можно загрузить новую подборку с учётом адаптации.
              </span>
              <button
                type="button"
                onClick={() => onRefresh(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 transition cursor-pointer shrink-0"
              >
                <RefreshCw className="h-3 w-3" />
                Загрузить новую подборку
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Adaptation Inspector */}
      {showAdaptationPanel && (
        <div className="px-5 py-4 bg-indigo-50/50 border-b border-indigo-100 space-y-4 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Параметры адаптации ленты
              </h3>
              <p className="text-xs text-slate-600">
                Отметки «Интересно» и «Не интересно» изменяют веса источников, тем и ключевых слов и сразу перестраивают порядок новостей.
              </p>
            </div>

            <button
              type="button"
              onClick={onResetAdaptation}
              disabled={totalVotes === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Сбросить адаптацию
            </button>
          </div>

          {totalVotes === 0 ? (
            <div className="rounded-2xl border border-dashed border-indigo-200 bg-white/80 p-4 text-xs text-slate-600">
              Вы ещё не оценили ни одной новости. Нажмите <b>«Интересно»</b> или{" "}
              <b>«Не интересно»</b> под любой карточкой — здесь появятся рассчитанные веса источников, тем и ключевых слов.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Source weights */}
              <div className="rounded-2xl border border-indigo-100 bg-white p-3.5 space-y-2">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Веса источников
                </h4>
                {adaptation.sourceWeights.length === 0 ? (
                  <p className="text-xs text-slate-400">Пока нейтрально</p>
                ) : (
                  <ul className="space-y-1.5">
                    {adaptation.sourceWeights.slice(0, 6).map((s) => (
                      <li
                        key={s.name}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate text-slate-700 font-medium">
                          {s.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 font-bold ${
                            s.weight > 0
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {s.weight > 0 ? `+${s.weight}` : s.weight}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Topic weights */}
              <div className="rounded-2xl border border-indigo-100 bg-white p-3.5 space-y-2">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Веса тем / интересов
                </h4>
                {adaptation.interestWeights.length === 0 ? (
                  <p className="text-xs text-slate-400">Пока нейтрально</p>
                ) : (
                  <ul className="space-y-1.5">
                    {adaptation.interestWeights.slice(0, 6).map((t) => (
                      <li
                        key={t.interest}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate text-slate-700 font-medium">
                          {t.label}
                        </span>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 font-bold ${
                            t.weight > 0
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {t.weight > 0 ? `+${t.weight}` : t.weight}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Keyword weights */}
              <div className="rounded-2xl border border-indigo-100 bg-white p-3.5 space-y-2">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Ключевые слова
                </h4>
                {adaptation.keywordWeights.length === 0 ? (
                  <p className="text-xs text-slate-400">Пока нейтрально</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {adaptation.keywordWeights.map((k) => (
                      <span
                        key={k.keyword}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                          k.weight > 0
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-800 border border-rose-200"
                        }`}
                      >
                        {k.keyword}
                        <span>{k.weight > 0 ? `+${k.weight}` : k.weight}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <div className="p-4 sm:p-5">
        {/* 1. LOADING STATE */}
        {loading && (
          <div className="space-y-3" aria-busy="true" aria-label="Загрузка новостей">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/80 p-4 animate-pulse space-y-3"
              >
                <div className="flex items-center gap-2">
                  <div className="h-5 w-8 rounded-md bg-slate-200" />
                  <div className="h-4 w-28 rounded bg-slate-200" />
                  <div className="h-4 w-20 rounded bg-slate-100" />
                </div>
                <div className="h-5 w-4/5 rounded bg-slate-200" />
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="flex gap-2">
                  <div className="h-6 w-32 rounded-lg bg-slate-100" />
                  <div className="h-6 w-28 rounded-lg bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 2. ERROR / UNAVAILABLE SOURCE STATE (never fake news!) */}
        {!loading && meta?.errorCode && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 space-y-3.5"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-rose-950">
                    Источник реальных новостей сейчас недоступен
                  </h3>
                  <span className="rounded-md bg-rose-200/80 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-900">
                    {meta.errorCode}
                  </span>
                </div>
                <p className="text-sm text-rose-900">{meta.errorMessage}</p>
                {meta.hint && (
                  <p className="text-xs text-rose-800/90 leading-relaxed">
                    {meta.hint}
                  </p>
                )}
                <p className="text-[11px] font-medium text-slate-600 pt-1">
                  Мы не подменяем реальные новости вымышленными заглушками. После подключения ключа или восстановления сети лента загрузится автоматически.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-13">
              <button
                type="button"
                onClick={() => onRefresh(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Повторить запрос
              </button>
            </div>
          </div>
        )}

        {/* 3. EMPTY RESULT STATE */}
        {!loading && !meta?.errorCode && rankedArticles.length === 0 && (
          <div className="rounded-2xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center space-y-3">
            <p className="text-sm font-bold text-slate-800">
              По текущим интересам свежих новостей не нашлось
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Сервис {PROVIDER_LABELS[activeProvider]} вернул пустой список для текущего запроса. Попробуйте добавить более широкие интересы в профиле или обновить ленту позже.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => onOpenProfileEditor("interests")}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition cursor-pointer"
              >
                Изменить интересы
              </button>
              <button
                type="button"
                onClick={() => onRefresh(true)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                Проверить снова
              </button>
            </div>
          </div>
        )}

        {/* 4. POPULATED RANKED NEWS FEED */}
        {!loading && !meta?.errorCode && rankedArticles.length > 0 && (
          <div className="space-y-3.5">
            {rankedArticles.map((article) => {
              const isExpanded = expandedArticleId === article.id;
              const showImg =
                Boolean(article.imageUrl) && !failedImages[article.id];

              return (
                <article
                  key={article.id}
                  className={`rounded-2xl border p-4 transition ${
                    article.userVote === "dislike"
                      ? "border-slate-200 bg-slate-50/75 opacity-80"
                      : article.userVote === "like"
                        ? "border-emerald-200 bg-emerald-50/25 shadow-2xs"
                        : "border-slate-200/90 bg-white hover:border-sky-300 hover:shadow-xs"
                  }`}
                >
                  {/* Top metadata row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-slate-900 px-1.5 text-[11px] font-bold text-white">
                        #{article.finalRank}
                      </span>

                      {article.rankShift > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          <ArrowUp className="h-3 w-3" />+{article.rankShift}{" "}
                          от адаптации
                        </span>
                      )}
                      {article.rankShift < 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                          <ArrowDown className="h-3 w-3" />
                          {article.rankShift} от адаптации
                        </span>
                      )}

                      <span className="font-semibold text-sky-800 bg-sky-50 border border-sky-100 rounded-md px-2 py-0.5">
                        {article.sourceName}
                      </span>
                      <span className="text-slate-400">
                        {formatRelativeDateTimeRu(article.publishedAt)}
                      </span>
                    </div>

                    <span
                      className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
                      title={`Базовый балл: ${article.baseScore}, адаптация: ${article.adaptationDelta}`}
                    >
                      Релевантность: {article.totalScore}
                    </span>
                  </div>

                  {/* Body + optional thumbnail */}
                  <div className="flex flex-col sm:flex-row gap-3.5">
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-start gap-1.5 text-base font-bold leading-snug text-slate-900 hover:text-sky-700 transition"
                      >
                        <span>{article.title}</span>
                        <ExternalLink className="h-4 w-4 mt-0.5 shrink-0 text-slate-400 group-hover:text-sky-600" />
                      </a>

                      {article.description && (
                        <p className="text-xs sm:text-sm leading-relaxed text-slate-600 line-clamp-3">
                          {article.description}
                        </p>
                      )}
                    </div>

                    {showImg && article.imageUrl && (
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 block sm:w-32 h-36 sm:h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={article.imageUrl}
                          alt={article.title}
                          loading="lazy"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [article.id]: true,
                            }))
                          }
                          className="h-full w-full object-cover"
                        />
                      </a>
                    )}
                  </div>

                  {/* Why selected (Score factors) */}
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-500 mr-0.5">
                        Почему в подборке:
                      </span>
                      {article.factors.slice(0, 4).map((factor, fIdx) => (
                        <span
                          key={`${factor.category}-${fIdx}`}
                          title={factor.detail}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                            factor.delta < 0
                              ? "bg-rose-50 text-rose-700 border border-rose-200/80"
                              : factor.category.startsWith("adaptation") ||
                                  factor.category === "user_vote"
                                ? "bg-indigo-50 text-indigo-800 border border-indigo-200/80"
                                : factor.category === "profile"
                                  ? "bg-violet-50 text-violet-800 border border-violet-200/80"
                                  : "bg-sky-50 text-sky-800 border border-sky-200/80"
                          }`}
                        >
                          <span>{factor.label}</span>
                          <span className="font-bold">
                            {factor.delta > 0 ? `+${factor.delta}` : factor.delta}
                          </span>
                        </span>
                      ))}
                    </div>

                    {/* Footer controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onVoteArticle(article, "like")}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            article.userVote === "like"
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                              : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                          Интересно
                        </button>

                        <button
                          type="button"
                          onClick={() => onVoteArticle(article, "dislike")}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            article.userVote === "dislike"
                              ? "border-rose-600 bg-rose-600 text-white shadow-2xs"
                              : "border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
                          }`}
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                          Не интересно
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedArticleId(isExpanded ? null : article.id)
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-700 transition cursor-pointer"
                        >
                          <span>Разбор ранжирования</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900"
                        >
                          Читать источник
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>

                    {/* Expanded full scoring breakdown */}
                    {isExpanded && (
                      <div className="mt-2 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-2 animate-fade-up">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 border-b border-slate-200/70 pb-1.5">
                          <span>
                            Базовая позиция: <b>#{article.baseRank}</b> → Итоговая:{" "}
                            <b>#{article.finalRank}</b>
                          </span>
                          <span>
                            База: <b>{article.baseScore}</b> | Адаптация:{" "}
                            <b>
                              {article.adaptationDelta > 0
                                ? `+${article.adaptationDelta}`
                                : article.adaptationDelta}
                            </b>{" "}
                            | Итого: <b>{article.totalScore}</b>
                          </span>
                        </div>
                        <ul className="space-y-1">
                          {article.factors.map((f, idx) => (
                            <li
                              key={idx}
                              className="flex items-start justify-between gap-3"
                            >
                              <div>
                                <span className="font-semibold text-slate-800">
                                  {f.label}:{" "}
                                </span>
                                <span className="text-slate-600">{f.detail}</span>
                              </div>
                              <span
                                className={`shrink-0 font-bold ${
                                  f.delta >= 0
                                    ? "text-emerald-700"
                                    : "text-rose-700"
                                }`}
                              >
                                {f.delta > 0 ? `+${f.delta}` : f.delta}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
