import { parseDateKey } from "@/lib/date";
import type { ZodiacInfo, ZodiacSignId } from "@/types";

export const ZODIAC_CATALOG: Record<ZodiacSignId, ZodiacInfo> = {
  aries: {
    id: "aries",
    name: "Овен",
    symbol: "♈",
    element: "Огонь",
    dateRange: "21 марта — 19 апреля",
    traits: "энергия, решительность, инициативность",
  },
  taurus: {
    id: "taurus",
    name: "Телец",
    symbol: "♉",
    element: "Земля",
    dateRange: "20 апреля — 20 мая",
    traits: "устойчивость, практичность, вкус к деталям",
  },
  gemini: {
    id: "gemini",
    name: "Близнецы",
    symbol: "♊",
    element: "Воздух",
    dateRange: "21 мая — 20 июня",
    traits: "любознательность, гибкость, живость ума",
  },
  cancer: {
    id: "cancer",
    name: "Рак",
    symbol: "♋",
    element: "Вода",
    dateRange: "21 июня — 22 июля",
    traits: "чуткость, интуиция, внимание к близким",
  },
  leo: {
    id: "leo",
    name: "Лев",
    symbol: "♌",
    element: "Огонь",
    dateRange: "23 июля — 22 августа",
    traits: "уверенность, креативность, великодушие",
  },
  virgo: {
    id: "virgo",
    name: "Дева",
    symbol: "♍",
    element: "Земля",
    dateRange: "23 августа — 22 сентября",
    traits: "системность, наблюдательность, точность",
  },
  libra: {
    id: "libra",
    name: "Весы",
    symbol: "♎",
    element: "Воздух",
    dateRange: "23 сентября — 22 октября",
    traits: "баланс, дипломатичность, чувство гармонии",
  },
  scorpio: {
    id: "scorpio",
    name: "Скорпион",
    symbol: "♏",
    element: "Вода",
    dateRange: "23 октября — 21 ноября",
    traits: "глубина, концентрация, сильная воля",
  },
  sagittarius: {
    id: "sagittarius",
    name: "Стрелец",
    symbol: "♐",
    element: "Огонь",
    dateRange: "22 ноября — 21 декабря",
    traits: "оптимизм, тяга к открытиям, широта взглядов",
  },
  capricorn: {
    id: "capricorn",
    name: "Козерог",
    symbol: "♑",
    element: "Земля",
    dateRange: "22 декабря — 19 января",
    traits: "целеустремлённость, дисциплина, стратегичность",
  },
  aquarius: {
    id: "aquarius",
    name: "Водолей",
    symbol: "♒",
    element: "Воздух",
    dateRange: "20 января — 18 февраля",
    traits: "оригинальность, независимость, взгляд в будущее",
  },
  pisces: {
    id: "pisces",
    name: "Рыбы",
    symbol: "♓",
    element: "Вода",
    dateRange: "19 февраля — 20 марта",
    traits: "воображение, эмпатия, тонкое восприятие",
  },
};

export function getZodiacSign(birthDate: string): ZodiacInfo | null {
  const dt = parseDateKey(birthDate);
  if (!dt) return null;
  const month = dt.getMonth() + 1;
  const day = dt.getDate();

  let id: ZodiacSignId;
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) id = "aries";
  else if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) id = "taurus";
  else if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) id = "gemini";
  else if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) id = "cancer";
  else if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) id = "leo";
  else if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) id = "virgo";
  else if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) id = "libra";
  else if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) id = "scorpio";
  else if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) id = "sagittarius";
  else if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) id = "capricorn";
  else if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) id = "aquarius";
  else id = "pisces";

  return ZODIAC_CATALOG[id];
}
