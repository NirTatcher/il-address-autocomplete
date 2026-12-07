import { formatNumber } from "./dataset-insights";
import { streetPageUrl } from "./data-urls";
import { denseRankedStreetRows } from "./top-street-names";
import { copyToClipboard, downloadText } from "./export";
import {
  findStreetNameExact,
  loadStreetNameIndex,
} from "./street-name-index";

export type StreetRankRow = { nameHe: string; localityCount: number };

function explorerUrl(nameHe: string): string {
  return streetPageUrl(nameHe);
}

export function renderStreetRankTable(
  rows: StreetRankRow[],
  options: {
    limit?: number;
    title: string;
    hint?: string;
    tableId?: string;
    showCopyAll?: boolean;
  },
): string {
  const limit = options.limit ?? 10;
  const ranked = denseRankedStreetRows(rows).slice(0, limit);
  if (!ranked.length) return "";

  const tieAt = (rank: number, count: number) =>
    ranked.filter((r) => r.rank === rank && r.row.localityCount === count).length > 1;

  const body = ranked
    .map(
      ({ rank, row }) => {
        const tie = tieAt(rank, row.localityCount);
        return `<tr>
        <td>${tie ? `${rank}=` : rank}</td>
        <td><a href="${explorerUrl(row.nameHe)}">${row.nameHe}</a></td>
        <td>${formatNumber(row.localityCount)}</td>
        <td class="data-table__actions">
          <a class="btn btn--small" href="${explorerUrl(row.nameHe)}">פרטים</a>
          <button type="button" class="btn btn--small" data-export-street-cities="${encodeURIComponent(row.nameHe)}">יישובים CSV</button>
        </td>
      </tr>`;
      },
    )
    .join("\n");

  const copyBtn = options.showCopyAll
    ? `<button type="button" class="btn btn--small" data-copy-street-rank-table="${options.tableId ?? "rank"}">העתק טבלה</button>`
    : "";

  return `<section class="street-rank-table" aria-labelledby="${options.tableId ?? "street-rank"}-heading">
    <div class="street-rank-table__head">
      <h3 id="${options.tableId ?? "street-rank"}-heading">${options.title}</h3>
      ${copyBtn}
    </div>
    ${options.hint ? `<p class="hint">${options.hint}</p>` : ""}
    <div class="table-wrap" id="${options.tableId ?? "street-rank"}-wrap">
      <table class="data-table" data-street-rank-table="${options.tableId ?? "rank"}">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">שם רחוב</th>
            <th scope="col">יישובים</th>
            <th scope="col">פעולות</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  </section>`;
}

function rankTableCsv(rows: StreetRankRow[]): string {
  const header = "rank,nameHe,localityCount";
  const lines = rows.map((r, i) => `${i + 1},${csvCell(r.nameHe)},${r.localityCount}`);
  return [header, ...lines].join("\n");
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function mountStreetRankTableActions(
  root: ParentNode,
  rows: StreetRankRow[],
  getCityName: (code: number) => string,
  options?: { filterCityCodes?: Set<number> },
): void {
  root.querySelectorAll<HTMLButtonElement>("[data-copy-street-rank-table]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await copyToClipboard(rankTableCsv(rows));
      if (ok) {
        const prev = btn.textContent;
        btn.textContent = "הועתק!";
        window.setTimeout(() => {
          btn.textContent = prev;
        }, 1400);
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-export-street-cities]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const name = decodeURIComponent(btn.dataset.exportStreetCities ?? "");
      if (!name) return;
      btn.disabled = true;
      try {
        const index = await loadStreetNameIndex();
        const entry = findStreetNameExact(index, name);
        if (!entry) return;
        let codes = entry.cityCodes;
        if (options?.filterCityCodes) {
          codes = codes.filter((c) => options.filterCityCodes!.has(c));
        }
        const lines = [
          "city_code,city_name",
          ...codes.map((c) => `${c},${csvCell(getCityName(c))}`),
        ];
        const suffix = options?.filterCityCodes ? "-region" : "";
        downloadText(
          `street-${name}${suffix}-localities.csv`,
          lines.join("\n"),
          "text/csv;charset=utf-8",
        );
      } finally {
        btn.disabled = false;
      }
    });
  });
}