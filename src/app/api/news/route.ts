import { NextRequest, NextResponse } from "next/server";
import { INTEREST_PRESETS } from "@/lib/constants";
import { hashString } from "@/lib/entertainment";
import type { NewsApiResponse, NewsProviderId, RawNewsArticle } from "@/types";

export const dynamic = "force-dynamic";

interface CacheEntry {
  articles: RawNewsArticle[];
  query: string;
  provider: NewsProviderId;
  fetchedAt: string;
  nextPage?: string | null;
  adaptedQuery: boolean;
  fetchMode: NonNullable<NewsApiResponse["fetchMode"]>;
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const UPSTREAM_TIMEOUT_MS = 8_500; // Fits safely inside Vercel Hobby 10s function limit
const QUOTA_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour cooldown for daily-quota exhausted key
const BURST_COOLDOWN_MS = 5 * 1000; // 5s cooldown for per-second 429 throttle
const newsCache = new Map<string, CacheEntry>();
const keyCooldownUntil = new Map<string, number>();

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

function sanitizeTerm(raw: string): string {
  return raw
    .replace(/["'()[\]{}<>\\|&!^~*?:/;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseListParam(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

interface QueryBuildOptions {
  interests: string[];
  boostedInterests: string[];
  mutedInterests: string[];
  likedTerms: string[];
  maxLength: number;
}

function buildSearchQuery({
  interests,
  boostedInterests,
  mutedInterests,
  likedTerms,
  maxLength,
}: QueryBuildOptions): { query: string; adaptedQuery: boolean } {
  const boostedSet = new Set(boostedInterests);
  const mutedSet = new Set(mutedInterests);

  // Prioritize boosted interests first, then neutral interests; drop muted interests
  // whenever we still have non-muted interests or liked terms to query.
  const boostedList = interests.filter((i) => boostedSet.has(i));
  const neutralList = interests.filter(
    (i) => !boostedSet.has(i) && !mutedSet.has(i)
  );
  const activeInterests =
    boostedList.length > 0 || neutralList.length > 0
      ? [...boostedList, ...neutralList]
      : likedTerms.length > 0
        ? []
        : interests;

  const adaptedQuery =
    boostedList.length > 0 ||
    (mutedSet.size > 0 && activeInterests.length < interests.length) ||
    likedTerms.length > 0;

  const uniqueTerms: string[] = [];
  const seen = new Set<string>();

  const pushTerm = (rawTerm: string) => {
    const clean = sanitizeTerm(rawTerm);
    if (!clean) return;
    const lower = clean.toLowerCase();
    if (seen.has(lower)) return;
    seen.add(lower);
    uniqueTerms.push(clean.includes(" ") ? `"${clean}"` : clean);
  };

  // Round-robin pass 1: ensure every active interest (boosted first) gets its primary term
  for (const interest of activeInterests) {
    const preset = INTEREST_PRESETS.find((p) => p.id === interest);
    const primary = preset ? preset.queryTerms[0] : interest;
    pushTerm(primary);
  }

  // Add top liked keywords from articles marked "Интересно"
  for (const term of likedTerms.slice(0, 2)) {
    pushTerm(term);
  }

  // Pass 2: add secondary terms (prioritizing boosted interests) while space remains
  for (const interest of activeInterests) {
    const preset = INTEREST_PRESETS.find((p) => p.id === interest);
    if (!preset) continue;
    const extraCount = boostedSet.has(interest) ? 3 : 2;
    for (const term of preset.queryTerms.slice(1, extraCount)) {
      pushTerm(term);
    }
  }

  let query = "";
  for (const term of uniqueTerms) {
    const next = query ? `${query} OR ${term}` : term;
    if (next.length > maxLength) continue;
    query = next;
  }

  return { query, adaptedQuery };
}

function getConfiguredGNewsKeys(): string[] {
  const raw = [
    process.env.GNEWS_API_KEY,
    process.env.GNEWS_API_KEY2,
    process.env.GNEWS_API_KEY3,
    process.env.GNEWS_API_KEY_2,
    process.env.GNEWS_API_KEY_3,
  ];
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const trimmed = item?.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    keys.push(trimmed);
  }
  return keys;
}

function orderAvailableKeys(keys: string[]): string[] {
  const now = Date.now();
  const ready: string[] = [];
  const cooling: Array<{ key: string; until: number }> = [];

  for (const key of keys) {
    const until = keyCooldownUntil.get(key) ?? 0;
    if (until <= now) {
      ready.push(key);
    } else {
      cooling.push({ key, until });
    }
  }

  // Try non-cooled keys first; if all are cooled, try those closest to expiry
  cooling.sort((a, b) => a.until - b.until);
  return [...ready, ...cooling.map((c) => c.key)];
}

function resolveProviderAndKeys(): {
  provider: NewsProviderId;
  apiKeys: string[];
} {
  const envProvider = process.env.NEWS_PROVIDER?.trim().toLowerCase();
  const gnewsKeys = getConfiguredGNewsKeys();
  const newsdataKey = process.env.NEWSDATA_API_KEY?.trim();

  if (envProvider === "newsdata") {
    return { provider: "newsdata", apiKeys: newsdataKey ? [newsdataKey] : [] };
  }
  if (envProvider === "gnews") {
    return { provider: "gnews", apiKeys: gnewsKeys };
  }

  if (gnewsKeys.length > 0) return { provider: "gnews", apiKeys: gnewsKeys };
  if (newsdataKey) return { provider: "newsdata", apiKeys: [newsdataKey] };

  return { provider: "gnews", apiKeys: [] };
}

function dedupeArticles(articles: RawNewsArticle[]): RawNewsArticle[] {
  const seen = new Set<string>();
  const result: RawNewsArticle[] = [];
  for (const article of articles) {
    const key = article.url.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(article);
  }
  return result;
}

/** GNews strictly requires YYYY-MM-DDThh:mm:ssZ without milliseconds */
function formatGNewsIso(rawIso: string | null): string | null {
  if (!rawIso) return null;
  const dt = new Date(rawIso);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().replace(/\.\d{3}Z$/, "Z");
}

interface GNewsArticlePayload {
  title?: string;
  description?: string;
  url?: string;
  image?: string | null;
  publishedAt?: string;
  source?: { name?: string; url?: string };
}

interface GNewsPayload {
  articles?: GNewsArticlePayload[];
  errors?: string[] | Record<string, string>;
}

type ProviderFetchResult =
  | {
      ok: true;
      articles: RawNewsArticle[];
      query: string;
      adaptedQuery: boolean;
      nextPage?: string | null;
      fetchMode: NonNullable<NewsApiResponse["fetchMode"]>;
    }
  | {
      ok: false;
      status: number;
      errorCode: NewsApiResponse["errorCode"];
      errorMessage: string;
      hint?: string;
      query: string;
    };

async function callGNewsEndpoint(
  apiKey: string,
  query: string,
  sortby: "publishedAt" | "relevance",
  toIso: string | null
): Promise<
  | { ok: true; articles: RawNewsArticle[] }
  | {
      ok: false;
      status: number;
      errorCode: NewsApiResponse["errorCode"];
      errorMessage: string;
      hint?: string;
      failoverEligible?: boolean;
      cooldownMs?: number;
    }
> {
  const endpoint = query
    ? "https://gnews.io/api/v4/search"
    : "https://gnews.io/api/v4/top-headlines";

  const params = new URLSearchParams({
    lang: "ru",
    max: "10",
    apikey: apiKey,
  });

  if (query) {
    params.set("q", query);
    params.set("sortby", sortby);
    if (toIso) {
      params.set("to", toIso);
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const res = await fetch(`${endpoint}?${params.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    const data = (await res.json().catch(() => ({}))) as GNewsPayload;

    if (!res.ok) {
      const apiErrText = Array.isArray(data.errors)
        ? data.errors.join("; ")
        : data.errors && typeof data.errors === "object"
          ? Object.values(data.errors).join("; ")
          : `HTTP ${res.status}`;

      if (res.status === 401 || res.status === 403) {
        const isQuota = /limit|quota|requests|exceeded|daily/i.test(apiErrText);
        return {
          ok: false,
          status: isQuota ? 429 : 401,
          errorCode: isQuota ? "RATE_LIMITED" : "INVALID_API_KEY",
          errorMessage: isQuota
            ? "Исчерпан суточный лимит запросов GNews.io."
            : "GNews.io отклонил API-ключ. Проверьте правильность GNEWS_API_KEY.",
          hint: apiErrText,
          failoverEligible: true,
          cooldownMs: QUOTA_COOLDOWN_MS,
        };
      }

      if (res.status === 429) {
        const isDailyQuota = /daily|quota|100/i.test(apiErrText);
        return {
          ok: false,
          status: 429,
          errorCode: "RATE_LIMITED",
          errorMessage:
            "Слишком много запросов к GNews.io. Попробуйте через пару секунд.",
          hint: apiErrText,
          failoverEligible: true,
          cooldownMs: isDailyQuota ? QUOTA_COOLDOWN_MS : BURST_COOLDOWN_MS,
        };
      }

      return {
        ok: false,
        status: 502,
        errorCode: "UPSTREAM_ERROR",
        errorMessage: `Источник новостей GNews.io вернул ошибку (${res.status}).`,
        hint: apiErrText,
      };
    }

    const rawList = Array.isArray(data.articles) ? data.articles : [];
    const articles: RawNewsArticle[] = rawList
      .filter((a) => Boolean(a.title && a.url))
      .map((a) => {
        const url = a.url!.trim();
        return {
          id: `gnews_${hashString(url).toString(36)}`,
          title: a.title!.trim(),
          description: (a.description ?? "").trim(),
          url,
          imageUrl: a.image ?? null,
          sourceName: a.source?.name?.trim() || "GNews",
          sourceUrl: a.source?.url ?? null,
          publishedAt: a.publishedAt ?? new Date().toISOString(),
          provider: "gnews",
        };
      });

    return { ok: true, articles: dedupeArticles(articles) };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      status: 503,
      errorCode: "NETWORK_ERROR",
      errorMessage: isAbort
        ? "Превышено время ожидания ответа от GNews.io."
        : "Не удалось подключиться к серверу GNews.io. Проверьте интернет-соединение.",
      hint: err instanceof Error ? err.message : undefined,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchFromGNewsWithFailover(
  apiKeys: string[],
  options: Omit<QueryBuildOptions, "maxLength"> & {
    mode: "latest" | "relevance" | "archive";
    before: string | null;
  }
): Promise<ProviderFetchResult> {
  const { query, adaptedQuery } = buildSearchQuery({
    ...options,
    maxLength: 180,
  });

  const toIso = options.mode === "archive" ? formatGNewsIso(options.before) : null;
  const sortby: "publishedAt" | "relevance" =
    options.mode === "relevance" ? "relevance" : "publishedAt";

  const orderedKeys = orderAvailableKeys(apiKeys);
  let lastError: ProviderFetchResult | null = null;

  for (const apiKey of orderedKeys) {
    const first = await callGNewsEndpoint(apiKey, query, sortby, toIso);

    if (!first.ok) {
      if (first.failoverEligible) {
        keyCooldownUntil.set(
          apiKey,
          Date.now() + (first.cooldownMs ?? QUOTA_COOLDOWN_MS)
        );
        lastError = {
          ok: false,
          status: first.status,
          errorCode: first.errorCode,
          errorMessage: first.errorMessage,
          hint: first.hint,
          query,
        };
        continue;
      }
      return {
        ok: false,
        status: first.status,
        errorCode: first.errorCode,
        errorMessage: first.errorMessage,
        hint: first.hint,
        query,
      };
    }

    // Clear cooldown on successful call
    keyCooldownUntil.delete(apiKey);

    // If archive window yielded empty list, fall back gracefully to relevance mode
    if (toIso && first.articles.length === 0) {
      const fallback = await callGNewsEndpoint(apiKey, query, "relevance", null);
      if (!fallback.ok) {
        if (fallback.failoverEligible) {
          keyCooldownUntil.set(
            apiKey,
            Date.now() + (fallback.cooldownMs ?? QUOTA_COOLDOWN_MS)
          );
          lastError = {
            ok: false,
            status: fallback.status,
            errorCode: fallback.errorCode,
            errorMessage: fallback.errorMessage,
            hint: fallback.hint,
            query,
          };
          continue;
        }
        return {
          ok: false,
          status: fallback.status,
          errorCode: fallback.errorCode,
          errorMessage: fallback.errorMessage,
          hint: fallback.hint,
          query,
        };
      }
      return {
        ok: true,
        articles: fallback.articles,
        query,
        adaptedQuery,
        nextPage: null,
        fetchMode: "relevance",
      };
    }

    return {
      ok: true,
      articles: first.articles,
      query,
      adaptedQuery,
      nextPage: null,
      fetchMode: toIso
        ? "archive"
        : options.mode === "relevance"
          ? "relevance"
          : "latest",
    };
  }

  return (
    lastError ?? {
      ok: false,
      status: 429,
      errorCode: "RATE_LIMITED",
      errorMessage:
        "Исчерпаны лимиты на всех настроенных ключах GNews.io. Попробуйте позже.",
      query,
    }
  );
}

interface NewsDataArticlePayload {
  article_id?: string;
  title?: string;
  description?: string | null;
  link?: string;
  image_url?: string | null;
  source_name?: string | null;
  source_id?: string | null;
  source_url?: string | null;
  pubDate?: string | null;
}

interface NewsDataPayload {
  status?: string;
  nextPage?: string | null;
  results?: NewsDataArticlePayload[] | { message?: string; code?: string };
}

function parseNewsDataDate(pubDate?: string | null): string {
  if (!pubDate) return new Date().toISOString();
  const isoCandidate = pubDate.includes("T")
    ? pubDate
    : `${pubDate.replace(" ", "T")}Z`;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

async function fetchFromNewsData(
  apiKey: string,
  options: Omit<QueryBuildOptions, "maxLength"> & { nextPage: string | null }
): Promise<ProviderFetchResult> {
  const { query, adaptedQuery } = buildSearchQuery({
    ...options,
    maxLength: 95,
  });

  const params = new URLSearchParams({
    apikey: apiKey,
    language: "ru",
  });
  if (query) {
    params.set("q", query);
  }
  if (options.nextPage) {
    params.set("page", options.nextPage);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const res = await fetch(
      `https://newsdata.io/api/1/latest?${params.toString()}`,
      {
        signal: controller.signal,
        cache: "no-store",
        headers: { Accept: "application/json" },
      }
    );

    const data = (await res.json().catch(() => ({}))) as NewsDataPayload;

    if (!res.ok || data.status === "error") {
      const errObj =
        !Array.isArray(data.results) && data.results ? data.results : {};
      const detail = errObj.message || `HTTP ${res.status}`;

      if (
        res.status === 401 ||
        res.status === 403 ||
        errObj.code === "Unauthorized"
      ) {
        return {
          ok: false,
          status: 401,
          errorCode: "INVALID_API_KEY",
          errorMessage:
            "NewsData.io отклонил API-ключ. Проверьте NEWSDATA_API_KEY.",
          hint: detail,
          query,
        };
      }

      if (res.status === 429 || errObj.code === "RateLimitExceeded") {
        return {
          ok: false,
          status: 429,
          errorCode: "RATE_LIMITED",
          errorMessage:
            "Превышен лимит запросов к NewsData.io. Повторите попытку позже.",
          hint: detail,
          query,
        };
      }

      return {
        ok: false,
        status: 502,
        errorCode: "UPSTREAM_ERROR",
        errorMessage: `Источник новостей NewsData.io вернул ошибку (${res.status}).`,
        hint: detail,
        query,
      };
    }

    const rawList = Array.isArray(data.results) ? data.results : [];
    const articles: RawNewsArticle[] = rawList
      .filter((a) => Boolean(a.title && a.link))
      .map((a) => {
        const url = a.link!.trim();
        return {
          id: `newsdata_${hashString(url).toString(36)}`,
          title: a.title!.trim(),
          description: (a.description ?? "").trim(),
          url,
          imageUrl: a.image_url ?? null,
          sourceName:
            a.source_name?.trim() || a.source_id?.trim() || "NewsData",
          sourceUrl: a.source_url ?? null,
          publishedAt: parseNewsDataDate(a.pubDate),
          provider: "newsdata",
        };
      });

    return {
      ok: true,
      articles: dedupeArticles(articles),
      query,
      adaptedQuery,
      nextPage: typeof data.nextPage === "string" ? data.nextPage : null,
      fetchMode: options.nextPage ? "page" : "latest",
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      status: 503,
      errorCode: "NETWORK_ERROR",
      errorMessage: isAbort
        ? "Превышено время ожидания ответа от NewsData.io."
        : "Не удалось подключиться к серверу NewsData.io. Проверьте интернет-соединение.",
      hint: err instanceof Error ? err.message : undefined,
      query,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const interests = parseListParam(searchParams.get("interests"));
  const boostedInterests = parseListParam(searchParams.get("boost"));
  const mutedInterests = parseListParam(searchParams.get("mute"));
  const likedTerms = parseListParam(searchParams.get("likedTerms"));
  const forceRefresh = searchParams.get("force") === "1";
  const rawMode = searchParams.get("mode");
  const mode: "latest" | "relevance" | "archive" =
    rawMode === "relevance" || rawMode === "archive" ? rawMode : "latest";
  const before = searchParams.get("before");
  const nextPage = searchParams.get("nextPage");

  const { provider, apiKeys } = resolveProviderAndKeys();

  if (apiKeys.length === 0) {
    const preview = buildSearchQuery({
      interests,
      boostedInterests,
      mutedInterests,
      likedTerms,
      maxLength: provider === "newsdata" ? 95 : 180,
    });
    const payload: NewsApiResponse = {
      ok: false,
      provider,
      query: preview.query,
      cached: false,
      fetchedAt: new Date().toISOString(),
      articles: [],
      adaptedQuery: preview.adaptedQuery,
      errorCode: "MISSING_API_KEY",
      errorMessage:
        "Источник реальных новостей не подключён: не указан API-ключ (GNEWS_API_KEY или NEWSDATA_API_KEY).",
      hint:
        "Добавьте GNEWS_API_KEY (и при необходимости резервные GNEWS_API_KEY2, GNEWS_API_KEY3) или NEWSDATA_API_KEY в переменные окружения сервера (.env.local или настройки хостинга) и перезапустите приложение.",
    };
    return NextResponse.json(payload, { status: 503, headers: NO_STORE_HEADERS });
  }

  const cacheSignature = [
    provider,
    interests.map((i) => i.toLowerCase()).sort().join("|"),
    boostedInterests.join(","),
    mutedInterests.join(","),
    likedTerms.join(","),
    mode,
    before ?? "",
    nextPage ?? "",
  ].join("::");

  if (!forceRefresh) {
    const cached = newsCache.get(cacheSignature);
    if (cached && cached.expiresAt > Date.now()) {
      const payload: NewsApiResponse = {
        ok: true,
        provider: cached.provider,
        query: cached.query,
        cached: true,
        fetchedAt: cached.fetchedAt,
        articles: cached.articles,
        nextPage: cached.nextPage ?? null,
        adaptedQuery: cached.adaptedQuery,
        fetchMode: cached.fetchMode,
      };
      return NextResponse.json(payload, { headers: NO_STORE_HEADERS });
    }
  }

  const result =
    provider === "newsdata"
      ? await fetchFromNewsData(apiKeys[0], {
          interests,
          boostedInterests,
          mutedInterests,
          likedTerms,
          nextPage,
        })
      : await fetchFromGNewsWithFailover(apiKeys, {
          interests,
          boostedInterests,
          mutedInterests,
          likedTerms,
          mode,
          before,
        });

  if (!result.ok) {
    const payload: NewsApiResponse = {
      ok: false,
      provider,
      query: result.query,
      cached: false,
      fetchedAt: new Date().toISOString(),
      articles: [],
      errorCode: result.errorCode,
      errorMessage: result.errorMessage,
      hint: result.hint,
    };
    return NextResponse.json(payload, {
      status: result.status,
      headers: NO_STORE_HEADERS,
    });
  }

  const fetchedAt = new Date().toISOString();
  newsCache.set(cacheSignature, {
    articles: result.articles,
    query: result.query,
    provider,
    fetchedAt,
    nextPage: result.nextPage ?? null,
    adaptedQuery: result.adaptedQuery,
    fetchMode: result.fetchMode,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  if (newsCache.size > 100) {
    const firstKey = newsCache.keys().next().value;
    if (firstKey) newsCache.delete(firstKey);
  }

  const payload: NewsApiResponse = {
    ok: true,
    provider,
    query: result.query,
    cached: false,
    fetchedAt,
    articles: result.articles,
    nextPage: result.nextPage ?? null,
    adaptedQuery: result.adaptedQuery,
    fetchMode: result.fetchMode,
  };
  return NextResponse.json(payload, { headers: NO_STORE_HEADERS });
}
