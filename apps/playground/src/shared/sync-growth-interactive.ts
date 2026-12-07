import {
  renderSyncDetailHtml,
  type SyncTimelinePoint,
} from "./sync-timeline-chart";

let documentDismissBound = false;

const pointCache = new WeakMap<Element, SyncTimelinePoint[]>();

type StoredSyncPoint = {
  date: string;
  changesHref: string;
  metrics: SyncTimelinePoint["metrics"];
};

function usesDockedReadout(): boolean {
  return window.matchMedia("(max-width: 639px), (hover: none)").matches;
}

function isWideGrowth(growth: Element): boolean {
  return growth.classList.contains("sync-growth--wide-chart");
}

function syncDateFromEl(el: Element): string | null {
  if (el instanceof HTMLElement && el.dataset.syncDate) return el.dataset.syncDate;
  return el.getAttribute("data-sync-date");
}

function defaultSyncDate(growth: Element): string | null {
  return growth.getAttribute("data-default-sync-date");
}

function hydratePoint(p: StoredSyncPoint): SyncTimelinePoint {
  return {
    date: p.date,
    changesHref: p.changesHref,
    metrics: p.metrics,
    sortKey: 0,
    anchorId: `sync-${p.date.replaceAll("/", "-")}`,
  };
}

function growthPoints(growth: Element): SyncTimelinePoint[] {
  let cached = pointCache.get(growth);
  if (cached) return cached;
  const script = growth.querySelector(".sync-growth__points-data");
  if (!script?.textContent?.trim()) {
    cached = [];
  } else {
    try {
      const raw = JSON.parse(script.textContent) as StoredSyncPoint[];
      cached = raw.map(hydratePoint);
    } catch {
      cached = [];
    }
  }
  pointCache.set(growth, cached);
  return cached;
}

function showSyncDetail(growth: Element, date: string): void {
  const body = growth.querySelector<HTMLElement>(".sync-growth__detail-body");
  if (!body) return;
  if (body.dataset.syncDate === date) return;
  const point = growthPoints(growth).find((p) => p.date === date);
  if (!point) return;
  body.dataset.syncDate = date;
  body.classList.add("is-sync-detail-updating");
  body.innerHTML = renderSyncDetailHtml(point);
  requestAnimationFrame(() => {
    body.classList.remove("is-sync-detail-updating");
  });
}

function applySyncFocus(growth: Element, date: string): void {
  growth.setAttribute("data-focused-sync", date);
  for (const el of growth.querySelectorAll<Element>(
    ".sync-line-point, .sync-growth-panel__band, .sync-growth__date-chip",
  )) {
    const match = syncDateFromEl(el) === date;
    if (el.classList.contains("sync-growth__date-chip")) {
      el.classList.toggle("is-active", match);
    } else {
      el.classList.toggle("is-sync-highlight", match);
    }
  }
  for (const select of growth.querySelectorAll<HTMLSelectElement>(".sync-growth__date-select")) {
    if (select.value !== date) select.value = date;
  }
}

function focusSync(growth: Element, date: string): void {
  applySyncFocus(growth, date);
  showSyncDetail(growth, date);
}

function revertToDefault(growth: Element): void {
  const fallback = defaultSyncDate(growth);
  if (fallback) focusSync(growth, fallback);
}

function toggleSync(growth: Element, date: string): void {
  const fallback = defaultSyncDate(growth);
  const wasFocused = growth.getAttribute("data-focused-sync") === date;
  if (wasFocused) {
    if (fallback) focusSync(growth, fallback);
    return;
  }
  focusSync(growth, date);
}

function chartWindowMeta(growth: Element): { start: number; size: number } {
  const total = growthPoints(growth).length;
  const size = Number(growth.getAttribute("data-chart-window-size")) || total;
  const start = Number(growth.getAttribute("data-chart-window-start")) || 0;
  return { start, size: Math.min(size, total - start) };
}

function nearestSyncDateFromClientX(
  growth: Element,
  svg: SVGSVGElement,
  clientX: number,
): string | null {
  const all = growthPoints(growth);
  if (!all.length) return null;
  const rect = svg.getBoundingClientRect();
  if (rect.width <= 0) return null;

  const { start, size } = chartWindowMeta(growth);
  const slice = all.slice(start, start + size);
  if (!slice.length) return null;

  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const localIdx =
    slice.length === 1 ? 0 : Math.min(slice.length - 1, Math.round(ratio * (slice.length - 1)));
  return slice[localIdx]?.date ?? null;
}

function scrollChartsToLatest(growth: Element): void {
  const scroller = growth.querySelector<HTMLElement>(".sync-growth__charts-scroll");
  if (!scroller || !isWideGrowth(growth)) return;
  requestAnimationFrame(() => {
    const max = scroller.scrollWidth - scroller.clientWidth;
    scroller.scrollLeft = max > 0 ? max : 0;
  });
}

/** Line charts: stable detail panel + linked highlight. */
export function initSyncGrowthPanels(root: ParentNode = document): void {
  for (const growth of root.querySelectorAll(".sync-growth")) {
    const fallback = defaultSyncDate(growth);
    if (fallback) focusSync(growth, fallback);
    scrollChartsToLatest(growth);

    for (const point of growth.querySelectorAll<SVGGElement>(".sync-line-point")) {
      point.addEventListener("pointerenter", () => {
        if (usesDockedReadout() || isWideGrowth(growth)) return;
        const date = syncDateFromEl(point);
        if (date) focusSync(growth, date);
      });

      point.addEventListener("click", (event) => {
        if ((event.target as HTMLElement).closest("a")) return;
        if (isWideGrowth(growth)) return;
        if (!usesDockedReadout()) return;
        event.preventDefault();
        const date = syncDateFromEl(point);
        if (date) toggleSync(growth, date);
      });

      point.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        const date = syncDateFromEl(point);
        if (date) toggleSync(growth, date);
      });
    }

    if (isWideGrowth(growth)) {
      for (const svg of growth.querySelectorAll<SVGSVGElement>(".sync-growth-panel__svg")) {
        svg.addEventListener("pointermove", (event) => {
          if (usesDockedReadout()) return;
          if (event.pointerType === "touch") return;
          const date = nearestSyncDateFromClientX(growth, svg, event.clientX);
          if (date) focusSync(growth, date);
        });

        svg.addEventListener(
          "click",
          (event) => {
            if ((event.target as HTMLElement).closest("a")) return;
            const date = nearestSyncDateFromClientX(growth, svg, event.clientX);
            if (!date) return;
            event.preventDefault();
            if (usesDockedReadout()) toggleSync(growth, date);
            else focusSync(growth, date);
          },
          { capture: true },
        );
      }
    }

    for (const chip of growth.querySelectorAll<HTMLButtonElement>(".sync-growth__date-chip")) {
      chip.addEventListener("click", (event) => {
        event.preventDefault();
        const date = syncDateFromEl(chip);
        if (date) toggleSync(growth, date);
      });
    }

    for (const select of growth.querySelectorAll<HTMLSelectElement>(".sync-growth__date-select")) {
      select.addEventListener("change", () => {
        const date = select.value;
        if (date) focusSync(growth, date);
      });
    }

    growth.addEventListener("pointerleave", (event) => {
      if (usesDockedReadout()) return;
      const related = (event as PointerEvent).relatedTarget;
      if (related instanceof Node && growth.contains(related)) return;
      revertToDefault(growth);
    });
  }

  if (!documentDismissBound) {
    documentDismissBound = true;
    document.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      if (target.closest(".sync-growth")) return;
      root.querySelectorAll(".sync-growth").forEach((growth) => revertToDefault(growth));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      root.querySelectorAll(".sync-growth").forEach((growth) => revertToDefault(growth));
    });
  }
}