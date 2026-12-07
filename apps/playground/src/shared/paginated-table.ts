import { normalizeHebrew } from "@il-address/core";

/** Client-side filter + pagination for a pre-rendered HTML table body. */
export function mountTableListControls(options: {
  table: HTMLTableElement;
  pageSize: number;
  searchInput?: HTMLInputElement;
  statusEl?: HTMLElement;
  prevBtn: HTMLButtonElement;
  nextBtn: HTMLButtonElement;
  matchRow?: (row: HTMLTableRowElement, query: string) => boolean;
}): { refreshRowList: () => void } {
  let allRows = [...options.table.querySelectorAll<HTMLTableRowElement>("tbody tr")];

  const refreshRowList = () => {
    allRows = [...options.table.querySelectorAll<HTMLTableRowElement>("tbody tr")];
    page = 1;
    render();
  };

  const defaultMatch = (row: HTMLTableRowElement, query: string) => {
    const q = query.trim();
    if (!q) return true;
    const raw = row.textContent ?? "";
    if (raw.includes(q)) return true;
    const nq = normalizeHebrew(q);
    if (!nq) return true;
    return normalizeHebrew(raw).includes(nq);
  };

  const matchRow = options.matchRow ?? defaultMatch;
  let query = options.searchInput?.value.trim() ?? "";
  let page = 1;

  const filteredRows = () => allRows.filter((row) => matchRow(row, query));

  const render = () => {
    const rows = filteredRows();
    const totalPages = Math.max(1, Math.ceil(rows.length / options.pageSize));
    if (page > totalPages) page = totalPages;

    allRows.forEach((row) => row.classList.add("hidden"));
    const start = (page - 1) * options.pageSize;
    rows.slice(start, start + options.pageSize).forEach((row) => row.classList.remove("hidden"));

    options.prevBtn.disabled = page <= 1;
    options.nextBtn.disabled = page >= totalPages;

    if (options.statusEl) {
      const total = rows.length;
      const showing = Math.min(options.pageSize, Math.max(0, total - start));
      const filterNote = query ? ` · סינון «${query}»` : "";
      options.statusEl.textContent =
        total === 0
          ? `אין תוצאות${filterNote}`
          : `${total.toLocaleString("he-IL")} שורות${filterNote} · מוצגות ${showing} · עמוד ${page} מתוך ${totalPages}`;
    }
  };

  options.prevBtn.addEventListener("click", () => {
    page -= 1;
    render();
  });
  options.nextBtn.addEventListener("click", () => {
    page += 1;
    render();
  });

  options.searchInput?.addEventListener("input", () => {
    query = options.searchInput!.value.trim();
    page = 1;
    render();
  });

  render();
  return { refreshRowList };
}

export type GeoTableSortMode = "name" | "streets-desc" | "population-desc" | "population-asc";

export function sortGeoCityTableRows(table: HTMLTableElement, mode: GeoTableSortMode): void {
  const tbody = table.tBodies[0];
  if (!tbody) return;
  const rows = [...tbody.rows];
  rows.sort((a, b) => {
    const nameA = a.dataset.sortName ?? "";
    const nameB = b.dataset.sortName ?? "";
    const streetsA = Number(a.dataset.sortStreets ?? "0");
    const streetsB = Number(b.dataset.sortStreets ?? "0");
    const popA = Number(a.dataset.sortPopulation ?? "0");
    const popB = Number(b.dataset.sortPopulation ?? "0");
    if (mode === "name") {
      return nameA.localeCompare(nameB, "he") || streetsB - streetsA;
    }
    if (mode === "streets-desc") {
      return streetsB - streetsA || nameA.localeCompare(nameB, "he");
    }
    if (mode === "population-desc") {
      return popB - popA || nameA.localeCompare(nameB, "he");
    }
  return popA - popB || nameA.localeCompare(nameB, "he");
  });
  for (const row of rows) tbody.appendChild(row);
}

export function mountGeoTableSortControl(
  table: HTMLTableElement,
  select: HTMLSelectElement,
  refreshRowList: () => void,
): void {
  select.addEventListener("change", () => {
    sortGeoCityTableRows(table, select.value as GeoTableSortMode);
    refreshRowList();
  });
}

/** @deprecated Use mountTableListControls */
export function mountPaginatedTable(
  options: Parameters<typeof mountTableListControls>[0],
): void {
  mountTableListControls(options);
}