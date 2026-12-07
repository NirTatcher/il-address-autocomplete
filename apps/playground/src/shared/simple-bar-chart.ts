import { formatNumber } from "./dataset-insights";
import { displayHebrew, hebrewLabelHtml } from "./hebrew-display";

export type BarChartItem = {
  label: string;
  value: number;
  href?: string;
};

export function renderHorizontalBarChart(
  items: BarChartItem[],
  options?: { title?: string; hint?: string; id?: string },
): string {
  if (!items.length) return "";
  const max = Math.max(...items.map((i) => i.value), 1);
  const id = options?.id ?? "bar-chart";
  const rows = items
    .map((item) => {
      const pct = Math.round((item.value / max) * 100);
      const labelInner = item.href
        ? `<a href="${item.href}">${hebrewLabelHtml(item.label)}</a>`
        : hebrewLabelHtml(item.label);
      return `<li class="bar-chart__row">
        <span class="bar-chart__label">${labelInner}</span>
        <span class="bar-chart__track" role="presentation"><span class="bar-chart__fill" style="width:${pct}%"></span></span>
        <span class="bar-chart__value">${formatNumber(item.value)}</span>
      </li>`;
    })
    .join("");

  return `<figure class="bar-chart" id="${id}" dir="ltr" aria-labelledby="${id}-title">
    ${options?.title ? `<figcaption class="bar-chart__title" id="${id}-title">${options.title}</figcaption>` : ""}
    <ul class="bar-chart__list" role="list">${rows}</ul>
    ${options?.hint ? `<p class="hint bar-chart__hint">${options.hint}</p>` : ""}
  </figure>`;
}

export function cityStreetBarItems(
  cities: { nameHe: string; code: number; streetCount: number }[],
  limit = 10,
): BarChartItem[] {
  return [...cities]
    .filter((c) => c.streetCount > 0)
    .sort((a, b) => b.streetCount - a.streetCount || a.nameHe.localeCompare(b.nameHe, "he"))
    .slice(0, limit)
    .map((c) => ({
      label: c.nameHe,
      value: c.streetCount,
      href: `/city.html?code=${c.code}`,
    }));
}

export function regionStreetBarItems(
  regions: { regionName: string; streetCount: number }[],
  limit = 8,
): BarChartItem[] {
  return [...regions]
    .sort((a, b) => b.streetCount - a.streetCount)
    .slice(0, limit)
    .map((r) => ({
      label: r.regionName,
      value: r.streetCount,
      href: `/regions.html?region=${encodeURIComponent(displayHebrew(r.regionName))}`,
    }));
}