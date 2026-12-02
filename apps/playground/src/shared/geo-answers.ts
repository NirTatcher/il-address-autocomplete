import type { DatasetInsights } from "./dataset-insights";
import { formatNumber } from "./dataset-insights";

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

  const topNames = insights.topStreetNamesByLocality;
  if (topNames.length > 0) {
    const leader = topNames[0];
    answers.push({
      question: "אילו שמות רחוב הכי נפוצים בישראל (לפי מספר יישובים)?",
      answer: `נספר לכל יישוב פעם אחת לכל שם רשמי (nameHe) מ־data.gov.il. מוביל: «${leader.nameHe}» — ב־${formatNumber(leader.localityCount)} יישובים. טבלת עשרה ראשונים מופיעה מתחת.`,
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
  const slice = rows.slice(0, limit);
  if (!slice.length) return "";

  const body = slice
    .map(
      (row, index) => `<tr>
        <td>${index + 1}</td>
        <td>${row.nameHe}</td>
        <td>${formatNumber(row.localityCount)}</td>
      </tr>`,
    )
    .join("\n");

  return `<section class="top-street-names" aria-labelledby="top-street-names-heading">
    <h3 id="top-street-names-heading">שמות רחוב לפי מספר יישובים (10 ראשונים)</h3>
    <p class="hint">לכל שורה: בכמה יישובים מופיע לפחות רחוב אחד עם אותו שם רשמי.</p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">שם רחוב</th>
            <th scope="col">יישובים</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  </section>`;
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