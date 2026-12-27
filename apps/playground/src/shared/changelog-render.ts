import { cityPageUrl, streetPageUrl } from "./data-urls";
import { displayHebrew, escapeHtml, hebrewLabelHtml } from "./hebrew-display";
import type { SyncStreetDelta } from "./sync-delta";

export type SyncStreetRename = {
  code: number;
  nameHeBefore: string;
  nameHeAfter: string;
};

export type ChangelogRenderOptions = {
  streetsAddedByCity?: Record<string, SyncStreetDelta[]>;
  streetsRemovedByCity?: Record<string, SyncStreetDelta[]>;
  streetsRenamedByCity?: Record<string, SyncStreetRename[]>;
};

function deltaBadge(delta: number, suffix?: string): string {
  const cls =
    delta > 0 ? "delta-badge delta-badge--up" : delta < 0 ? "delta-badge delta-badge--down" : "delta-badge";
  const sign = delta > 0 ? `+${delta.toLocaleString("he-IL")}` : delta.toLocaleString("he-IL");
  const text = suffix ? `${sign} ${suffix}` : sign;
  return `<span class="${cls}" dir="ltr">${escapeHtml(text)}</span>`;
}

function parseSummaryBullet(text: string): string | null {
  const unchanged = text.match(/^(.+?):\s*([\d,]+)\s*\(ללא שינוי\)$/);
  if (unchanged) {
    const value = unchanged[2]!.replace(/,/g, "");
    return `<div class="changelog-kpi changelog-kpi--neutral">
      <span class="changelog-kpi__label">${escapeHtml(unchanged[1]!.trim())}</span>
      <span class="changelog-kpi__value">${Number(value).toLocaleString("he-IL")}</span>
      <span class="changelog-kpi__meta">ללא שינוי</span>
    </div>`;
  }

  const delta = text.match(/^(.+?):\s*([\d,]+)\s*←\s*([\d,]+)\s*\(([+-]?\d+)\)$/);
  if (delta) {
    const n = Number(delta[4]);
    const before = Number(delta[2]!.replace(/,/g, "")).toLocaleString("he-IL");
    const after = Number(delta[3]!.replace(/,/g, "")).toLocaleString("he-IL");
    return `<div class="changelog-kpi${n > 0 ? " changelog-kpi--up" : n < 0 ? " changelog-kpi--down" : ""}">
      <span class="changelog-kpi__label">${escapeHtml(delta[1]!.trim())}</span>
      <span class="changelog-kpi__value">${after}</span>
      <span class="changelog-kpi__range">מ־${before} ל־${after}</span>
      ${deltaBadge(n)}
    </div>`;
  }

  const initial = text.match(/^(.+?):\s*([\d,]+)\s*\(מאגר ראשוני\)$/);
  if (initial) {
    return `<div class="changelog-kpi">
      <span class="changelog-kpi__label">${escapeHtml(initial[1]!.trim())}</span>
      <span class="changelog-kpi__value">${Number(initial[2]!.replace(/,/g, "")).toLocaleString("he-IL")}</span>
      <span class="changelog-kpi__meta">מאגר ראשוני</span>
    </div>`;
  }

  return null;
}

const STREET_DETAIL_PREVIEW = 30;

function parseCityCountRow(
  line: string,
  streetsAddedByCity?: Record<string, SyncStreetDelta[]>,
  streetsRemovedByCity?: Record<string, SyncStreetDelta[]>,
): string | null {
  const m = line.match(/^(.+?) \(קוד (\d+)\): (\d+) ← (\d+) \(([+-]?\d+) רחובות\)$/);
  if (!m) return null;
  const [, nameHe, code, before, after, deltaRaw] = m;
  const delta = Number(deltaRaw);
  const codeNum = Number(code);
  const cityUrl = cityPageUrl(codeNum);
  const added = delta > 0 ? streetsAddedByCity?.[String(codeNum)] ?? [] : [];
  const removed = delta < 0 ? streetsRemovedByCity?.[String(codeNum)] ?? [] : [];

  let detail = "";
  if (added.length > 0) detail += renderStreetsAddedDetailRow(added, cityUrl);
  if (removed.length > 0) detail += renderStreetsRemovedDetailRow(removed, cityUrl);

  return `<tr>
    <td class="changelog-delta__city">
      <a class="changelog-delta__link" href="${cityUrl}">${hebrewLabelHtml(nameHe!)}</a>
      <a class="changelog-delta__code" href="${cityUrl}" dir="ltr">${codeNum}</a>
    </td>
    <td class="changelog-delta__counts">
      <span class="changelog-count-range">מ־<span class="changelog-count changelog-count--before">${Number(before).toLocaleString("he-IL")}</span> ל־<span class="changelog-count changelog-count--after">${Number(after).toLocaleString("he-IL")}</span></span>
    </td>
    <td class="changelog-delta__change">${deltaBadge(delta, "רחובות")}</td>
  </tr>${detail}`;
}

function renderStreetsAddedDetailRow(
  streets: SyncStreetDelta[],
  cityUrl: string,
  colSpan = 3,
): string {
  const preview = streets.slice(0, STREET_DETAIL_PREVIEW);
  const rest = streets.length - preview.length;
  const items = preview
    .map(
      (s) =>
        `<li><a href="${streetPageUrl(s.nameHe)}">${hebrewLabelHtml(s.nameHe)}</a> <span class="changelog-street-code" dir="ltr">${s.code}</span></li>`,
    )
    .join("");
  return `<tr class="changelog-delta__detail-row">
    <td colspan="${colSpan}">
      <details class="changelog-streets-detail changelog-streets-detail--added">
        <summary>רחובות שנוספו (${streets.length.toLocaleString("he-IL")})</summary>
        <ul class="changelog-streets-detail__list">${items}</ul>
        ${rest > 0 ? `<p class="hint">ועוד ${rest.toLocaleString("he-IL")} ברשימת הרחובות — <a href="${cityUrl}#streets">לעמוד היישוב</a></p>` : ""}
      </details>
    </td>
  </tr>`;
}

function renderStreetsRemovedDetailRow(
  streets: SyncStreetDelta[],
  cityUrl: string,
  colSpan = 3,
): string {
  const preview = streets.slice(0, STREET_DETAIL_PREVIEW);
  const rest = streets.length - preview.length;
  const items = preview
    .map(
      (s) =>
        `<li><span class="changelog-street-removed">${hebrewLabelHtml(s.nameHe)}</span> <span class="changelog-street-code" dir="ltr">${s.code}</span> <span class="hint">(הוסר מהמאגר)</span></li>`,
    )
    .join("");
  return `<tr class="changelog-delta__detail-row">
    <td colspan="${colSpan}">
      <details class="changelog-streets-detail changelog-streets-detail--removed" open>
        <summary>רחובות שהוסרו (${streets.length.toLocaleString("he-IL")})</summary>
        <ul class="changelog-streets-detail__list">${items}</ul>
        ${rest > 0 ? `<p class="hint">ועוד ${rest.toLocaleString("he-IL")} רחובות שהוסרו בסנכרון זה.</p>` : ""}
        <p class="hint"><a href="${cityUrl}#streets">רשימת הרחובות הנוכחית בעמוד היישוב</a></p>
      </details>
    </td>
  </tr>`;
}

function parseCityAddedChip(line: string): string | null {
  const m = line.match(/^(.+?) \(קוד (\d+)\)$/);
  if (!m) return null;
  const code = Number(m[2]);
  return `<a class="changelog-chip changelog-chip--new" href="${cityPageUrl(code)}">${hebrewLabelHtml(m[1]!)} <span dir="ltr">${code}</span> <span class="badge-new">חדש</span></a>`;
}

function parseCityGainedRow(
  line: string,
  streetsAddedByCity?: Record<string, SyncStreetDelta[]>,
): string | null {
  const m = line.match(/^(.+?) \(קוד (\d+)\) — (\d+) רחובות חדש(?:ות|ים)$/);
  if (!m) return null;
  const code = Number(m[2]);
  const count = Number(m[3]);
  const cityUrl = cityPageUrl(code);
  const streets = streetsAddedByCity?.[String(code)] ?? [];
  return `<tr>
    <td><a href="${cityUrl}">${hebrewLabelHtml(m[1]!)}</a> <a class="changelog-delta__code" href="${cityUrl}" dir="ltr">${code}</a></td>
    <td>${deltaBadge(count, "רחובות חדשים")}</td>
  </tr>${streets.length > 0 ? renderStreetsAddedDetailRow(streets, cityUrl, 2) : ""}`;
}

function deltaTableHtml(rows: string[]): string {
  return `<div class="table-wrap">
    <table class="data-table changelog-deltas">
      <thead><tr><th>יישוב</th><th>מספר רחובות</th><th>שינוי</th></tr></thead>
      <tbody>${rows.join("")}</tbody>
    </table>
  </div>`;
}

function gainedTableHtml(rows: string[]): string {
  return `<div class="table-wrap">
    <table class="data-table changelog-deltas changelog-deltas--gained">
      <thead><tr><th>יישוב</th><th>נוסף</th></tr></thead>
      <tbody>${rows.join("")}</tbody>
    </table>
  </div>`;
}

function renamedTableHtml(rows: string[]): string {
  return `<div class="table-wrap">
    <table class="data-table changelog-deltas changelog-deltas--renamed">
      <thead><tr><th>יישוב</th><th>קוד רחוב</th><th>שם רשמי</th></tr></thead>
      <tbody>${rows.join("")}</tbody>
    </table>
  </div>`;
}

function parseCityRenameRow(line: string): string | null {
  const m = line.match(/^(.+?) \(קוד (\d+)\): רחוב (\d+) — (.+?) ← (.+)$/);
  if (!m) return null;
  const [, cityName, cityCode, streetCode, before, after] = m;
  const codeNum = Number(cityCode);
  const streetNum = Number(streetCode);
  const cityHref = cityPageUrl(codeNum);
  const streetHref = streetPageUrl(after!);
  return `<tr>
    <td class="changelog-delta__city">
      <a class="changelog-delta__link" href="${cityHref}">${hebrewLabelHtml(cityName!)}</a>
      <a class="changelog-delta__code" href="${cityHref}" dir="ltr">${codeNum}</a>
    </td>
    <td dir="ltr">${streetNum}</td>
    <td>
      <span class="changelog-street-renamed">${hebrewLabelHtml(before!)}</span>
      → <a href="${streetHref}">${hebrewLabelHtml(after!)}</a>
    </td>
  </tr>`;
}

/** Top-of-entry bullets only (ערים / רחובות / קבצים) — for overview teaser. */
export function renderChangelogSummaryKpis(body: string): string {
  const summaryKpis: string[] = [];
  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("### ")) break;
    if (!line.startsWith("- ")) continue;
    const kpi = parseSummaryBullet(line.slice(2).trim());
    if (kpi) summaryKpis.push(kpi);
  }
  if (!summaryKpis.length) return "";
  return `<div class="changelog-kpis">${summaryKpis.join("")}</div>`;
}

export function renderChangelogBodyRich(body: string, options?: ChangelogRenderOptions): string {
  const streetsAddedByCity = options?.streetsAddedByCity;
  const streetsRemovedByCity = options?.streetsRemovedByCity;
  const parts: string[] = [];
  const summaryKpis: string[] = [];
  let inList = false;
  let deltaRows: string[] | null = null;
  let gainedRows: string[] | null = null;
  let renamedRows: string[] | null = null;
  let addedChips: string[] | null = null;

  type Section = "summary" | "count" | "added" | "gained" | "renamed" | "other" | "skip";
  let section: Section = "summary";

  const isRedundantStatsSection = (title: string): boolean =>
    title.includes("ריכוז לפי מחוז") ||
    title.includes("יישובים עם הכי הרבה רחובות חדשים") ||
    title.includes("Regional rollup") ||
    title.includes("Top localities");

  const closeList = () => {
    if (inList) {
      parts.push("</ul>");
      inList = false;
    }
  };

  const flushSummary = () => {
    if (summaryKpis.length === 0) return;
    parts.push(`<div class="changelog-kpis">${summaryKpis.join("")}</div>`);
    summaryKpis.length = 0;
  };

  const flushDeltaTable = () => {
    if (!deltaRows || deltaRows.length === 0) {
      deltaRows = null;
      return;
    }
    parts.push(deltaTableHtml(deltaRows));
    deltaRows = null;
  };

  const flushGainedTable = () => {
    if (!gainedRows || gainedRows.length === 0) {
      gainedRows = null;
      return;
    }
    parts.push(gainedTableHtml(gainedRows));
    gainedRows = null;
  };

  const flushRenamedTable = () => {
    if (!renamedRows || renamedRows.length === 0) {
      renamedRows = null;
      return;
    }
    parts.push(renamedTableHtml(renamedRows));
    renamedRows = null;
  };

  const flushAddedChips = () => {
    if (!addedChips || addedChips.length === 0) {
      addedChips = null;
      return;
    }
    parts.push(`<div class="changelog-chips">${addedChips.join("")}</div>`);
    addedChips = null;
  };

  const startSection = () => {
    closeList();
    flushDeltaTable();
    flushGainedTable();
    flushRenamedTable();
    flushAddedChips();
    if (section === "summary") flushSummary();
  };

  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("### ")) {
      startSection();
      const title = trimmed.slice(4);
      if (isRedundantStatsSection(title)) {
        section = "skip";
        continue;
      }
      const countMatch = title.match(/^(.+?) \((\d+)\)$/);
      const heading = countMatch
        ? `${escapeHtml(displayHebrew(countMatch[1]!))} <span class="changelog-section__count">${countMatch[2]}</span>`
        : escapeHtml(displayHebrew(title));

      if (title.includes("שינוי במספר") || title.includes("Street count changes")) {
        section = "count";
        deltaRows = [];
        parts.push(`<h3 class="changelog-section__title">${heading}</h3>`);
        continue;
      }
      if (title.includes("ערים שנוספו") || title.includes("Cities added")) {
        section = "added";
        addedChips = [];
        parts.push(`<h3 class="changelog-section__title">${heading}</h3>`);
        continue;
      }
      if (title.includes("קיבלו רחובות") || title.includes("gained streets")) {
        section = "gained";
        gainedRows = [];
        parts.push(`<h3 class="changelog-section__title">${heading}</h3>`);
        continue;
      }
      if (title.includes("שינוי שם רחוב") || title.includes("Street renamed")) {
        section = "renamed";
        renamedRows = [];
        parts.push(`<h3 class="changelog-section__title">${heading}</h3>`);
        continue;
      }

      section = "other";
      parts.push(`<h3 class="changelog-section__title">${heading}</h3>`);
      continue;
    }

    if (section === "skip") continue;

    if (trimmed.startsWith("- ")) {
      const bullet = trimmed.slice(2);

      if (section === "summary") {
        const kpi = parseSummaryBullet(bullet);
        if (kpi) {
          summaryKpis.push(kpi);
          continue;
        }
        flushSummary();
        section = "other";
      }

      if (section === "count" && deltaRows) {
        const row = parseCityCountRow(bullet, streetsAddedByCity, streetsRemovedByCity);
        if (row) {
          deltaRows.push(row);
          continue;
        }
      }

      if (section === "added" && addedChips) {
        const chip = parseCityAddedChip(bullet);
        if (chip) {
          addedChips.push(chip);
          continue;
        }
      }

      if (section === "gained" && gainedRows) {
        const row = parseCityGainedRow(bullet, streetsAddedByCity);
        if (row) {
          gainedRows.push(row);
          continue;
        }
      }

      if (section === "renamed" && renamedRows) {
        const row = parseCityRenameRow(bullet);
        if (row) {
          renamedRows.push(row);
          continue;
        }
      }

      if (!inList) {
        parts.push('<ul class="changelog-fallback-list">');
        inList = true;
      }
      parts.push(`<li>${escapeHtml(displayHebrew(bullet))}</li>`);
      continue;
    }

    if (trimmed.startsWith("_") && trimmed.endsWith("_")) {
      startSection();
      section = "other";
      parts.push(`<p class="changelog-note"><em>${escapeHtml(trimmed.slice(1, -1))}</em></p>`);
      continue;
    }

    startSection();
    section = "other";
    parts.push(`<p>${escapeHtml(displayHebrew(trimmed))}</p>`);
  }

  startSection();
  flushSummary();
  flushDeltaTable();
  flushGainedTable();
  flushRenamedTable();
  flushAddedChips();
  closeList();

  return parts.join("\n");
}