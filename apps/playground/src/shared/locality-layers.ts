import councilStats from "@il-address/site-data/regional-council-stats.json";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import { displayHebrew, hebrewLabelHtml } from "./hebrew-display";
import { formatNumber } from "./dataset-insights";
import { cityCouncilMeta, councilPageUrl } from "./council-urls";
import { citySettlementTypeMeta, type CitySettlementTypeMeta } from "./settlement-type-urls";
import { catalogTypeFilterUrl } from "./catalog-type-filters";
import {
  defaultCbsPopulationYear,
  renderCbsPopulationSourceLabel,
} from "./cbs-population-copy";
import { settlementTypesSubDistrictUrl, subDistrictNameHe } from "./subdistrict-urls";
import {
  UI_LAMAS,
  UI_LAMAS_LOCALITIES_FILE,
  UI_POPULATION_AUTHORITY_BUREAU,
  UI_SETTLEMENTS_REGISTRY,
} from "./data-source-copy";
import type { DataManifest } from "@il-address/core";
import { formatGovDate } from "./dates";
import { DEVELOPERS_PATH } from "./site-meta";
import { CBS_LOCALITIES_DATASET_URL, ckanSearchUrl } from "./sources";

/** CKAN resource for cities list (same as @il-address/data sync). */
export const GOV_CITIES_RESOURCE_ID = "8f714b6f-c35c-4b40-a0e7-547b675eee0e";

type ConsistencySample = {
  code: number;
  nameHe: string;
  issue: string;
};

const consistency = settlementStats.govCbsConsistency as
  | {
      aligned: number;
      mismatchGovRcButCbsStandalone: number;
      mismatchGovNoneButCbsUnderRc: number;
      samples: ConsistencySample[];
    }
  | undefined;

function openStreetMapUrl(lat: number, lon: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=13/${lat.toFixed(5)}/${lon.toFixed(5)}`;
}

function renderCbsEnrichmentLines(cbs: CitySettlementTypeMeta): string {
  const lines: string[] = [];
  if (cbs.population != null && cbs.population > 0) {
    const year = defaultCbsPopulationYear(cbs.populationYear, settlementStats.source.cbsYear);
    lines.push(
      `<li><span class="locality-layers__key">אוכלוסייה משוערת</span> ${formatNumber(cbs.population)} <span class="hint">${renderCbsPopulationSourceLabel(year)}</span></li>`,
    );
  }
  if (cbs.subDistrictName && cbs.subDistrictCode != null) {
    lines.push(
      `<li><span class="locality-layers__key">נפה (הלמ״ס)</span> <a href="${settlementTypesSubDistrictUrl(cbs.subDistrictCode)}">${hebrewLabelHtml(subDistrictNameHe(cbs.subDistrictName))}</a> <span class="hint" dir="ltr">(קוד ${cbs.subDistrictCode})</span></li>`,
    );
  } else if (cbs.subDistrictName) {
    lines.push(
      `<li><span class="locality-layers__key">נפה</span> ${hebrewLabelHtml(cbs.subDistrictName)} <span class="hint">(הלמ״ס)</span></li>`,
    );
  }
  if (cbs.meanElevationM != null) {
    lines.push(
      `<li><span class="locality-layers__key">גובה ממוצע</span> ${formatNumber(cbs.meanElevationM)} מ׳ <span class="hint">(קובץ יישובים)</span></li>`,
    );
  }
  if (cbs.lat != null && cbs.lon != null) {
    const mapUrl = openStreetMapUrl(cbs.lat, cbs.lon);
    lines.push(
      `<li><span class="locality-layers__key">מיקום משוער</span> <a href="${mapUrl}" target="_blank" rel="noopener noreferrer">מפה (נקודת יישוב)</a> <span class="hint" dir="ltr">${cbs.lat.toFixed(4)}, ${cbs.lon.toFixed(4)}</span></li>`,
    );
  }
  return lines.join("");
}

function rcCodesAlign(
  govCode: number,
  cbs: CitySettlementTypeMeta | undefined,
): boolean {
  return (
    govCode > 0 &&
    cbs != null &&
    cbs.municipalBucket === "יישוב חבר במועצה אזורית" &&
    cbs.municipalStatusCode > 0 &&
    cbs.municipalStatusCode === govCode
  );
}

function renderRegionalCouncilLink(code: number, label: string): string {
  return `<a href="${councilPageUrl(code)}">${hebrewLabelHtml(label)}</a> <span class="hint">(קוד ${code})</span>`;
}

function renderCbsMunicipalStatusHtml(cbs: CitySettlementTypeMeta): string {
  const { municipalBucket, municipalStatusName, municipalStatusCode } = cbs;
  if (municipalBucket === "יישוב חבר במועצה אזורית" && municipalStatusCode > 0) {
    const short =
      councilStats.councils.find((c) => c.councilCode === municipalStatusCode)?.councilName ??
      municipalStatusName.replace(/^מועצה אזורית\s*/, "");
    return `${renderRegionalCouncilLink(municipalStatusCode, short)} <span class="hint">(${municipalBucket})</span>`;
  }
  if (municipalBucket === "עירייה") {
    return `<a href="${catalogTypeFilterUrl("iriya")}">עירייה</a> <span class="hint">(קובץ יישובים)</span>`;
  }
  if (municipalBucket === "מועצה מקומית") {
    return `<a href="${catalogTypeFilterUrl("moam")}">מועצה מקומית</a> <span class="hint">(קובץ יישובים)</span>`;
  }
  return `${hebrewLabelHtml(municipalStatusName)} <span class="hint">(${municipalBucket})</span>`;
}

function renderCkanMetaCells(meta: {
  resourceId: string;
  lastModified: string;
  recordCount: number;
}): string {
  return `<td dir="ltr"><code class="code-inline">${meta.resourceId}</code></td>
        <td>${formatGovDate(meta.lastModified)}</td>
        <td>${formatNumber(meta.recordCount)}</td>
        <td><a href="${ckanSearchUrl(meta.resourceId)}" target="_blank" rel="noreferrer">CKAN</a></td>`;
}

export function renderDataLayersTeaserHtml(): string {
  return `<section class="card home-layers-teaser" aria-labelledby="layers-teaser-heading">
    <h2 id="layers-teaser-heading">מקורות ושכבות</h2>
    <p class="section-lead">
      רשימת הישובים והרחובות מ־data.gov.il מסונכרנת למאגר; סוג יישוב, אוכלוסייה ונפה מגיעים מהלמ״ס להעשרת העיון — שכבות נפרדות, לא כל שדה בכל מקור.
    </p>
    <ul class="home-layers-teaser__list">
      <li><strong>ישובים ורחובות</strong> — קוד, שם, מחוז, מועצה אזורית, רשימות רחובות רשמיות.</li>
      <li><strong>הלמ״ס</strong> — עירייה / קיבוץ / מושב, אומדן תושבים, נפה ומיקום משוער.</li>
    </ul>
    <p class="home-layers-teaser__links">
      <a href="${DEVELOPERS_PATH}#layers-heading">טבלת שכבות מלאה למפתחים</a>
      · <a href="/settlement-types.html">סוגי יישוב</a>
    </p>
  </section>`;
}

export function renderDataLayersComparisonHtml(manifest: DataManifest): string {
  const { match, source } = settlementStats;
  const { summary } = councilStats;
  const c = consistency;

  return `<section class="card" aria-labelledby="layers-heading">
    <h2 id="layers-heading">מקורות ושכבות מידע</h2>
    <p class="section-lead">
      רשימת הישובים הרשמית שמזינה את רשימות הרחובות <strong>אינה</strong> כוללת סוג יישוב (עירייה / קיבוץ).
      באתר מוסיפים נתוני הלמ״ס לעיון — בנפרד מסנכרון הרחובות. פירוט תאריכים ב«מצב נוכחי».
    </p>
    <div class="table-wrap">
      <table class="data-table data-table--layers">
        <thead>
          <tr>
            <th>שכבה</th>
            <th>מקור</th>
            <th>מה מקבלים</th>
            <th>מה <em>לא</em> מקבלים</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>יישובים</strong><br><span class="hint">מסונכרן למאגר</span></td>
            <td><a href="${ckanSearchUrl(manifest.sources.cities.resourceId)}" target="_blank" rel="noreferrer">ישובים (data.gov.il)</a></td>
            <td>קוד ושם יישוב, מחוז, ${UI_POPULATION_AUTHORITY_BUREAU}, מועצה אזורית</td>
            <td>סוג יישוב (עירייה / קיבוץ) · רשימת רחובות</td>
          </tr>
          <tr>
            <td><strong>רחובות</strong><br><span class="hint">מסונכרן למאגר</span></td>
            <td><a href="${ckanSearchUrl(manifest.sources.streets.resourceId)}" target="_blank" rel="noreferrer">רחובות וכינויים</a></td>
            <td>שמות רשמיים וכינויים לפי יישוב</td>
            <td>סוג יישוב · אוכלוסייה</td>
          </tr>
          <tr>
            <td><strong>מועצה אזורית</strong><br><span class="hint">${UI_SETTLEMENTS_REGISTRY}</span></td>
            <td>שיוך ברשימת הישובים</td>
            <td>איזו מועצה אזורית (או ללא שיוך) · <a href="/councils.html">${formatNumber(summary.regionalCouncilCount)} מועצות</a></td>
            <td>אינו מחליף סיווג עירייה / קיבוץ</td>
          </tr>
          <tr>
            <td><strong>סוגי יישוב (${UI_LAMAS})</strong><br><span class="hint">העשרת אתר</span></td>
            <td><a href="${CBS_LOCALITIES_DATASET_URL}" rel="noopener" target="_blank">${UI_LAMAS_LOCALITIES_FILE} ${source.cbsYear ?? ""}</a></td>
            <td>סוג רשות מקומית · צורת יישוב · אומדן תושבים · נפה · גובה · מיקום משוער · <a href="/settlement-types.html">פירוט</a></td>
            <td>לא כתובת מדויקת לרחוב · מתעדכן בנפרד מהרחובות</td>
          </tr>
        </tbody>
      </table>
    </div>
    <h3 class="overview-status__subtitle">מזהי משאב ועדכון במקור</h3>
    <div class="table-wrap table-wrap--compact">
      <table class="data-table">
        <thead>
          <tr>
            <th>מאגר</th>
            <th>מזהה משאב</th>
            <th>עודכן</th>
            <th>רשומות</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>ישובים</td>
            ${renderCkanMetaCells(manifest.sources.cities)}
          </tr>
          <tr>
            <td>רחובות</td>
            ${renderCkanMetaCells(manifest.sources.streets)}
          </tr>
          <tr>
            <td>${UI_LAMAS_LOCALITIES_FILE}</td>
            <td dir="ltr"><code class="code-inline">${source.resourceId}</code></td>
            <td>${source.lastModified ? formatGovDate(source.lastModified) : "—"}</td>
            <td class="hint">לפי קובץ ${UI_LAMAS}</td>
            <td><a href="${CBS_LOCALITIES_DATASET_URL}" rel="noopener" target="_blank">מקור</a></td>
          </tr>
        </tbody>
      </table>
    </div>
    ${
      c
        ? `<p class="hint">השוואה רשימת יישובים ↔ הלמ״ס: ${formatNumber(c.aligned)} תואמים; ${formatNumber(c.mismatchGovRcButCbsStandalone + c.mismatchGovNoneButCbsUnderRc)} חריגים בין המקורות.</p>`
        : ""
    }
    <p class="hint">${formatNumber(match.matchedCount)} מתוך ${formatNumber(match.packageCityCount)} יישובים במאגר עם שורה ב־${UI_LAMAS_LOCALITIES_FILE}.</p>
  </section>`;
}

export function renderCityLocalityLayersHtml(
  cityCode: number,
  regionName: string,
  regionCode: number,
): string {
  const council = cityCouncilMeta(cityCode);
  const cbs = citySettlementTypeMeta(cityCode);
  const regionLink = `/regions.html?region=${encodeURIComponent(displayHebrew(regionName))}`;
  const govRcCode = council?.councilCode ?? 0;
  const alignedRc = rcCodesAlign(govRcCode, cbs);

  const govCouncil =
    council && govRcCode > 0 && council.councilName
      ? `${renderRegionalCouncilLink(govRcCode, council.councilName)}${
          alignedRc
            ? ` <span class="locality-layers__badge locality-layers__badge--ok">תואם לקובץ היישובים</span>`
            : ""
        }`
      : `<span class="hint">קוד מועצה 0 — לא משויך למועצה אזורית ברשימת הישובים</span>`;

  let cbsBody: string;
  if (!cbs) {
    cbsBody = `<p class="hint">אין התאמה בקובץ יישובים של הלמ״ס לסמל ${cityCode}.</p>`;
  } else {
    const items: string[] = [];
    const showMunicipalLine =
      !alignedRc ||
      (cbs.municipalBucket !== "יישוב חבר במועצה אזורית" &&
        cbs.municipalBucket !== "עירייה" &&
        cbs.municipalBucket !== "מועצה מקומית");

    if (showMunicipalLine) {
      const mismatchNote =
        council && govRcCode > 0 && !alignedRc && cbs.municipalBucket === "יישוב חבר במועצה אזורית"
          ? ` <span class="locality-layers__badge locality-layers__badge--warn">שונה מהמועצה ברשימת הישובים</span>`
          : "";
      items.push(
        `<li><span class="locality-layers__key">סוג רשות מקומית</span> ${renderCbsMunicipalStatusHtml(cbs)}${mismatchNote}</li>`,
      );
    } else if (alignedRc) {
      items.push(
        `<li><span class="locality-layers__key">סוג רשות מקומית</span> <span class="hint">${cbs.municipalBucket} — אותה מועצה כמו למעלה</span></li>`,
      );
    }

    items.push(
      `<li><span class="locality-layers__key">צורת יישוב</span> ${hebrewLabelHtml(cbs.settlementFormLabel)} <span class="hint">(קוד ${cbs.settlementFormCode ?? "—"})</span></li>`,
    );
    items.push(renderCbsEnrichmentLines(cbs));
    cbsBody = `<ul class="locality-layers__list">${items.join("")}</ul>`;
  }

  const cbsFoot = alignedRc
    ? `<p class="hint locality-layers__foot"><a href="/settlement-types.html">סיווג הלמ״ס</a> — צורה, מעמד, אוכלוסייה ומיקום מקובץ היישובים; שיוך למועצה תואם לרשימת הישובים.</p>`
    : `<p class="hint locality-layers__foot"><a href="/settlement-types.html">מה זה אומר?</a> — סיווג, צורה, אוכלוסייה ומיקום מקובץ היישובים; עלול להיות שונה משיוך המועצה ברשימת הישובים.</p>`;

  return `<div class="locality-layers">
  <p class="insight-lead">קוד ישוב <span dir="ltr">${cityCode}</span> · מחוז <a href="${regionLink}">${hebrewLabelHtml(regionName)}</a> <span class="hint">(קוד ${regionCode})</span></p>
  <div class="locality-layers__grid">
    <div class="locality-layers__panel">
      <h3 class="locality-layers__title">רשימת הישובים <span class="hint">(data.gov.il)</span></h3>
      <ul class="locality-layers__list">
        <li><span class="locality-layers__key">מועצה אזורית</span> ${govCouncil}</li>
      </ul>
      <p class="hint locality-layers__foot">ברשימה זו אין עירייה, מועצה מקומית או קיבוץ — רק מועצה אזורית.</p>
    </div>
    <div class="locality-layers__panel locality-layers__panel--cbs">
      <h3 class="locality-layers__title">קובץ יישובים <span class="hint">(הלמ״ס · העשרת אתר)</span></h3>
      ${cbsBody}
      ${cbsFoot}
    </div>
  </div>
</div>`;
}