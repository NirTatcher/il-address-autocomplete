import type { ChangelogEntry } from "./changelog";
import {
  changelogDateToSortKey,
  extractChangelogSyncMetrics,
  type ChangelogSyncMetrics,
} from "./changelog-sync-metrics";
import { formatNumber } from "./dataset-insights";
import { escapeHtml } from "./hebrew-display";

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

type TrendPanelConfig = {
  kind: "streets" | "cities";
  label: string;
  stroke: string;
  value: (m: ChangelogSyncMetrics) => number;
  delta: (m: ChangelogSyncMetrics) => number;
};

function renderTrendPanel(points: SyncTimelinePoint[], config: TrendPanelConfig): string {
  const w = 640;
  const h = 100;
  const pad = { top: 14, right: 20, bottom: 22, left: 44 };
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;

  const values = points.map((p) => config.value(p.metrics));
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const padV = Math.max(Math.round((maxV - minV) * 0.12), maxV * 0.002, 1);
  const y0 = minV - padV;
  const y1 = maxV + padV;

  const maxAbsDelta = Math.max(...points.map((p) => Math.abs(config.delta(p.metrics))), 1);
  const barMax = Math.min(innerH * 0.22, 20);

  const xAt = (i: number) =>
    points.length === 1 ? pad.left + innerW / 2 : pad.left + (i / (points.length - 1)) * innerW;
  const yAt = (v: number) => pad.top + innerH - ((v - y0) / (y1 - y0)) * innerH;

  const linePath = points
    .map((p, i) => {
      const x = xAt(i);
      const y = yAt(config.value(p.metrics));
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const yLow = pad.top + innerH;
  const dots = points
    .map((p, i) => {
      const x = xAt(i);
      const y = yAt(config.value(p.metrics));
      const d = config.delta(p.metrics);
      const barH = d !== 0 ? Math.max(3, (Math.abs(d) / maxAbsDelta) * barMax) : 0;
      const barFill = d > 0 ? "var(--sync-growth-up)" : d < 0 ? "var(--sync-growth-down)" : "none";
      const tip = `${p.date}: ${formatCompact(config.value(p.metrics))} (${d > 0 ? "+" : ""}${formatCompact(d)})`;
      return `<g>
        ${barH > 0 ? `<rect x="${(x - 4).toFixed(1)}" y="${(yLow - barH).toFixed(1)}" width="8" height="${barH.toFixed(1)}" fill="${barFill}" rx="2" opacity="0.9" />` : ""}
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" class="sync-growth-panel__dot" />
        <title>${escapeHtml(tip)}</title>
      </g>`;
    })
    .join("");

  const yLabels = [y0, y1]
    .map((v) => {
      const y = yAt(v);
      return `<text x="${pad.left - 8}" y="${y.toFixed(1)}" text-anchor="end" dominant-baseline="middle" class="sync-growth-panel__axis">${formatCompact(Math.round(v))}</text>`;
    })
    .join("");

  const colLinks = points
    .map((p, i) => {
      const x = xAt(i);
      const colW = points.length === 1 ? innerW : innerW / (points.length - 1);
      const left = points.length === 1 ? pad.left : i === 0 ? pad.left : i === points.length - 1 ? x - colW / 2 : x - colW / 2;
      const width = points.length === 1 ? colW : i === 0 || i === points.length - 1 ? colW / 2 + 8 : colW;
      return `<a href="${p.changesHref}" class="sync-growth-panel__col" style="left:${((left / w) * 100).toFixed(2)}%;width:${((width / w) * 100).toFixed(2)}%" title="${escapeHtml(`סנכרון ${p.date}`)}"><span class="visually-hidden">${escapeHtml(p.date)}</span></a>`;
    })
    .join("");

  const dateLabels = points
    .map((p, i) => {
      const x = xAt(i);
      return `<text x="${x.toFixed(1)}" y="${h - 4}" text-anchor="middle" class="sync-growth-panel__date">${escapeHtml(p.date)}</text>`;
    })
    .join("");

  return `<div class="sync-growth-panel sync-growth-panel--${config.kind}">
    <span class="sync-growth-panel__label">${config.label}</span>
    <div class="sync-growth-panel__wrap">
      <svg class="sync-growth-panel__svg" viewBox="0 0 ${w} ${h}" role="img" aria-hidden="true">
        <line x1="${pad.left}" y1="${yLow}" x2="${w - pad.right}" y2="${yLow}" class="sync-growth-panel__baseline" />
        <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${yLow}" class="sync-growth-panel__baseline" />
        ${yLabels}
        <path d="${linePath}" fill="none" class="sync-growth-panel__line" style="stroke:${config.stroke}" />
        ${dots}
        ${dateLabels}
      </svg>
      ${colLinks}
    </div>
  </div>`;
}

function renderGrowthCharts(points: SyncTimelinePoint[]): string {
  if (points.length < 2) return "";

  const streets = renderTrendPanel(points, {
    kind: "streets",
    label: "מגמת רחובות ייחודיים",
    stroke: "#4f46e5",
    value: (m) => m.streetsCount,
    delta: (m) => m.streetsDelta,
  });
  const cities = renderTrendPanel(points, {
    kind: "cities",
    label: "מגמת ערים רשומות",
    stroke: "#0284c7",
    value: (m) => m.citiesCount,
    delta: (m) => m.citiesDelta,
  });

  return `<div class="sync-growth" dir="ltr" aria-labelledby="sync-growth-heading">
    <h3 class="sync-growth__heading" id="sync-growth-heading">מגמה לאורך זמן</h3>
    <p class="sync-growth__note">שני גרפים נפרדים (סולמות שונים) · עמודות קטנות = שינוי באותו סנכרון · לחצו על נקודה או תאריך לפרוט</p>
    ${streets}
    ${cities}
  </div>`;
}

export function renderSyncDatasetTimeline(
  entries: ChangelogEntry[],
  options?: { id?: string; title?: string; hint?: string },
): string {
  const points = buildSyncTimelinePoints(entries);
  if (!points.length) return "";

  const id = options?.id ?? "sync-timeline";
  const latest = points[points.length - 1]!;

  const lead = `מאז הסנכרון הראשון ברשימה: מ־${formatNumber(points[0]!.metrics.streetsCount)} עד ${formatNumber(latest.metrics.streetsCount)} רחובות · מ־${formatNumber(points[0]!.metrics.citiesCount)} עד ${formatNumber(latest.metrics.citiesCount)} ערים.`;

  const growth = renderGrowthCharts(points);

  return `<figure class="sync-history" id="${id}">
    ${
      options?.title
        ? `<figcaption class="sync-history__title" id="${id}-title">${options.title}</figcaption>`
        : ""
    }
    <p class="sync-history__lead">${lead}</p>
    ${growth}
    <p class="hint sync-history__hint">לחצו על נקודה או תאריך בגרף לפרוט באותו סנכרון · <a href="/changes.html">כל יומן השינויים</a>.</p>
  </figure>`;
}