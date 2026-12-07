import { normalizeHebrew } from "@il-address/core";
import { formatNumber } from "./dataset-insights";
import { streetPageUrl } from "./data-urls";
import { absoluteUrl } from "./site-meta";
import type { StreetNameIndexEntry, StreetNameIndexFile } from "./street-name-index";
import {
  denseRankedStreetRows,
  formatTopStreetLeadersSentence,
  leaderChipHtml,
  topTierStreetNames,
} from "./top-street-names";

const PAGE_SIZE = 50;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function rowHtml(entry: StreetNameIndexEntry, globalRank: number, tie: boolean): string {
  const name = escapeHtml(entry.nameHe);
  const top = globalRank <= 3 ? ` data-table__rank--top${globalRank}` : "";
  const rankLabel = tie ? `${globalRank}=` : String(globalRank);
  return `<tr>
        <td class="data-table__rank${top}" dir="ltr">${rankLabel}</td>
        <td><a class="street-rankings__name" href="${streetPageUrl(entry.nameHe)}"><bdi class="hebrew-label" dir="auto">${name}</bdi></a></td>
        <td class="data-table__count">${formatNumber(entry.localityCount)}</td>
        <td class="data-table__actions"><a class="btn btn--small btn--ghost" href="${streetPageUrl(entry.nameHe)}">פרטים</a></td>
      </tr>`;
}

/** Paginated, filterable national street-name rankings (client-side). */
export function mountStreetNameRankings(
  root: HTMLElement,
  index: StreetNameIndexFile,
): void {
  let tableFilter = "";
  let page = 1;
  let multiOnly = false;

  const denseRanks = denseRankedStreetRows(index.entries);
  const rankByName = new Map(denseRanks.map((r) => [r.row.nameHe, r]));
  const tieAtRank = (rank: number, count: number) =>
    denseRanks.some((r) => r.rank === rank && r.row.localityCount === count) &&
    denseRanks.filter((r) => r.rank === rank && r.row.localityCount === count).length > 1;

  const filtered = (): StreetNameIndexEntry[] => {
    const q = tableFilter.trim();
    let list = multiOnly
      ? index.entries.filter((e) => e.localityCount >= 2)
      : index.entries;
    if (!q) return list;
    const nq = normalizeHebrew(q);
    return list.filter((e) => {
      if (e.nameHe.includes(q)) return true;
      if (!nq) return true;
      return normalizeHebrew(e.nameHe).includes(nq);
    });
  };

  const updateList = () => {
    const list = filtered();
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (page > totalPages) page = totalPages;
    const slice = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const tbody = root.querySelector<HTMLTableSectionElement>("#street-rankings-table tbody");
    const status = root.querySelector<HTMLElement>("#street-rankings-status");
    const prev = root.querySelector<HTMLButtonElement>("#street-rankings-prev");
    const next = root.querySelector<HTMLButtonElement>("#street-rankings-next");
    if (!tbody || !status || !prev || !next) return;

    tbody.innerHTML = slice
      .map((entry) => {
        const hit = rankByName.get(entry.nameHe);
        const globalRank = hit?.rank ?? 0;
        const tie = hit ? tieAtRank(hit.rank, hit.row.localityCount) : false;
        return rowHtml(entry, globalRank, tie);
      })
      .join("\n");

    const filterNote = tableFilter.trim()
      ? ` · סינון «${tableFilter.trim()}»`
      : multiOnly
        ? " · רק שמות ב־2+ יישובים"
        : "";
    status.textContent = `${formatNumber(list.length)} שמות ברשימה${filterNote} · עמוד ${page} מתוך ${totalPages}`;
    prev.disabled = page <= 1;
    next.disabled = page >= totalPages;
  };

  let filterTimer = 0;
  root.querySelector<HTMLInputElement>("#street-rankings-filter")?.addEventListener("input", (e) => {
    tableFilter = (e.target as HTMLInputElement).value;
    page = 1;
    window.clearTimeout(filterTimer);
    filterTimer = window.setTimeout(updateList, 180);
  });

  root.querySelector<HTMLInputElement>("#street-rankings-multi-only")?.addEventListener("change", (e) => {
    multiOnly = (e.target as HTMLInputElement).checked;
    page = 1;
    updateList();
  });

  root.querySelector<HTMLButtonElement>("#street-rankings-prev")?.addEventListener("click", () => {
    page -= 1;
    updateList();
  });
  root.querySelector<HTMLButtonElement>("#street-rankings-next")?.addEventListener("click", () => {
    page += 1;
    updateList();
  });

  updateList();
}

export function renderStreetRankingsSection(index: StreetNameIndexFile): string {
  const tier = topTierStreetNames(index.entries);
  const tie = tier.length > 1;
  const leaders = tier
    .slice(0, 6)
    .map((row) => leaderChipHtml(row, 1, tie))
    .join("");

  return `<section class="card card--rankings" id="street-rankings">
      <div class="street-rankings__head">
        <div>
          <h2>דירוג לפי מספר יישובים</h2>
          <p class="section-lead street-rankings__lead">חיפוש בטבלה או מעבר ל«פרטים» — התפלגות מחוזות וייצוא יישובים.</p>
        </div>
        <span class="street-rankings__stat">${formatNumber(index.entryCount)} שמות במאגר</span>
      </div>
      ${
        leaders
          ? `<div class="street-rankings__leaders">
        <span class="street-rankings__leaders-label">בראש הדירוג</span>
        <div class="street-rankings__leader-row">${leaders}</div>
      </div>`
          : ""
      }
      <div class="street-rankings__toolbar table-toolbar">
        <label class="field field--grow street-rankings__filter">
          <span class="label">סינון</span>
          <input type="search" id="street-rankings-filter" class="input input--search input--rtl" placeholder="הקלידו שם רחוב…" autocomplete="off" />
        </label>
        <label class="field field--check street-rankings__multi">
          <input type="checkbox" id="street-rankings-multi-only" />
          <span class="label">רק ב־<span dir="ltr">2+</span> יישובים</span>
        </label>
      </div>
      <p class="street-rankings__status" id="street-rankings-status"></p>
      <div class="table-wrap table-wrap--flush">
        <table class="data-table data-table--rankings" id="street-rankings-table">
          <thead>
            <tr><th scope="col">#</th><th scope="col">שם רחוב</th><th scope="col">יישובים</th><th scope="col"><span class="visually-hidden">פעולות</span></th></tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="btn-row catalog-pager street-rankings__pager">
        <button type="button" class="btn" id="street-rankings-prev">הקודם</button>
        <button type="button" class="btn" id="street-rankings-next">הבא</button>
      </div>
    </section>`;
}

export function buildTopStreetNamesJsonLd(
  entries: StreetNameIndexEntry[],
  limit = 10,
): object {
  if (!entries.length) return { "@type": "WebPage", name: "שמות רחוב" };
  const ranked = denseRankedStreetRows(entries).slice(0, limit);
  return {
    "@type": "ItemList",
    name: "שמות רחוב נפוצים בישראל",
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    numberOfItems: ranked.length,
    itemListElement: ranked.map(({ rank, row }) => ({
      "@type": "ListItem",
      position: rank,
      name: row.nameHe,
      url: absoluteUrl(streetPageUrl(row.nameHe)),
    })),
    description: formatTopStreetLeadersSentence(entries, { context: "במאגר" }),
  };
}