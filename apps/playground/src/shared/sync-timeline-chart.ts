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

export function renderSyncDatasetTimeline(
  entries: ChangelogEntry[],
  options?: { id?: string; title?: string; hint?: string },
): string {
  const points = buildSyncTimelinePoints(entries);
  if (!points.length) return "";

  const id = options?.id ?? "sync-timeline";
  const w = 640;
  const h = 220;
  const pad = { top: 20, right: 20, bottom: 44, left: 52 };
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;

  const streetCounts = points.map((p) => p.metrics.streetsCount);
  const minY = Math.min(...streetCounts);
  const maxY = Math.max(...streetCounts);
  const yPad = Math.max(Math.round((maxY - minY) * 0.08), maxY * 0.002, 1);
  const y0 = minY - yPad;
  const y1 = maxY + yPad;

  const maxDelta = Math.max(...points.map((p) => Math.abs(p.metrics.streetsDelta)), 1);
  const barMaxH = Math.min(innerH * 0.22, 36);

  const xAt = (i: number) => {
    if (points.length === 1) return pad.left + innerW / 2;
    return pad.left + (i / (points.length - 1)) * innerW;
  };
  const yAt = (value: number) => pad.top + innerH - ((value - y0) / (y1 - y0)) * innerH;

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(p.metrics.streetsCount).toFixed(1)}`)
    .join(" ");

  const yTicks = [y0, y1].map((v) => ({
    v,
    y: yAt(v),
    label: formatCompact(Math.round(v)),
  }));

  const markers = points
    .map((p, i) => {
      const x = xAt(i);
      const y = yAt(p.metrics.streetsCount);
      const delta = p.metrics.streetsDelta;
      const barH = delta !== 0 ? Math.max(4, (Math.abs(delta) / maxDelta) * barMaxH) : 0;
      const barY = pad.top + innerH - barH;
      const barFill = delta > 0 ? "var(--sync-timeline-up)" : delta < 0 ? "var(--sync-timeline-down)" : "transparent";
      const isLatest = i === points.length - 1;
      const title = `${p.date}: ${formatCompact(p.metrics.streetsCount)} רחובות${
        delta !== 0 ? ` (${delta > 0 ? "+" : ""}${formatCompact(delta)})` : ""
      }`;
      const extra =
        p.metrics.citiesDelta !== 0 || p.metrics.streetFilesDelta !== 0
          ? ` · ערים ${p.metrics.citiesDelta > 0 ? "+" : ""}${p.metrics.citiesDelta}`
          : "";

      return `<g class="sync-timeline__point${isLatest ? " sync-timeline__point--latest" : ""}">
        ${
          barH > 0
            ? `<rect class="sync-timeline__delta-bar" x="${(x - 5).toFixed(1)}" y="${barY.toFixed(1)}" width="10" height="${barH.toFixed(1)}" fill="${barFill}" rx="2" />`
            : ""
        }
        <a href="${p.changesHref}" class="sync-timeline__mark-link">
          <circle class="sync-timeline__dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isLatest ? 6 : 5}" />
          <title>${escapeHtml(title + extra)}</title>
        </a>
        <text class="sync-timeline__x-label" x="${x.toFixed(1)}" y="${h - 10}" text-anchor="middle">${escapeHtml(p.date)}</text>
      </g>`;
    })
    .join("");

  const ariaLabel = points
    .map((p) => {
      const d = p.metrics.streetsDelta;
      const deltaText = d === 0 ? "ללא שינוי ברחובות" : `${d > 0 ? "+" : ""}${formatNumber(d)} רחובות`;
      return `${p.date}: ${formatNumber(p.metrics.streetsCount)} רחובות, ${deltaText}`;
    })
    .join("; ");

  const latest = points[points.length - 1]!;
  const lead = `סנכרון אחרון (${latest.date}): ${formatNumber(latest.metrics.streetsCount)} רחובות ייחודיים${
    latest.metrics.streetsDelta !== 0
      ? ` (${latest.metrics.streetsDelta > 0 ? "+" : ""}${formatNumber(latest.metrics.streetsDelta)} מאז הסנכרון הקודם)`
      : ""
  }.`;

  return `<figure class="sync-timeline" id="${id}" dir="ltr">
    ${
      options?.title
        ? `<figcaption class="sync-timeline__title" id="${id}-title">${options.title}</figcaption>`
        : ""
    }
    <p class="sync-timeline__lead">${lead}</p>
    <svg class="sync-timeline__svg" viewBox="0 0 ${w} ${h}" role="img" aria-describedby="${id}-desc"${
      options?.title ? ` aria-labelledby="${id}-title"` : ""
    }>
      <desc id="${id}-desc">${escapeHtml(ariaLabel)}</desc>
      <line class="sync-timeline__axis" x1="${pad.left}" y1="${pad.top + innerH}" x2="${w - pad.right}" y2="${pad.top + innerH}" />
      ${yTicks
        .map(
          (t) => `<g class="sync-timeline__y-tick">
        <line x1="${pad.left}" y1="${t.y.toFixed(1)}" x2="${w - pad.right}" y2="${t.y.toFixed(1)}" class="sync-timeline__grid" />
        <text x="${pad.left - 8}" y="${t.y.toFixed(1)}" text-anchor="end" dominant-baseline="middle" class="sync-timeline__y-label">${t.label}</text>
      </g>`,
        )
        .join("")}
      <path class="sync-timeline__line" d="${linePath}" fill="none" />
      ${markers}
    </svg>
    <ul class="sync-timeline__legend" role="list">
      <li><span class="sync-timeline__legend-swatch sync-timeline__legend-swatch--line"></span> סך רחובות ייחודיים במאגר</li>
      <li><span class="sync-timeline__legend-swatch sync-timeline__legend-swatch--up"></span> שינוי בסנכרון (עמודה)</li>
    </ul>
    ${options?.hint ? `<p class="hint sync-timeline__hint">${options.hint}</p>` : ""}
  </figure>`;
}