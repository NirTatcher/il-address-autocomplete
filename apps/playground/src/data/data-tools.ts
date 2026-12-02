import {
  loadStreets,
  searchCities,
  searchStreets,
  type City,
  type DataManifest,
  type Street,
} from "@il-address/core";
import {
  trackBrowseCity,
  trackBrowseRegion,
  trackDataTab,
  trackExportAction,
  trackExportBrowseJump,
} from "../shared/analytics";
import { copyToClipboard, downloadText } from "../shared/export";
import {
  buildDatasetExport,
  estimateUtf8Bytes,
  filterCitiesByRegion,
  formatExportBytes,
  loadAllStreetsFlat,
  previewExportText,
  type ExportOutputFormat,
  type ExportScope,
  type FlatStreetRow,
} from "../shared/export-formats";
import { mountCityPicker } from "./city-picker";

const BROWSE_PAGE_SIZE = 80;
export type DataPanel = "overview" | "browse" | "export";

type ToolContext = {
  cities: City[];
  manifest: DataManifest;
  onNavigate: (panel: DataPanel) => void;
  onExportStreets?: (city: City) => void;
};

function renderStreetRow(street: Street): string {
  const aliasHtml =
    street.aliases.length > 0
      ? `<div class="street-row__aliases">${street.aliases
          .map((a) => `<span class="chip chip--alias">${a}</span>`)
          .join("")}</div>`
      : `<span class="street-row__no-alias">אין כינויים רשומים</span>`;

  return `<article class="street-row">
    <header class="street-row__head">
      <strong>${street.nameHe}</strong>
      <span class="street-row__code" dir="ltr">קוד ${street.code}</span>
    </header>
    ${aliasHtml}
  </article>`;
}

export function mountDataTabs(root: HTMLElement): void {
  const tabs = root.querySelectorAll<HTMLButtonElement>("[data-data-tab]");
  const panels = root.querySelectorAll<HTMLElement>("[data-data-panel]");

  const activate = (id: DataPanel) => {
    tabs.forEach((tab) => {
      const active = tab.dataset.dataTab === id;
      tab.classList.toggle("data-tabs__tab--active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    panels.forEach((panel) => {
      panel.classList.toggle("hidden", panel.dataset.dataPanel !== id);
    });
    if (location.hash !== `#${id}`) {
      history.replaceState(null, "", `#${id}`);
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const id = tab.dataset.dataTab as DataPanel;
      activate(id);
      trackDataTab(id);
    });
  });

  const fromHash = location.hash.replace("#", "");
  if (fromHash === "aliases") activate("browse");
  else if (fromHash === "overview" || fromHash === "browse" || fromHash === "export") {
    activate(fromHash);
  } else activate("overview");
}

type StreetSort = "name" | "code" | "aliases";

function sortStreets(streets: Street[], mode: StreetSort): Street[] {
  const copy = [...streets];
  if (mode === "code") {
    copy.sort((a, b) => a.code - b.code);
    return copy;
  }
  if (mode === "aliases") {
    copy.sort((a, b) => {
      const diff = b.aliases.length - a.aliases.length;
      if (diff !== 0) return diff;
      return a.nameHe.localeCompare(b.nameHe, "he");
    });
    return copy;
  }
  copy.sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
  return copy;
}

export function mountBrowsePanel(panel: HTMLElement, ctx: ToolContext): {
  openCity: (city: City) => void;
} {
  const cityInput = panel.querySelector<HTMLInputElement>("#browse-city-input")!;
  const cityList = panel.querySelector<HTMLUListElement>("#browse-city-suggestions")!;
  const filterInput = panel.querySelector<HTMLInputElement>("#browse-street-filter")!;
  const sortSelect = panel.querySelector<HTMLSelectElement>("#browse-street-sort")!;
  const toolbar = panel.querySelector<HTMLElement>("#browse-toolbar")!;
  const status = panel.querySelector<HTMLElement>("#browse-status")!;
  const list = panel.querySelector<HTMLElement>("#browse-street-list")!;
  const loadMore = panel.querySelector<HTMLButtonElement>("#browse-load-more")!;
  const exportStreetsBtn = panel.querySelector<HTMLButtonElement>("#browse-export-streets");
  const regionSelect = panel.querySelector<HTMLSelectElement>("#browse-region")!;
  let allStreets: Street[] = [];
  let visible = BROWSE_PAGE_SIZE;
  let currentCity: City | null = null;

  const getSort = (): StreetSort => sortSelect.value as StreetSort;

  const renderList = async () => {
    if (!currentCity) return;

    const q = filterInput.value.trim();
    const sortedSource = sortStreets(
      q
        ? await searchStreets(currentCity.code, q, { limit: 500, minQueryLength: 1 })
        : allStreets,
      getSort(),
    );

    const slice = sortedSource.slice(0, visible);
    list.innerHTML = slice.map((s) => renderStreetRow(s)).join("");

    const total = sortedSource.length;
    const sortLabel =
      getSort() === "name"
        ? "א׳–ב׳"
        : getSort() === "code"
          ? "קוד רחוב"
          : "כינויים";
    status.textContent = q
      ? `${currentCity.nameHe}: ${total.toLocaleString("he-IL")} תוצאות לסינון «${q}» (מיון: ${sortLabel})`
      : `${currentCity.nameHe}: מוצגים ${slice.length} מתוך ${total.toLocaleString("he-IL")} רחובות (מיון: ${sortLabel})`;

    loadMore.classList.toggle("hidden", visible >= total);
    loadMore.textContent = visible < total ? `הצג עוד (${total - visible} נוספים)` : "";
  };

  const syncExportButton = () => {
    if (!exportStreetsBtn) return;
    exportStreetsBtn.disabled = !currentCity;
  };

  const resetForNoCity = () => {
    currentCity = null;
    allStreets = [];
    toolbar.classList.add("hidden");
    filterInput.value = "";
    filterInput.disabled = true;
    sortSelect.disabled = true;
    list.innerHTML = "";
    loadMore.classList.add("hidden");
    status.textContent = "בחרו ישוב כדי להציג רחובות.";
    syncExportButton();
  };

  const loadCity = async (city: City) => {
    currentCity = city;
    visible = BROWSE_PAGE_SIZE;
    filterInput.value = "";
    filterInput.disabled = false;
    sortSelect.disabled = false;
    toolbar.classList.remove("hidden");
    status.textContent = "טוען רשימת רחובות…";
    list.innerHTML = "";
    allStreets = await loadStreets(city.code);
    trackBrowseCity(city.code);
    syncExportButton();
    if (!allStreets.length) {
      status.textContent = `${city.nameHe}: אין רחובות במאגר.`;
      return;
    }
    await renderList();
  };

  const getBrowseRegion = (): string => regionSelect.value;

  const searchBrowseCities = (query: string): City[] => {
    const region = getBrowseRegion();
    const inRegion = region
      ? ctx.cities.filter((c) => c.regionName === region)
      : ctx.cities;
    const q = query.trim();
    if (!q) {
      return [...inRegion]
        .sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"))
        .slice(0, 30);
    }
    const matches = searchCities(q, { limit: 25 });
    return region ? matches.filter((c) => c.regionName === region) : matches;
  };

  const picker = mountCityPicker({
    input: cityInput,
    list: cityList,
    placeholder: "הקלידו שם ישוב או בחרו מרשימה…",
    search: searchBrowseCities,
    onSelect: (city) => {
      if (city) void loadCity(city);
      else resetForNoCity();
    },
  });

  regionSelect.addEventListener("change", () => {
    trackBrowseRegion(regionSelect.value);
    const city = picker.getCity();
    if (city && getBrowseRegion() && city.regionName !== getBrowseRegion()) {
      resetForNoCity();
      cityInput.value = "";
    }
    picker.refreshSuggestions();
  });

  exportStreetsBtn?.addEventListener("click", () => {
    if (currentCity && ctx.onExportStreets) {
      trackExportBrowseJump();
      ctx.onExportStreets(currentCity);
    }
  });

  filterInput.addEventListener("input", () => {
    visible = BROWSE_PAGE_SIZE;
    void renderList();
  });

  sortSelect.addEventListener("change", () => {
    visible = BROWSE_PAGE_SIZE;
    void renderList();
  });

  loadMore.addEventListener("click", () => {
    visible += BROWSE_PAGE_SIZE;
    void renderList();
  });

  panel.querySelectorAll<HTMLButtonElement>("[data-quick-city]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const code = Number(btn.dataset.quickCity);
      const city = ctx.cities.find((c) => c.code === code);
      if (city) {
        regionSelect.value = city.regionName;
        picker.setCity(city);
        void loadCity(city);
      }
    });
  });

  return {
    openCity(city: City) {
      ctx.onNavigate("browse");
      regionSelect.value = city.regionName;
      picker.setCity(city);
      void loadCity(city);
    },
  };
}

const EXPORT_PREVIEW_MAX = 5000;

export function mountExportPanel(
  panel: HTMLElement,
  ctx: ToolContext,
): { openCityStreets: (city: City) => void } {
  const scopeRadios = panel.querySelectorAll<HTMLInputElement>('input[name="export-scope"]');
  const formatSelect = panel.querySelector<HTMLSelectElement>("#export-format")!;
  const regionSelect = panel.querySelector<HTMLSelectElement>("#export-region")!;
  const cityField = panel.querySelector<HTMLElement>("#export-city-field")!;
  const cityInput = panel.querySelector<HTMLInputElement>("#export-city-input")!;
  const cityList = panel.querySelector<HTMLUListElement>("#export-city-suggestions")!;
  const status = panel.querySelector<HTMLElement>("#export-status")!;
  const preview = panel.querySelector<HTMLTextAreaElement>("#export-preview")!;
  const copyBtn = panel.querySelector<HTMLButtonElement>("#export-copy")!;
  const dlBtn = panel.querySelector<HTMLButtonElement>("#export-download")!;

  let flatStreetsAll: FlatStreetRow[] | null = null;
  let flatLoadPromise: Promise<FlatStreetRow[]> | null = null;
  let lastBuilt: { text: string; filename: string; mime: string } | null = null;
  let exportCity: City | null = null;
  let exportCityStreets: Street[] | null = null;

  const getScope = (): ExportScope =>
    (panel.querySelector<HTMLInputElement>('input[name="export-scope"]:checked')?.value ??
      "cities") as ExportScope;

  const getFormat = (): ExportOutputFormat => formatSelect.value as ExportOutputFormat;

  const getRegion = (): string => regionSelect.value;

  const filteredCities = (): City[] => filterCitiesByRegion(ctx.cities, getRegion());

  const syncScopeUi = () => {
    const scope = getScope();
    cityField.classList.toggle("hidden", scope !== "city-streets");
    regionSelect.disabled = scope === "city-streets";
  };

  const ensureFlatStreetsAll = async (): Promise<FlatStreetRow[]> => {
    if (flatStreetsAll) return flatStreetsAll;
    if (flatLoadPromise) return flatLoadPromise;
    flatLoadPromise = loadAllStreetsFlat(ctx.cities, ctx.manifest, loadStreets, {
      onProgress: (done, total) => {
        status.textContent = `טוען רחובות… ${done.toLocaleString("he-IL")} / ${total.toLocaleString("he-IL")} יישובים`;
      },
    }).then((rows) => {
      flatStreetsAll = rows;
      return rows;
    });
    return flatLoadPromise;
  };

  const streetRowsForRegion = async (): Promise<FlatStreetRow[]> => {
    const cities = filteredCities();
    const region = getRegion();

    if (!region) {
      return ensureFlatStreetsAll();
    }

    if (flatStreetsAll) {
      const codes = new Set(cities.map((c) => c.code));
      return flatStreetsAll.filter((row) => codes.has(row.city.code));
    }

    status.textContent = `טוען רחובות במחוז ${region}…`;
    return loadAllStreetsFlat(cities, ctx.manifest, loadStreets, {
      cityCodes: cities.map((c) => c.code),
      onProgress: (done, total) => {
        status.textContent = `טוען רחובות… ${done.toLocaleString("he-IL")} / ${total.toLocaleString("he-IL")} יישובים`;
      },
    });
  };

  const setActionsEnabled = (enabled: boolean) => {
    copyBtn.disabled = !enabled;
    dlBtn.disabled = !enabled;
  };

  const refresh = async () => {
    const scope = getScope();
    const format = getFormat();
    const region = getRegion();
    const cities = filteredCities();
    syncScopeUi();

    if (scope === "city-streets") {
      if (!exportCity) {
        preview.value = "";
        status.textContent = "בחרו ישוב לייצוא רחובות.";
        setActionsEnabled(false);
        return;
      }
      exportCityStreets = exportCityStreets ?? (await loadStreets(exportCity.code));
      lastBuilt = buildDatasetExport({
        scope,
        format,
        cities,
        streetRows: null,
        singleCity: exportCity,
        singleStreets: exportCityStreets,
        regionLabel: "",
      });
      const bytes = estimateUtf8Bytes(lastBuilt.text);
      status.textContent = `${exportCity.nameHe}: ${exportCityStreets.length.toLocaleString("he-IL")} רחובות · ${formatExportBytes(bytes)}`;
      preview.value = previewExportText(lastBuilt.text, EXPORT_PREVIEW_MAX);
      setActionsEnabled(lastBuilt.text.length > 0);
      return;
    }

    if (scope === "cities-with-streets") {
      setActionsEnabled(false);
      preview.value = "";
      const rows = await streetRowsForRegion();
      if (!rows.length) {
        status.textContent = "אין רחובות לייצוא בבחירה הנוכחית.";
        return;
      }
      lastBuilt = buildDatasetExport({
        scope,
        format,
        cities,
        streetRows: rows,
        singleCity: null,
        singleStreets: null,
        regionLabel: region,
      });
      const bytes = estimateUtf8Bytes(lastBuilt.text);
      const regionNote = region ? ` · מחוז ${region}` : "";
      status.textContent = `${rows.length.toLocaleString("he-IL")} שורות (ישוב + רחוב)${regionNote} · ${formatExportBytes(bytes)}`;
      preview.value = previewExportText(lastBuilt.text, EXPORT_PREVIEW_MAX);
      setActionsEnabled(lastBuilt.text.length > 0);
      return;
    }

    lastBuilt = buildDatasetExport({
      scope: "cities",
      format,
      cities,
      streetRows: null,
      singleCity: null,
      singleStreets: null,
      regionLabel: region,
    });
    const bytes = estimateUtf8Bytes(lastBuilt.text);
    const regionNote = region ? ` · מחוז ${region}` : "";
    status.textContent =
      format === "text"
        ? `${cities.length.toLocaleString("he-IL")} שמות ישוב${regionNote} · ${formatExportBytes(bytes)}`
        : `${cities.length.toLocaleString("he-IL")} ישובים${regionNote} · ${formatExportBytes(bytes)}`;
    preview.value = previewExportText(lastBuilt.text, EXPORT_PREVIEW_MAX);
    setActionsEnabled(lastBuilt.text.length > 0);
  };

  const exportPicker = mountCityPicker({
    input: cityInput,
    list: cityList,
    placeholder: "הקלידו שם ישוב",
    onSelect: async (city) => {
      exportCity = city;
      exportCityStreets = city ? await loadStreets(city.code) : null;
      void refresh();
    },
  });

  scopeRadios.forEach((r) => r.addEventListener("change", () => void refresh()));
  formatSelect.addEventListener("change", () => void refresh());
  regionSelect.addEventListener("change", () => void refresh());

  copyBtn.addEventListener("click", async () => {
    if (!lastBuilt?.text) return;
    const ok = await copyToClipboard(lastBuilt.text);
    if (ok) {
      trackExportAction("copy", getScope(), getFormat());
      copyBtn.textContent = "הועתק!";
      window.setTimeout(() => {
        copyBtn.textContent = "העתק הכל";
      }, 1500);
    }
  });

  dlBtn.addEventListener("click", () => {
    if (!lastBuilt) return;
    trackExportAction("download", getScope(), getFormat());
    downloadText(lastBuilt.filename, lastBuilt.text, lastBuilt.mime);
  });

  syncScopeUi();
  void refresh();

  return {
    openCityStreets(city: City) {
      ctx.onNavigate("export");
      const radio = panel.querySelector<HTMLInputElement>('input[name="export-scope"][value="city-streets"]');
      if (radio) {
        radio.checked = true;
      }
      syncScopeUi();
      exportPicker.setCity(city);
      exportCity = city;
      exportCityStreets = null;
      void loadStreets(city.code).then((streets) => {
        exportCityStreets = streets;
        void refresh();
      });
    },
  };
}