export type ZodiacSignId =
  | "aries"
  | "taurus"
  | "gemini"
  | "cancer"
  | "leo"
  | "virgo"
  | "libra"
  | "scorpio"
  | "sagittarius"
  | "capricorn"
  | "aquarius"
  | "pisces";

export interface ZodiacInfo {
  id: ZodiacSignId;
  name: string;
  symbol: string;
  element: "Огонь" | "Земля" | "Воздух" | "Вода";
  dateRange: string;
  traits: string;
}

export interface AgeGroupInfo {
  id: "teen" | "young_adult" | "adult" | "mature" | "senior";
  label: string;
  newsFocusLabel: string;
  keywords: string[];
}

export interface UserProfile {
  name: string;
  birthDate: string; // YYYY-MM-DD or ""
  interests: string[]; // preset IDs or custom strings
  updatedAt: string;
}

export interface InterestPreset {
  id: string;
  label: string;
  emoji: string;
  /** Keywords used for building News API queries and matching articles */
  queryTerms: string[];
  matchKeywords: string[];
}

export type HabitColor =
  | "emerald"
  | "indigo"
  | "amber"
  | "rose"
  | "sky"
  | "violet";

export interface Habit {
  id: string;
  date: string; // YYYY-MM-DD — calendar day this habit belongs to
  title: string;
  color: HabitColor;
  createdAt: string;
}

/** Map of date YYYY-MM-DD -> array of completed habit IDs */
export type HabitLogsByDate = Record<string, string[]>;

export interface TarotCardData {
  id: number;
  roman: string;
  name: string;
  archetype: string;
  keywords: string[];
  uprightMeaning: string;
  reversedMeaning: string;
  advice: string;
  accentFrom: string;
  accentTo: string;
  glyph: string;
}

export interface TarotDrawRecord {
  date: string; // YYYY-MM-DD
  cardId: number;
  isReversed: boolean;
  redrawCount: number; // 0 = first draw, 1 = redraw used
  drawnAt: string;
}

export interface DiceRollRecord {
  id: string;
  date: string; // YYYY-MM-DD
  value: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  message: string;
  rolledAt: string;
}

export interface DailyHoroscope {
  date: string;
  sign: ZodiacInfo;
  intention: string; // Установка дня
  summary: string; // Общий гороскоп
  focusWork: string;
  focusCommunication: string;
  focusEnergy: string;
  luckyNumber: number;
  luckyColor: { name: string; hex: string };
  moodScore: number; // 1..5
}

export type NewsProviderId = "gnews" | "newsdata";

export interface RawNewsArticle {
  id: string;
  title: string;
  description: string;
  url: string;
  imageUrl?: string | null;
  sourceName: string;
  sourceUrl?: string | null;
  publishedAt: string;
  provider: NewsProviderId;
}

export type NewsVote = "like" | "dislike";

export interface NewsFeedbackItem {
  articleId: string;
  url: string;
  title: string;
  sourceName: string;
  matchedInterests: string[];
  keywords: string[];
  vote: NewsVote;
  updatedAt: string;
}

export type ScoreFactorCategory =
  | "interest"
  | "profile"
  | "freshness"
  | "adaptation_source"
  | "adaptation_topic"
  | "adaptation_keyword"
  | "user_vote";

export interface ScoreFactor {
  category: ScoreFactorCategory;
  label: string;
  detail: string;
  delta: number;
}

export interface RankedNewsArticle extends RawNewsArticle {
  baseScore: number;
  adaptationDelta: number;
  totalScore: number;
  baseRank: number;
  finalRank: number;
  rankShift: number; // positive = moved up due to adaptation
  matchedInterests: string[];
  extractedKeywords: string[];
  factors: ScoreFactor[];
  userVote: NewsVote | null;
}

export interface AdaptationSummary {
  totalLikes: number;
  totalDislikes: number;
  sourceWeights: Array<{ name: string; weight: number }>;
  interestWeights: Array<{ interest: string; label: string; weight: number }>;
  keywordWeights: Array<{ keyword: string; weight: number }>;
}

export interface NewsApiResponse {
  ok: boolean;
  provider: NewsProviderId;
  query: string;
  cached: boolean;
  fetchedAt: string;
  articles: RawNewsArticle[];
  nextPage?: string | null;
  adaptedQuery?: boolean;
  fetchMode?: "latest" | "relevance" | "archive" | "page";
  errorCode?:
    | "MISSING_API_KEY"
    | "INVALID_API_KEY"
    | "RATE_LIMITED"
    | "UPSTREAM_ERROR"
    | "NETWORK_ERROR";
  errorMessage?: string;
  hint?: string;
}

export interface PersistedAppState {
  version: number;
  profile: UserProfile;
  habits: Habit[];
  habitLogs: HabitLogsByDate;
  tarotDraws: Record<string, TarotDrawRecord>;
  diceRolls: Record<string, DiceRollRecord[]>;
  newsFeedback: Record<string, NewsFeedbackItem>;
}
