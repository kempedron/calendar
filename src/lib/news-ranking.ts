import { INTEREST_PRESETS, getInterestLabel } from "@/lib/constants";
import { getAgeGroup, validateBirthDate } from "@/lib/date";
import type {
  AdaptationSummary,
  NewsFeedbackItem,
  RankedNewsArticle,
  RawNewsArticle,
  ScoreFactor,
  UserProfile,
} from "@/types";

const RU_STOP_WORDS = new Set([
  "что",
  "как",
  "для",
  "это",
  "или",
  "при",
  "над",
  "под",
  "про",
  "без",
  "его",
  "она",
  "они",
  "оно",
  "так",
  "уже",
  "еще",
  "ещё",
  "все",
  "всё",
  "где",
  "чем",
  "кто",
  "был",
  "была",
  "были",
  "быть",
  "стали",
  "стал",
  "стала",
  "после",
  "перед",
  "между",
  "через",
  "может",
  "могут",
  "будет",
  "будут",
  "также",
  "более",
  "менее",
  "только",
  "очень",
  "сейчас",
  "сегодня",
  "вчера",
  "завтра",
  "года",
  "году",
  "лет",
  "время",
  "нового",
  "новый",
  "новая",
  "новые",
  "россии",
  "россия",
  "мира",
  "мире",
  "страны",
  "этого",
  "этой",
  "этих",
  "своих",
  "свой",
  "своей",
  "из-за",
  "чтобы",
  "когда",
  "которые",
  "который",
  "которая",
  "сообщает",
  "рассказал",
  "рассказали",
  "заявил",
  "заявили",
  "назвали",
  "назвал",
  "стало",
  "известно",
  "news",
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
]);

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/ё/g, "е");
}

/** Extract meaningful keywords from Russian/English title + description */
export function extractKeywords(title: string, description: string): string[] {
  const combined = normalizeText(`${title} ${description}`);
  const tokens = combined.match(/[a-zа-я0-9]{4,}/g) ?? [];
  const counts = new Map<string, number>();

  for (const token of tokens) {
    if (RU_STOP_WORDS.has(token)) continue;
    if (/^\d+$/.test(token)) continue;
    // Simple stem prefix (first 6 chars for Russian words >= 7 chars) to group word forms
    const stem = token.length >= 7 ? token.slice(0, 6) : token;
    counts.set(stem, (counts.get(stem) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word]) => word);
}

/** Match an article against user's chosen interests (presets and custom strings) */
export function matchArticleInterests(
  article: RawNewsArticle,
  userInterests: string[]
): Array<{ interest: string; inTitle: boolean; inDesc: boolean }> {
  const titleNorm = normalizeText(article.title);
  const descNorm = normalizeText(article.description);
  const matches: Array<{ interest: string; inTitle: boolean; inDesc: boolean }> = [];

  for (const interest of userInterests) {
    const preset = INTEREST_PRESETS.find((p) => p.id === interest);
    const terms = preset
      ? preset.matchKeywords.map(normalizeText)
      : normalizeText(interest)
          .split(/[\s,]+/)
          .filter((w) => w.length >= 3)
          .map((w) => (w.length >= 6 ? w.slice(0, 5) : w));

    if (terms.length === 0) continue;

    const inTitle = terms.some((kw) => titleNorm.includes(kw));
    const inDesc = terms.some((kw) => descNorm.includes(kw));

    if (inTitle || inDesc) {
      matches.push({ interest, inTitle, inDesc });
    }
  }

  return matches;
}

export function computeAdaptationSummary(
  feedbackMap: Record<string, NewsFeedbackItem>
): AdaptationSummary {
  const items = Object.values(feedbackMap);
  const sourceScores = new Map<string, number>();
  const interestScores = new Map<string, number>();
  const keywordScores = new Map<string, number>();

  let totalLikes = 0;
  let totalDislikes = 0;

  for (const item of items) {
    const isLike = item.vote === "like";
    if (isLike) totalLikes += 1;
    else totalDislikes += 1;

    // Source weight
    const srcDelta = isLike ? 16 : -22;
    sourceScores.set(
      item.sourceName,
      (sourceScores.get(item.sourceName) ?? 0) + srcDelta
    );

    // Matched interests weight
    const topicDelta = isLike ? 14 : -18;
    for (const interest of item.matchedInterests) {
      interestScores.set(
        interest,
        (interestScores.get(interest) ?? 0) + topicDelta
      );
    }

    // Keyword weight
    const kwDelta = isLike ? 5 : -7;
    for (const kw of item.keywords.slice(0, 5)) {
      keywordScores.set(kw, (keywordScores.get(kw) ?? 0) + kwDelta);
    }
  }

  const clamp = (val: number, min: number, max: number) =>
    Math.max(min, Math.min(max, val));

  const sourceWeights = Array.from(sourceScores.entries())
    .map(([name, weight]) => ({ name, weight: clamp(weight, -45, 35) }))
    .filter((entry) => entry.weight !== 0)
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  const interestWeights = Array.from(interestScores.entries())
    .map(([interest, weight]) => ({
      interest,
      label: getInterestLabel(interest),
      weight: clamp(weight, -40, 35),
    }))
    .filter((entry) => entry.weight !== 0)
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  const keywordWeights = Array.from(keywordScores.entries())
    .map(([keyword, weight]) => ({ keyword, weight: clamp(weight, -20, 18) }))
    .filter((entry) => Math.abs(entry.weight) >= 5)
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 12);

  return {
    totalLikes,
    totalDislikes,
    sourceWeights,
    interestWeights,
    keywordWeights,
  };
}

export interface AdaptationQueryHints {
  boostedInterests: string[];
  mutedInterests: string[];
  likedTerms: string[];
  signature: string;
}

/**
 * Extracts full searchable words from liked article titles (without stemming)
 * plus boosted/muted interests so /api/news can fetch genuinely adapted articles.
 */
export function buildAdaptationQueryHints(
  userInterests: string[],
  feedbackMap: Record<string, NewsFeedbackItem>
): AdaptationQueryHints {
  const summary = computeAdaptationSummary(feedbackMap);
  const interestSet = new Set(userInterests);

  const boostedInterests = summary.interestWeights
    .filter((t) => t.weight > 0 && interestSet.has(t.interest))
    .sort((a, b) => b.weight - a.weight)
    .map((t) => t.interest);

  const mutedInterests = summary.interestWeights
    .filter((t) => t.weight < 0 && interestSet.has(t.interest))
    .sort((a, b) => a.weight - b.weight)
    .map((t) => t.interest);

  // Count full meaningful words from liked vs disliked titles
  const wordScores = new Map<string, number>();
  for (const item of Object.values(feedbackMap)) {
    const words = normalizeText(item.title).match(/[a-zа-я]{5,}/g) ?? [];
    const uniqueInTitle = new Set(words);
    const delta = item.vote === "like" ? 2 : -3;
    for (const w of uniqueInTitle) {
      if (RU_STOP_WORDS.has(w)) continue;
      wordScores.set(w, (wordScores.get(w) ?? 0) + delta);
    }
  }

  const likedTerms = Array.from(wordScores.entries())
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word]) => word);

  const signature = [
    boostedInterests.join(","),
    mutedInterests.join(","),
    likedTerms.join(","),
  ].join("|");

  return {
    boostedInterests,
    mutedInterests,
    likedTerms,
    signature,
  };
}

/**
 * Ranks real articles using:
 * 1) Base score: matched user interests + age group profile signal + publication freshness
 * 2) Adaptation delta: learned source/topic/keyword weights + direct vote adjustment
 * Returns transparent per-article factors and rankShift compared to base order.
 */
export function rankNewsArticles(
  articles: RawNewsArticle[],
  profile: UserProfile,
  feedbackMap: Record<string, NewsFeedbackItem>
): { ranked: RankedNewsArticle[]; adaptation: AdaptationSummary } {
  const adaptation = computeAdaptationSummary(feedbackMap);
  const sourceWeightMap = new Map(
    adaptation.sourceWeights.map((s) => [s.name, s.weight])
  );
  const interestWeightMap = new Map(
    adaptation.interestWeights.map((t) => [t.interest, t.weight])
  );
  const keywordWeightMap = new Map(
    adaptation.keywordWeights.map((k) => [k.keyword, k.weight])
  );

  const birthCheck = validateBirthDate(profile.birthDate);
  const ageGroup =
    birthCheck.valid && typeof birthCheck.age === "number"
      ? getAgeGroup(birthCheck.age)
      : null;

  const nowMs = Date.now();

  const drafts = articles.map((article) => {
    const factors: ScoreFactor[] = [];
    const interestMatches = matchArticleInterests(article, profile.interests);
    const matchedInterests = interestMatches.map((m) => m.interest);
    const extractedKeywords = extractKeywords(article.title, article.description);

    // 1. Interest matches
    let interestScore = 0;
    for (const m of interestMatches) {
      const pts = m.inTitle ? 30 : 16;
      interestScore += pts;
      factors.push({
        category: "interest",
        label: `Интерес: ${getInterestLabel(m.interest)}`,
        detail: m.inTitle
          ? "Прямое совпадение с вашим интересом в заголовке"
          : "Упоминание темы в описании новости",
        delta: pts,
      });
    }
    if (interestMatches.length === 0 && profile.interests.length > 0) {
      factors.push({
        category: "interest",
        label: "Поисковая выдача по интересам",
        detail: "Статья возвращена новостным API по запросу ваших интересов",
        delta: 8,
      });
      interestScore += 8;
    }

    // 2. Profile age-group contextual relevance
    let profileScore = 0;
    if (ageGroup) {
      const combined = normalizeText(`${article.title} ${article.description}`);
      const matchedAgeKw = ageGroup.keywords.find((kw) =>
        combined.includes(normalizeText(kw))
      );
      if (matchedAgeKw) {
        profileScore = 10;
        factors.push({
          category: "profile",
          label: `Профиль (${ageGroup.label})`,
          detail: `Тематика близка к профильному фокусу: ${ageGroup.newsFocusLabel}`,
          delta: 10,
        });
      }
    }

    // 3. Publication freshness
    const pubMs = new Date(article.publishedAt).getTime();
    let freshnessScore = 4;
    if (!Number.isNaN(pubMs)) {
      const ageHours = Math.max(0, (nowMs - pubMs) / 3_600_000);
      if (ageHours <= 6) {
        freshnessScore = 15;
        factors.push({
          category: "freshness",
          label: "Очень свежая",
          detail: "Опубликована менее 6 часов назад",
          delta: 15,
        });
      } else if (ageHours <= 24) {
        freshnessScore = 10;
        factors.push({
          category: "freshness",
          label: "За последние сутки",
          detail: "Опубликована в течение 24 часов",
          delta: 10,
        });
      } else if (ageHours <= 72) {
        freshnessScore = 5;
        factors.push({
          category: "freshness",
          label: "Актуальная",
          detail: "Опубликована за последние 3 дня",
          delta: 5,
        });
      } else {
        freshnessScore = 0;
      }
    }

    const baseScore = interestScore + profileScore + freshnessScore;

    // 4. Adaptation signals from user votes ("Интересно" / "Не интересно")
    let adaptationDelta = 0;

    // 4a. Source preference
    const srcW = sourceWeightMap.get(article.sourceName) ?? 0;
    if (srcW !== 0) {
      adaptationDelta += srcW;
      factors.push({
        category: "adaptation_source",
        label:
          srcW > 0
            ? `Любимый источник: ${article.sourceName}`
            : `Понижен источник: ${article.sourceName}`,
        detail:
          srcW > 0
            ? "Вы ранее отмечали новости этого источника как «Интересно»"
            : "Вы ранее отмечали новости этого источника как «Не интересно»",
        delta: srcW,
      });
    }

    // 4b. Topic / interest adaptation
    let topicAdaptationSum = 0;
    const topicNames: string[] = [];
    for (const interest of matchedInterests) {
      const w = interestWeightMap.get(interest) ?? 0;
      if (w !== 0) {
        topicAdaptationSum += w;
        topicNames.push(getInterestLabel(interest));
      }
    }
    if (topicAdaptationSum !== 0) {
      const clampedTopic = Math.max(-35, Math.min(35, topicAdaptationSum));
      adaptationDelta += clampedTopic;
      factors.push({
        category: "adaptation_topic",
        label:
          clampedTopic > 0
            ? `Усилена тема: ${topicNames.join(", ")}`
            : `Снижена тема: ${topicNames.join(", ")}`,
        detail:
          clampedTopic > 0
            ? "Адаптация повысила приоритет на основе ваших отметок «Интересно»"
            : "Адаптация понизила приоритет на основе ваших отметок «Не интересно»",
        delta: clampedTopic,
      });
    }

    // 4c. Keyword adaptation
    let kwDelta = 0;
    const hitKws: string[] = [];
    for (const kw of extractedKeywords) {
      const w = keywordWeightMap.get(kw) ?? 0;
      if (w !== 0) {
        kwDelta += w;
        hitKws.push(kw);
      }
    }
    if (kwDelta !== 0) {
      const clampedKw = Math.max(-18, Math.min(18, kwDelta));
      adaptationDelta += clampedKw;
      factors.push({
        category: "adaptation_keyword",
        label:
          clampedKw > 0
            ? `Похожие ключевые слова (${hitKws.slice(0, 2).join(", ")})`
            : `Нежелательные слова (${hitKws.slice(0, 2).join(", ")})`,
        detail: "Совпадение по лексике с ранее оценёнными вами новостями",
        delta: clampedKw,
      });
    }

    // 4d. Direct vote on this exact article
    const existingVote = feedbackMap[article.id]?.vote ?? null;
    if (existingVote === "like") {
      adaptationDelta += 12;
      factors.push({
        category: "user_vote",
        label: "Отмечено вами: «Интересно»",
        detail: "Новость закреплена выше и обучила модель адаптации",
        delta: 12,
      });
    } else if (existingVote === "dislike") {
      adaptationDelta -= 45;
      factors.push({
        category: "user_vote",
        label: "Отмечено вами: «Не интересно»",
        detail: "Новость опущена ниже, а похожие темы и источник получили штраф",
        delta: -45,
      });
    }

    const totalScore = baseScore + adaptationDelta;

    return {
      ...article,
      baseScore,
      adaptationDelta,
      totalScore,
      baseRank: 0,
      finalRank: 0,
      rankShift: 0,
      matchedInterests,
      extractedKeywords,
      factors,
      userVote: existingVote,
    };
  });

  // Compute baseline order (without adaptation) to show transparent rank shift Δ
  const byBase = [...drafts].sort((a, b) => {
    if (b.baseScore !== a.baseScore) return b.baseScore - a.baseScore;
    return b.publishedAt.localeCompare(a.publishedAt);
  });
  const baseRankMap = new Map<string, number>();
  byBase.forEach((item, index) => {
    baseRankMap.set(item.id, index + 1);
  });

  // Compute final adapted order
  const byFinal = [...drafts].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.baseScore !== a.baseScore) return b.baseScore - a.baseScore;
    return b.publishedAt.localeCompare(a.publishedAt);
  });

  const ranked: RankedNewsArticle[] = byFinal.map((item, index) => {
    const baseRank = baseRankMap.get(item.id) ?? index + 1;
    const finalRank = index + 1;
    return {
      ...item,
      baseRank,
      finalRank,
      rankShift: baseRank - finalRank, // positive => moved UP in the list
    };
  });

  return { ranked, adaptation };
}
