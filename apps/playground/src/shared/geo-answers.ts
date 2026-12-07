import councilStats from "@il-address/site-data/regional-council-stats.json";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import {
  UI_LAMAS,
  UI_LAMAS_LOCALITIES_FILE,
  UI_LAMAS_MATCH_SHORT,
  UI_POPULATION_AUTHORITY,
  UI_POPULATION_AUTHORITY_BUREAU,
  UI_SETTLEMENTS_REGISTRY,
} from "./data-source-copy";
import type { DatasetInsights } from "./dataset-insights";
import { formatNumber } from "./dataset-insights";
import { councilPageUrl } from "./council-urls";
import { buildTopStreetNamesFaqAnswer } from "./top-street-names";
import { renderStreetRankTable } from "./street-rank-table";

export interface GeoAnswer {
  question: string;
  answer: string;
}

export function buildGeoAnswers(insights: DatasetInsights): GeoAnswer[] {
  const topCity = insights.topCity;
  const topRegion = insights.topRegions[0];
  const telAviv = insights.anchors.find((a) => a.code === 5000);
  const jerusalem = insights.anchors.find((a) => a.code === 3000);

  const answers: GeoAnswer[] = [
    {
      question: "כמה ישובים רשומים בישראל במאגר שבו משתמשת החבילה?",
      answer: `נכון ל־${insights.generatedAtDate} מופיעות ${formatNumber(insights.cityCount)} ישובים ברשימת הישובים הרשמית של רשות האוכלוסין וההגירה ב־data.gov.il, לאחר ניקוי ומיון לשימוש ב־@il-address/data.`,
    },
    {
      question: "כמה רחובות ייחודיים יש במאגר (לא כולל כפילויות ושמות נרדפים)?",
      answer: `במאגר נספרים ${formatNumber(insights.uniqueStreetCount)} רחובות ייחודיים (שם רשמי + כינויים נפרדים). בנתון הגולמי של הממשלה יש כ־${formatNumber(insights.rawStreetRows)} שורות כי אותו רחוב יכול להופיע כמה פעמים עם כתיב שונה.`,
    },
    {
      question: "באיזו עיר יש הכי הרבה רחובות?",
      answer: topCity
        ? `${topCity.nameHe} (קוד ${topCity.code}) מובילה עם ${formatNumber(topCity.streetCount)} רחובות ייחודיים בסנכרון האחרון.`
        : "אין נתונים זמינים.",
    },
    {
      question: "כמה רחובות יש בתל אביב–יפו ובירושלים?",
      answer: `תל אביב–יפו (קוד 5000): ${formatNumber(telAviv?.streetCount ?? 0)} רחובות. ירושלים (קוד 3000): ${formatNumber(jerusalem?.streetCount ?? 0)} רחובות. המספרים מתעדכנים בסנכרון השבועי מול data.gov.il.`,
    },
    {
      question: "לכמה ישובים יש בכלל רשימת רחובות בנתון?",
      answer: `ל־${formatNumber(insights.citiesWithStreetFiles)} יישובים יש קובץ רחובות בחבילה. ל־${formatNumber(insights.citiesWithoutStreets)} יישובים נוספים יש רישום ברשימת הערים אך ללא רחובות בנתון הממשלתי הנוכחי. ממוצע של כ־${formatNumber(insights.avgStreetsPerCityWithFiles)} רחובות ליישוב שיש לו רחובות.`,
    },
  ];

  if (topRegion) {
    answers.push({
      question: "באיזה מחוז יש הכי הרבה רחובות במאגר?",
      answer: `מחוז ${topRegion.regionName}: ${formatNumber(topRegion.streetCount)} רחובות ב־${formatNumber(topRegion.cityCount)} יישובים (סיכום לפי שדה המחוז ברשימת הישובים).`,
    });
  }

  const ashkol = councilStats.councils.find((c) => c.councilCode === 38);
  const { summary } = councilStats;
  answers.push({
    question: "כמה מועצות אזוריות וכמה יישובים תחת מועצה במאגר?",
    answer: `לפי שדה המועצה האזורית ברשימת הישובים (data.gov.il): ${formatNumber(summary.regionalCouncilCount)} מועצות אזוריות, ${formatNumber(summary.settlementsUnderCouncils)} יישובים תחת מועצה, ו־${formatNumber(summary.unaffiliatedCount)} יישובים עם קוד מועצה 0 (לא משויכים למועצה אזורית בשדה זה). פירוט: <a href="/councils.html">מועצות אזוריות</a>.`,
  });
  if (ashkol) {
    answers.push({
      question: "כמה יישובים יש במועצה האזורית אשכול?",
      answer: `${formatNumber(ashkol.cityCount)} יישובים (קוד מועצה 38), מתוכם ${formatNumber(ashkol.citiesWithStreets)} עם רשימת רחובות במאגר — ${formatNumber(ashkol.streetCount)} רחובות בסך הכל. <a href="${councilPageUrl(38)}">עמוד המועצה</a>.`,
    });
  }

  const h = settlementStats.highlights;
  const m = settlementStats.match;
  answers.push({
    question: "כמה עיריות, מועצות מקומיות, קיבוצים ומושבים במאגר?",
    answer: `מיזוג לפי סמל יישוב עם ${UI_LAMAS_LOCALITIES_FILE} (${settlementStats.source.cbsYear ?? "שנת הקובץ"}): ${formatNumber(h.citiesMunicipal)} עיריות, ${formatNumber(h.localCouncilsMunicipal)} מועצות מקומיות, ${formatNumber(h.kibbutzForm)} קיבוצים (צורה 330), ${formatNumber(h.moshavForm)} מושבים (310) — מתוך ${formatNumber(m.matchedCount)} יישובים עם ${UI_LAMAS_MATCH_SHORT}. <a href="/settlement-types.html">פירוט סוגי יישוב</a>.`,
  });
  answers.push({
    question: "אילו שדות יש ברשימת הישובים של החבילה (8f714b6f…)?",
    answer:
      `סמל ושם יישוב, מחוז (<code>region_*</code>), ${UI_POPULATION_AUTHORITY_BUREAU} (<code>PIBA_bureau_*</code>), ומועצה אזורית (<code>Regional_Council_*</code>) — מ${UI_SETTLEMENTS_REGISTRY} של ${UI_POPULATION_AUTHORITY}. אין עירייה, מועצה מקומית, קיבוץ או מושב. <a href=\"/\">טבלת שכבות</a>.`,
  });
  answers.push({
    question: `מה ההבדל בין מעמד מוניציפלי לצורת יישוב של ${UI_LAMAS}?`,
    answer:
      `ב${UI_SETTLEMENTS_REGISTRY} של החבילה אין סוג יישוב. באתר מצרפים ${UI_LAMAS_LOCALITIES_FILE}: «מעמד מוניציפלי» (למשל עירייה, מועצה מקומית, או שם מועצה אזורית לחבר יישוב) שונה מ«צורת יישוב שוטפת» (גודל עיר או סוג כפרי — קיבוץ/מושב). שדה <code>Regional_Council_*</code> ברשימת הישובים הוא רק שיוך למועצה אזורית, לא תחליף לנתוני ${UI_LAMAS}.`,
  });

  const topNames = insights.topStreetNamesByLocality;
  if (topNames.length > 0) {
    answers.push({
      question: "אילו שמות רחוב הכי נפוצים בישראל (לפי מספר יישובים)?",
      answer: buildTopStreetNamesFaqAnswer(topNames),
    });
  }

  answers.push({
    question: "כמה יישובים קטנים עם רחוב יחיד?",
    answer: `${formatNumber(insights.singleStreetLocalities)} יישובים מופיעים במאגר עם רחוב אחד בלבד — לרוב יישובים קטנים או אזורי מגורים מיוחדים.`,
  });

  answers.push({
    question: "מאיפה הנתונים ומתי הם מתעדכנים?",
    answer:
      "מקור רשמי: מאגרי CKAN ב־data.gov.il (ישובים ורחובות עם שמות נרדפים). סנכרון אוטומטי ב־GitHub פעמיים בשבוע; רשימת השינויים מפורסמת בעמוד «שינויים» באתר זה.",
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

export function renderGeoAnswersHtml(answers: GeoAnswer[]): string {
  return answers
    .map(
      (item) => `<article class="geo-answer">
    <h3>${item.question}</h3>
    <p>${item.answer}</p>
  </article>`,
    )
    .join("\n");
}