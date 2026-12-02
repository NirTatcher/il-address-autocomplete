import { cityPageUrl } from "./data-urls";
import { displayHebrew, escapeHtml, hebrewLabelHtml } from "./hebrew-display";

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

function parseCityCountRow(line: string): string | null {
  const m = line.match(/^(.+?) \(קוד (\d+)\): (\d+) ← (\d+) \(([+-]?\d+) רחובות\)$/);
  if (!m) return null;
  const [, nameHe, code, before, after, deltaRaw] = m;
  const delta = Number(deltaRaw);
  const codeNum = Number(code);
  const cityUrl = cityPageUrl(codeNum);
  return `<tr>
    <td class="changelog-delta__city">
      <a class="changelog-delta__link" href="${cityUrl}">${hebrewLabelHtml(nameHe!)}</a>
      <a class="changelog-delta__code" href="${cityUrl}" dir="ltr">${codeNum}</a>
    </td>
    <td class="changelog-delta__counts">
      <span class="changelog-count-range">מ־<span class="changelog-count changelog-count--before">${Number(before).toLocaleString("he-IL")}</span> ל־<span class="changelog-count changelog-count--after">${Number(after).toLocaleString("he-IL")}</span></span>
    </td>
    <td class="changelog-delta__change">${deltaBadge(delta, "רחובות")}</td>
  </tr>`;
}

function parseCityAddedChip(line: string): string | null {
  const m = line.match(/^(.+?) \(קוד (\d+)\)$/);
  if (!m) return null;
  const code = Number(m[2]);
  return `<a class="changelog-chip" href="${cityPageUrl(code)}">${hebrewLabelHtml(m[1]!)} <span dir="ltr">${code}</span></a>`;
}

function parseCityGainedRow(line: string): string | null {
  const m = line.match(/^(.+?) \(קוד (\d+)\) — (\d+) רחובות חדשות$/);
  if (!m) return null;
  const code = Number(m[2]);
  const count = Number(m[3]);
  const cityUrl = cityPageUrl(code);
  return `<tr>
    <td><a href="${cityUrl}">${hebrewLabelHtml(m[1]!)}</a> <a class="changelog-delta__code" href="${cityUrl}" dir="ltr">${code}</a></td>
    <td>${deltaBadge(count, "רחובות חדשות")}</td>
  </tr>`;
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

export function renderChangelogBodyRich(body: string): string {
  const parts: string[] = [];
  const summaryKpis: string[] = [];
  let inList = false;
  let deltaRows: string[] | null = null;
  let gainedRows: string[] | null = null;
  let addedChips: string[] | null = null;

  type Section = "summary" | "count" | "added" | "gained" | "other";
  let section: Section = "summary";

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
    flushAddedChips();
    if (section === "summary") flushSummary();
  };

  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("### ")) {
      startSection();
      const title = trimmed.slice(4);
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

      section = "other";
      parts.push(`<h3 class="changelog-section__title">${heading}</h3>`);
      continue;
    }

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
        const row = parseCityCountRow(bullet);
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
        const row = parseCityGainedRow(bullet);
        if (row) {
          gainedRows.push(row);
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
  flushAddedChips();
  closeList();

  return parts.join("\n");
}