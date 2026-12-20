import councilStats from "@il-address/site-data/regional-council-stats.json";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import {
  UI_LAMAS_LOCALITIES_FILE,
  UI_POPULATION_AUTHORITY,
  UI_POPULATION_AUTHORITY_BUREAU,
  UI_SETTLEMENTS_REGISTRY,
} from "./data-source-copy";
import type { DatasetInsights } from "./dataset-insights";
import { formatNumber } from "./dataset-insights";
import { buildStreetsCoverageFaqAnswer } from "./orphan-street-cities";
import type { City, DataManifest } from "@il-address/core";
import { councilPageUrl } from "./council-urls";
import { DEVELOPERS_PATH } from "./site-meta";
import { buildTopStreetNamesFaqAnswer } from "./top-street-names";
import { renderStreetRankTable } from "./street-rank-table";

export interface GeoAnswer {
  question: string;
  answer: string;
  /** Anchor on data overview FAQ, e.g. geo-q-streets-coverage */
  id?: string;
}

export function buildGeoAnswers(
  insights: DatasetInsights,
  manifest: DataManifest,
  cities: City[],
): GeoAnswer[] {
  const topCity = insights.topCity;
  const topRegion = insights.topRegions[0];
  const telAviv = insights.anchors.find((a) => a.code === 5000);
  const jerusalem = insights.anchors.find((a) => a.code === 3000);
  const date = insights.generatedAtDate;

  const answers: GeoAnswer[] = [
    {
      question: "כמה ישובים יש בישראל ברשימה הרשמית?",
      answer: `נכון ל־${date} יש ${formatNumber(insights.officialCityCount)} יישובים ברשימת הישובים של רשות האוכלוסין וההגירה ב־data.gov.il — אחרי ניקוי ומיון. <a href="/catalog.html">קטלוג יישובים</a>.`,
    },
    {
      question: "כמה רחובות יש בישראל במאגר (שמות ייחודיים)?",
      answer: `יש ${formatNumber(insights.uniqueStreetCount)} שמות רחוב ייחודיים (שם רשמי וכינויים נפרדים). בקובץ הגולמי ב־data.gov.il יש כ־${formatNumber(insights.rawStreetRows)} שורות — אותו רחוב יכול להופיע כמה פעמים בכתיב שונה.`,
    },
    {
      question: "כמה רחובות בירושלים וכמה בתל אביב–יפו?",
      answer: `ירושלים (קוד 3000): ${formatNumber(jerusalem?.streetCount ?? 0)} רחובות ייחודיים. תל אביב–יפו (קוד 5000): ${formatNumber(telAviv?.streetCount ?? 0)}. המספרים מתעדכנים עם כל סנכרון מול data.gov.il.`,
    },
    {
      question: "באיזו עיר הכי הרבה רחובות בישראל?",
      answer: topCity
        ? `${topCity.nameHe} (קוד ${topCity.code}) — ${formatNumber(topCity.streetCount)} רחובות ייחודיים, הכי הרבה במאגר.`
        : "אין נתונים זמינים.",
    },
    {
      id: "geo-q-streets-coverage",
      question: "לכמה ישובים יש רשימת רחובות רשמית בנתון?",
      answer: buildStreetsCoverageFaqAnswer(manifest, cities),
    },
  ];

  if (topRegion) {
    answers.push({
      question: "באיזה מחוז בישראל הכי הרבה רחובות?",
      answer: `מחוז ${topRegion.regionName}: ${formatNumber(topRegion.streetCount)} רחובות ב־${formatNumber(topRegion.cityCount)} יישובים — לפי חלוקת המחוזות ב־${UI_SETTLEMENTS_REGISTRY}. <a href="/regions.html?region=${encodeURIComponent(topRegion.regionName)}">פירוט המחוז</a>.`,
    });
  }

  const { summary } = councilStats;
  answers.push({
    question: "כמה מועצות אזוריות יש וכמה יישובים תחת מועצה?",
    answer: `יש ${formatNumber(summary.regionalCouncilCount)} מועצות אזוריות; ${formatNumber(summary.settlementsUnderCouncils)} יישובים רשומים תחת מועצה ב־data.gov.il. עוד ${formatNumber(summary.unaffiliatedCount)} יישובים ללא שיוך למועצה אזורית ברשימה — ביניהם עיריות ומועצות מקומיות. <a href="/councils.html">רשימת המועצות</a>.`,
  });

  const ashkol = councilStats.councils.find((c) => c.councilCode === 38);
  if (ashkol) {
    answers.push({
      question: "כמה יישובים במועצה האזורית אשכול?",
      answer: `${formatNumber(ashkol.cityCount)} יישובים (קוד מועצה 38); ${formatNumber(ashkol.citiesWithStreets)} מהם עם רחובות במאגר — ${formatNumber(ashkol.streetCount)} רחובות בסך הכל. <a href="${councilPageUrl(38)}">עמוד המועצה</a>.`,
    });
  }

  const h = settlementStats.highlights;
  const m = settlementStats.match;
  answers.push({
    question: "כמה עיריות, מועצות מקומיות, קיבוצים ומושבים?",
    answer: `לפי הלמ״ס (${settlementStats.source.cbsYear ?? "עדכני"}), ממוזג לפי קוד יישוב: ${formatNumber(h.citiesMunicipal)} עיריות, ${formatNumber(h.localCouncilsMunicipal)} מועצות מקומיות, ${formatNumber(h.kibbutzForm)} קיבוצים, ${formatNumber(h.moshavForm)} מושבים — ב־${formatNumber(m.matchedCount)} מתוך ${formatNumber(m.packageCityCount)} יישובים במאגר. <a href="/settlement-types.html">סוגי יישוב</a>.`,
  });

  answers.push({
    question: "מה ההבדל בין מחוז למועצה אזורית?",
    answer: `ב־${UI_SETTLEMENTS_REGISTRY} של ${UI_POPULATION_AUTHORITY} יש שני סוגי שיוך נפרדים: <strong>מחוז</strong> (למשל חיפה, ירושלים) ו<strong>מועצה אזורית</strong> (קיבוצים ויישובים קטנים תחת מועצה). יישוב אחד יכול להיות במחוז אחד ועדיין תחת מועצה אזורית — למשל בגליל. <a href="/">מקורות ושכבות</a>.`,
  });

  answers.push({
    question: "מה ההבדל בין עירייה, מועצה מקומית, קיבוץ ומושב?",
    answer: `ברשימת הישובים ב-data.gov.il אין סוג יישוב. באתר מצרפים את ${UI_LAMAS_LOCALITIES_FILE}: סוג הרשות המקומית (עירייה, מועצה מקומית, חבר במועצה אזורית) נפרד מצורת היישוב (עיר גדולה, קיבוץ, מושב). <a href="/settlement-types.html">פירוט</a>.`,
  });

  const topNames = insights.topStreetNamesByLocality;
  if (topNames.length > 0) {
    answers.push({
      question: "מה שמות הרחוב הכי נפוצים בישראל?",
      answer: buildTopStreetNamesFaqAnswer(topNames),
    });
  }

  answers.push({
    question: "כמה יישובים עם רחוב אחד בלבד?",
    answer: `${formatNumber(insights.singleStreetLocalities)} יישובים במאגר מופיעים עם רחוב יחיד — בדרך כלל יישובים קטנים או אזורי מגורים מצומצמים.`,
  });

  answers.push({
    question: "מאיפה הנתונים על יישובים ורחובות ומתי הם מתעדכנים?",
    answer:
      'המקור הרשמי הוא data.gov.il (ישובים ורחובות עם שמות נרדפים). בדיקה אוטומטית פעם ביום — כשהמאגר במקור משתנה, הנתונים באתר מתעדכנים; כל שינוי מופיע ב<a href="/changes.html">יומן השינויים</a>.',
  });

  answers.push({
    question: "מה מופיע ברשימת הישובים הרשמית (בלי הלמ״ס)?",
    answer: `קוד ושם יישוב, מחוז, ${UI_POPULATION_AUTHORITY_BUREAU}, ושיוך למועצה אזורית — מ־${UI_SETTLEMENTS_REGISTRY} של ${UI_POPULATION_AUTHORITY}. אין שם עירייה, קיבוץ או מושב; סיווג זה מגיע מהלמ״ס ב<a href="/settlement-types.html">סוגי יישוב</a>.`,
  });

  answers.push({
    question: "איך משתמשים בנתונים בטופס או באפליקציה?",
    answer: `למפתחים: ספריית JavaScript לשילוב בטופס או באפליקציה, נטענת מ־npm בלי מפתח API — <a href="${DEVELOPERS_PATH}">התקנה, דוגמאות React ו-Vanilla</a>.`,
  });

  return answers;
}

export function renderTopStreetNamesTable(
  rows: { nameHe: string; localityCount: number }[],
  limit = 10,
): string {
  return renderStreetRankTable(rows, {
    limit,
    tableId: "top-street-names",
    title: "שמות רחוב לפי מספר יישובים (10 ראשונים)",
    hint:
      'לכל שורה: בכמה יישובים מופיע לפחות רחוב אחד עם אותו שם רשמי. לחצו על שם לפרטים · <a href="/regions.html">לפי מחוז</a> · <a href="/catalog.html">כל היישובים</a>',
    showCopyAll: true,
  });
}

function renderGeoAnswerArticle(item: GeoAnswer): string {
  return `<article class="geo-answer"${item.id ? ` id="${item.id}"` : ""}>
    <h3>${item.question}</h3>
    <p>${item.answer}</p>
  </article>`;
}

export function renderGeoAnswersHtml(answers: GeoAnswer[]): string {
  return answers.map((item) => renderGeoAnswerArticle(item)).join("\n");
}

const HOME_FAQ_FEATURED_COUNT = 5;

/** Home: top questions visible; rest in a collapsible block (JSON-LD still lists all). */
export function renderHomeGeoFaqHtml(answers: GeoAnswer[]): string {
  const featured = answers.slice(0, HOME_FAQ_FEATURED_COUNT);
  const more = answers.slice(HOME_FAQ_FEATURED_COUNT);
  const featuredHtml = featured.map((item) => renderGeoAnswerArticle(item)).join("\n");
  if (more.length === 0) return featuredHtml;
  const moreHtml = more.map((item) => renderGeoAnswerArticle(item)).join("\n");
  return `${featuredHtml}
  <details class="geo-answers-more">
    <summary>עוד שאלות נפוצות (${more.length.toLocaleString("he-IL")})</summary>
    <div class="geo-answers-more__inner">${moreHtml}</div>
  </details>`;
}