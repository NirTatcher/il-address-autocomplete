import type { ChangelogEntry } from "./changelog";
import {
  changelogDateToSortKey,
  extractChangelogSyncMetrics,
  type ChangelogSyncMetrics,
} from "./changelog-sync-metrics";
import { formatNumber } from "./dataset-insights";
import { escapeHtml } from "./hebrew-display";
import { expandSyncPointsForDemo } from "./sync-chart-demo";
import { streetNameChangeTotalsForDate } from "./sync-delta";

export type SyncTimelinePoint = {
  date: string;
  sortKey: number;
  anchorId: string;
  changesHref: string;
  metrics: ChangelogSyncMetrics;
};

export function buildSyncTimelinePoints(entries: ChangelogEntry[]): SyncTimelinePoint[] {
  const points: SyncTimelinePoint[] = [];
  for (const entry of entries) {
    const metrics = extractChangelogSyncMetrics(entry.body);
    if (!metrics) continue;
    points.push({
      date: entry.date,
      sortKey: changelogDateToSortKey(entry.date),
      anchorId: `sync-${entry.date.replaceAll("/", "-")}`,
      changesHref: `/changes.html#sync-${entry.date.replaceAll("/", "-")}`,
      metrics,
    });
  }
  points.sort((a, b) => a.sortKey - b.sortKey);
  return points;
}

function formatCompact(n: number): string {
  return n.toLocaleString("he-IL");
}

/** Shorter axis labels so dates fit on narrow screens (full date stays in chips + detail). */
function formatChartAxisDate(date: string): string {
  const m = date.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return date;
  return `${m[1]}/${m[2]}/${m[3]!.slice(-2)}`;
}

/** Beyond this count the chart grows horizontally and uses nearest-point interaction. */
const SCROLL_CHART_AT = 16;
/** Dropdown replaces date chips when there are many syncs. */
const DATE_SELECT_AT = 17;
/** Overview chart shows only the latest window; full history stays in the picker + changelog. */
const CHART_WINDOW_AT = 65;
const CHART_WINDOW_SIZE = 48;
const MIN_POINT_SPACING = 22;
const MAX_SCROLL_CHART_WIDTH = 960;

function chartCanvasWidth(n: number, pad: { left: number; right: number }, edgeInset: number): number {
  const base = 400;
  if (n <= SCROLL_CHART_AT) return base;
  const plotSpan = Math.max(0, (n - 1) * MIN_POINT_SPACING);
  const raw = pad.left + pad.right + 2 * edgeInset + plotSpan;
  return Math.min(MAX_SCROLL_CHART_WIDTH, raw);
}

function chartDisplayPoints(all: SyncTimelinePoint[]): {
  plot: SyncTimelinePoint[];
  windowed: boolean;
  windowStart: number;
} {
  if (all.length <= CHART_WINDOW_AT) {
    return { plot: all, windowed: false, windowStart: 0 };
  }
  const plot = all.slice(-CHART_WINDOW_SIZE);
  return { plot, windowed: true, windowStart: all.length - plot.length };
}

/** Fewer x-axis slots — labels positioned by %, not one grid column per point. */
function renderDateAxisLabels(points: SyncTimelinePoint[]): string {
  const n = points.length;
  const ticks: { i: number; align: string }[] = [];
  for (let i = 0; i < n; i++) {
    if (shouldShowDateLabel(i, n)) ticks.push({ i, align: i === 0 ? "start" : i === n - 1 ? "end" : "center" });
  }
  if (ticks.length === 0 && n > 0) ticks.push({ i: 0, align: "start" });
  return ticks
    .map(({ i, align }) => {
      const pct = n === 1 ? 50 : (i / (n - 1)) * 100;
      const p = points[i]!;
      return `<span class="sync-growth-panel__date-tick sync-growth-panel__date-tick--placed" style="left: ${pct.toFixed(2)}%; text-align: ${align}">${escapeHtml(formatChartAxisDate(p.date))}</span>`;
    })
    .join("");
}

/** Cap readable x-axis labels (~first, ~last, evenly spaced between). */
function shouldShowDateLabel(i: number, n: number): boolean {
  if (n <= 12) return true;
  if (i === 0 || i === n - 1) return true;
  const maxMiddle = 5;
  const step = Math.max(1, Math.ceil((n - 2) / maxMiddle));
  return i % step === 0;
}

function dotRadius(n: number): number {
  if (n <= 16) return 6;
  if (n <= 48) return 4;
  return 2;
}

function chartDesc(config: LinePanelConfig, points: SyncTimelinePoint[]): string {
  if (points.length <= 14) {
    return points.map((p) => `${p.date}: ${formatCompact(config.value(p.metrics))}`).join(", ");
  }
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return `${points.length} סנכרונים מ־${first.date} עד ${last.date}`;
}

function formatDeltaBadge(delta: number): string {
  if (delta === 0) {
    return `<span class="sync-growth-panel__tip-delta sync-growth-panel__tip-delta--flat">ללא שינוי</span>`;
  }
  const sign = delta > 0 ? "+" : "";
  const cls =
    delta > 0
      ? "sync-growth-panel__tip-delta sync-growth-panel__tip-delta--up"
      : "sync-growth-panel__tip-delta sync-growth-panel__tip-delta--down";
  return `<span class="${cls}" dir="ltr">${sign}${formatCompact(delta)}</span>`;
}

function renderRemovedStreetsTableRow(date: string): string {
  const totals = streetNameChangeTotalsForDate(date);
  if (!totals || totals.removed <= 0) return "";
  return `<tr class="sync-detail__row sync-detail__row--removed">
      <th scope="row" class="sync-detail__metric">שמות רחובות שהוסרו</th>
      <td class="sync-detail__total sync-detail__total--na" aria-hidden="true">—</td>
      <td class="sync-detail__delta">${formatDeltaBadge(-totals.removed)}</td>
    </tr>`;
}

function renderDetailTableRow(
  kind: "streets" | "cities" | "files",
  label: string,
  total: number,
  delta: number,
): string {
  return `<tr class="sync-detail__row sync-detail__row--${kind}">
      <th scope="row" class="sync-detail__metric">${escapeHtml(label)}</th>
      <td class="sync-detail__total" dir="ltr">${formatCompact(total)}</td>
      <td class="sync-detail__delta">${formatDeltaBadge(delta)}</td>
    </tr>`;
}

export function renderSyncDetailHtml(p: SyncTimelinePoint): string {
  const m = p.metrics;
  const rows = [
    renderDetailTableRow("streets", "רחובות ייחודיים", m.streetsCount, m.streetsDelta),
    renderRemovedStreetsTableRow(p.date),
    renderDetailTableRow("cities", "יישובים רשומים", m.citiesCount, m.citiesDelta),
    renderDetailTableRow("files", "יישובים בקובץ רחובות", m.streetFilesCount, m.streetFilesDelta),
  ].join("");
  return `<article class="sync-detail">
        <header class="sync-detail__head">
          <time class="sync-detail__date" dir="ltr">${escapeHtml(p.date)}</time>
          <p class="sync-detail__subtitle">סה״כ = גובה הנקודה בקו · שינוי = פס הצבע מתחת לנקודה</p>
        </header>
        <table class="sync-detail__table">
          <colgroup>
            <col class="sync-detail__col-metric" />
            <col class="sync-detail__col-total" />
            <col class="sync-detail__col-delta" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">מדד</th>
              <th scope="col">סה״כ</th>
              <th scope="col">שינוי</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <a class="sync-detail__link" href="${p.changesHref}">רשימות רחובות ופרטים ביומן</a>
      </article>`;
}

/** @deprecated Alias for stored templates */
export function renderCombinedSyncTipHtml(p: SyncTimelinePoint): string {
  return renderSyncDetailHtml(p);
}

type LinePanelConfig = {
  kind: "streets" | "cities";
  label: string;
  stroke: string;
  value: (m: ChangelogSyncMetrics) => number;
  delta: (m: ChangelogSyncMetrics) => number;
};

function syncAriaLabel(p: SyncTimelinePoint): string {
  const m = p.metrics;
  const part = (label: string, total: number, delta: number) =>
    `${formatCompact(total)} ${label} (${delta >= 0 ? "+" : ""}${formatCompact(delta)})`;
  return `סנכרון ${p.date}: ${part("רחובות", m.streetsCount, m.streetsDelta)} · ${part("יישובים", m.citiesCount, m.citiesDelta)}`;
}

function renderLineTrendPanel(points: SyncTimelinePoint[], config: LinePanelConfig): string {
  const h = 132;
  const pad = { top: 22, right: 12, bottom: 10, left: 48 };
  const n = points.length;
  const edgeInset = n <= 4 ? 14 : 8;
  const w = chartCanvasWidth(n, pad, edgeInset);
  const wide = n > SCROLL_CHART_AT;
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;
  const dotR = dotRadius(n);

  const values = points.map((p) => config.value(p.metrics));
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const padV = Math.max(Math.round((maxV - minV) * 0.1), maxV * 0.002, 1);
  const y0 = minV - padV;
  const y1 = maxV + padV;

  const maxAbsDelta = Math.max(...points.map((p) => Math.abs(config.delta(p.metrics))), 1);
  const deltaBarMax = Math.min(innerH * 0.18, 18);
  const bandW =
    n > 48 ? Math.max(3, Math.min(6, (innerW - 2 * edgeInset) / n - 1)) : n > 10 ? 10 : 16;

  const xAt = (i: number) => {
    if (n === 1) return pad.left + innerW / 2;
    const plotW = innerW - 2 * edgeInset;
    return pad.left + edgeInset + (i / (n - 1)) * plotW;
  };
  const yAt = (v: number) => pad.top + innerH - ((v - y0) / (y1 - y0)) * innerH;

  const yLow = pad.top + innerH;

  const linePath = points
    .map((p, i) => {
      const x = xAt(i);
      const y = yAt(config.value(p.metrics));
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const bands = points
    .map((p, i) => {
      const x = xAt(i);
      const bx = Math.max(pad.left, Math.min(x - bandW / 2, w - pad.right - bandW));
      return `<rect class="sync-growth-panel__band" data-sync-date="${escapeHtml(p.date)}" x="${bx.toFixed(1)}" y="${pad.top}" width="${bandW}" height="${innerH}" rx="3" />`;
    })
    .join("");

  const pointGroups = points
    .map((p, i) => {
      const x = xAt(i);
      const total = config.value(p.metrics);
      const y = yAt(total);
      const d = config.delta(p.metrics);
      const barH = d !== 0 ? Math.max(2, (Math.abs(d) / maxAbsDelta) * deltaBarMax) : 0;
      const barFill = d > 0 ? "var(--sync-growth-up)" : d < 0 ? "var(--sync-growth-down)" : "none";
      const hitR = wide ? 0 : 20;
      const tab = wide ? -1 : 0;
      return `<g class="sync-line-point" data-sync-date="${escapeHtml(p.date)}" data-sync-x="${(x / w).toFixed(5)}" tabindex="${tab}" role="graphics-symbol" aria-label="${escapeHtml(syncAriaLabel(p))}">
        ${barH > 0 ? `<rect x="${(x - 4).toFixed(1)}" y="${(yLow - barH).toFixed(1)}" width="8" height="${barH.toFixed(1)}" fill="${barFill}" rx="2" opacity="0.92" pointer-events="none" />` : ""}
        ${hitR > 0 ? `<circle class="sync-line-point__hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${hitR}" fill="transparent" />` : ""}
        <circle class="sync-growth-panel__dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${dotR}" pointer-events="none" />
        <title>${escapeHtml(syncAriaLabel(p))}</title>
      </g>`;
    })
    .join("");

  const yTickValues =
    minV === maxV ? [minV] : [maxV, minV];
  const yLabels = yTickValues
    .map((v) => {
      const y = yAt(v);
      return `<text x="${(pad.left - 6).toFixed(1)}" y="${y.toFixed(1)}" text-anchor="end" dominant-baseline="middle" class="sync-growth-panel__axis">${formatCompact(v)}</text>`;
    })
    .join("");

  const dateTicks =
    n > 12
      ? renderDateAxisLabels(points)
      : points
          .map((p, i) => {
            const align = i === 0 ? "start" : i === n - 1 ? "end" : "center";
            return `<span class="sync-growth-panel__date-tick" style="text-align: ${align}">${escapeHtml(formatChartAxisDate(p.date))}</span>`;
          })
          .join("");
  const datesClass =
    n > 12 ? "sync-growth-panel__dates sync-growth-panel__dates--placed" : "sync-growth-panel__dates";

  const desc = chartDesc(config, points);
  const wrapClass = wide ? " sync-growth-panel__wrap--wide" : "";

  return `<div class="sync-growth-panel sync-growth-panel--${config.kind}${wide ? " sync-growth-panel--wide" : ""}">
    <span class="sync-growth-panel__label">${config.label}</span>
    <div class="sync-growth-panel__wrap${wrapClass}" style="--sync-chart-w: ${w}">
      <svg class="sync-growth-panel__svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHtml(config.label)}">
        <title>${escapeHtml(config.label)}</title>
        <desc>${escapeHtml(desc)}</desc>
        <line x1="${pad.left}" y1="${yLow}" x2="${w - pad.right}" y2="${yLow}" class="sync-growth-panel__baseline" />
        <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${yLow}" class="sync-growth-panel__baseline" />
        ${yLabels}
        <g class="sync-growth-panel__bands">${bands}</g>
        <path d="${linePath}" fill="none" class="sync-growth-panel__line" style="stroke:${config.stroke}" pointer-events="none" />
        ${pointGroups}
        ${wide ? `<rect class="sync-growth-panel__plot-hit" x="${pad.left}" y="${pad.top}" width="${(innerW).toFixed(1)}" height="${innerH}" fill="transparent" />` : ""}
      </svg>
      <div class="${datesClass}"${n <= 12 ? ` style="--sync-date-cols: ${n}"` : ""} dir="ltr" aria-hidden="true">${dateTicks}</div>
    </div>
  </div>`;
}

function renderGrowthCharts(points: SyncTimelinePoint[]): string {
  if (points.length < 2) return "";

  const { plot, windowed, windowStart } = chartDisplayPoints(points);

  const streets = renderLineTrendPanel(plot, {
    kind: "streets",
    label: "מגמת רחובות ייחודיים (סה״כ במאגר)",
    stroke: "#4f46e5",
    value: (m) => m.streetsCount,
    delta: (m) => m.streetsDelta,
  });
  const cities = renderLineTrendPanel(plot, {
    kind: "cities",
    label: "מגמת יישובים רשומים (סה״כ במאגר)",
    stroke: "#0284c7",
    value: (m) => m.citiesCount,
    delta: (m) => m.citiesDelta,
  });

  const dateChips = points
    .map(
      (p) =>
        `<button type="button" class="sync-growth__date-chip" data-sync-date="${escapeHtml(p.date)}" dir="ltr">${escapeHtml(p.date)}</button>`,
    )
    .join("");

  const latest = points[points.length - 1]!;
  const wide = plot.length > SCROLL_CHART_AT;
  const useDateSelect = points.length >= DATE_SELECT_AT;
  const datePicker = useDateSelect
    ? `<div class="sync-growth__date-picker">
        <label class="sync-growth__date-select-label">
          <span class="sync-growth__date-select-text">סנכרון</span>
          <select class="sync-growth__date-select" dir="ltr" aria-label="בחירת תאריך סנכרון">
            ${[...points]
              .reverse()
              .map(
                (p) =>
                  `<option value="${escapeHtml(p.date)}"${p.date === latest.date ? " selected" : ""}>${escapeHtml(p.date)}</option>`,
              )
              .join("")}
          </select>
        </label>
      </div>`
    : `<div class="sync-growth__date-row" role="group" aria-label="תאריכי סנכרון">${dateChips}</div>`;
  const pointsJson = JSON.stringify(
    points.map((p) => ({
      date: p.date,
      changesHref: p.changesHref,
      metrics: p.metrics,
    })),
  ).replace(/</g, "\\u003c");

  const scrollNote = wide
    ? `<p class="sync-growth__note sync-growth__note--scroll">גללו אופקית בגרף; הרחפה או הקשה בוחרת תאריך בטווח המוצג.</p>`
    : "";

  const windowNote = windowed
    ? `<p class="sync-growth__note sync-growth__note--window">מוצגים ${plot.length} הסנכרונים האחרונים מתוך ${points.length}. לרשימה המלאה — תפריט הסנכרון למעלה או <a href="/changes.html">יומן השינויים</a>.</p>`
    : "";

  return `<div class="sync-growth${wide ? " sync-growth--wide-chart" : ""}${useDateSelect ? " sync-growth--date-select" : ""}${windowed ? " sync-growth--windowed" : ""}" dir="rtl" aria-labelledby="sync-growth-heading" data-default-sync-date="${escapeHtml(latest.date)}" data-sync-point-count="${points.length}" data-chart-window-start="${windowStart}" data-chart-window-size="${plot.length}">
    <h3 class="sync-growth__heading" id="sync-growth-heading">מגמה לאורך זמן</h3>
    <p class="sync-growth__note sync-growth__note--wide">הקו = סה״כ במאגר · צבע מתחת לנקודה = שינוי באותו סנכרון · בחרו נקודה לפאנל הפרטים</p>
    <p class="sync-growth__note sync-growth__note--compact">הקו = גודל המאגר; העמודה הצבעונית = שינוי באותו סנכרון. הקישו על נקודה או תאריך לפירוט.</p>
    ${windowNote}
    ${scrollNote}
    ${datePicker}
    <div class="sync-growth__layout">
      <div class="sync-growth__charts-scroll">
        <div class="sync-growth__charts">
          ${streets}
          ${cities}
        </div>
      </div>
      <aside class="sync-growth__detail" aria-live="polite">
        <div class="sync-growth__detail-body"></div>
      </aside>
    </div>
    <script type="application/json" class="sync-growth__points-data">${pointsJson}</script>
  </div>`;
}

export function renderSyncDatasetTimeline(
  entries: ChangelogEntry[],
  options?: {
    id?: string;
    title?: string;
    hint?: string;
    demoPointCount?: number;
    /** Omit inline changelog link when the page shows a primary button below. */
    compactFooterHint?: boolean;
  },
): string {
  let points = buildSyncTimelinePoints(entries);
  if (!points.length) return "";

  const demoTarget = options?.demoPointCount ?? 0;
  const isDemo = demoTarget >= 2;
  if (isDemo) {
    points = expandSyncPointsForDemo(points, demoTarget);
  }

  const id = options?.id ?? "sync-timeline";
  const latest = points[points.length - 1]!;

  const lead = isDemo
    ? `תצוגת דמו: ${points.length} סנכרונים מסונתזים בטווח התאריכים של המאגר (לצורך בדיקת הגרף). הנתונים האמיתיים ביומן השינויים.`
    : `מאז הסנכרון הראשון ברשימה: מ־${formatNumber(points[0]!.metrics.streetsCount)} עד ${formatNumber(latest.metrics.streetsCount)} רחובות · מ־${formatNumber(points[0]!.metrics.citiesCount)} עד ${formatNumber(latest.metrics.citiesCount)} יישובים.`;

  const growth = renderGrowthCharts(points);

  const demoBanner = isDemo
    ? `<p class="sync-history__demo-banner" role="status">מצב דמו — הוסיפו <code dir="ltr">?syncDemo=${demoTarget}</code> לכתובת. הסירו את הפרמטר לחזרה לנתונים אמיתיים.</p>`
    : "";

  return `<figure class="sync-history${isDemo ? " sync-history--demo" : ""}" id="${id}">
    ${
      options?.title
        ? `<figcaption class="sync-history__title" id="${id}-title">${options.title}</figcaption>`
        : ""
    }
    ${demoBanner}
    <p class="sync-history__lead">${lead}</p>
    ${growth}
    <p class="hint sync-history__hint">${
      options?.compactFooterHint
        ? "רחפו או הקישו על נקודה לסיכום הסנכרון."
        : 'רחפו או הקישו על נקודה לסיכום הסנכרון · <a href="/changes.html">כל יומן השינויים</a>.'
    }</p>
  </figure>`;
}