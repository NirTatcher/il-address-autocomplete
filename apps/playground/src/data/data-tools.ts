import { loadStreets, type City, type DataManifest, type Street } from "@il-address/core";
import { trackExportAction } from "../shared/analytics";
import { copyToClipboard, downloadText } from "../shared/export";
import { cityCouncilMeta } from "../shared/council-urls";
import {
  buildDatasetExport,
  estimateUtf8Bytes,
  filterCitiesForExport,
  formatExportBytes,
  loadAllStreetsFlat,
  previewExportText,
  type ExportGeoFilter,
  type ExportOutputFormat,
  type ExportScope,
  type FlatStreetRow,
} from "../shared/export-formats";
import { mountCityPicker } from "./city-picker";

export type ExportToolContext = {
  cities: City[];
  manifest: DataManifest;
  onGeoFilterChange?: (filter: ExportGeoFilter) => void;
};

const EXPORT_PREVIEW_MAX = 5000;

export function mountExportPanel(
  panel: HTMLElement,
  ctx: ExportToolContext,
): { openCityStreets: (city: City) => void } {
  const scopeRadios = panel.querySelectorAll<HTMLInputElement>('input[name="export-scope"]');
  const formatSelect = panel.querySelector<HTMLSelectElement>("#export-format")!;
  const regionSelect = panel.querySelector<HTMLSelectElement>("#export-region")!;
  const councilSelect = panel.querySelector<HTMLSelectElement>("#export-council")!;
  const cityField = panel.querySelector<HTMLElement>("#export-city-field")!;
  const cityInput = panel.querySelector<HTMLInputElement>("#export-city-input")!;
  const cityList = panel.querySelector<HTMLUListElement>("#export-city-suggestions")!;
  const status = panel.querySelector<HTMLElement>("#export-status")!;
  const preview = panel.querySelector<HTMLTextAreaElement>("#export-preview")!;
  const copyBtn = panel.querySelector<HTMLButtonElement>("#export-copy")!;
  const dlBtn = panel.querySelector<HTMLButtonElement>("#export-download")!;
  const locationField = panel.querySelector<HTMLElement>("#export-location-field")!;
  const locationCheckbox = panel.querySelector<HTMLInputElement>("#export-include-location")!;

  let flatStreetsAll: FlatStreetRow[] | null = null;
  let flatLoadPromise: Promise<FlatStreetRow[]> | null = null;
  let lastBuilt: { text: string; filename: string; mime: string } | null = null;
  let exportCity: City | null = null;
  let exportCityStreets: Street[] | null = null;

  const getScope = (): ExportScope =>
    (panel.querySelector<HTMLInputElement>('input[name="export-scope"]:checked')?.value ??
      "cities") as ExportScope;

  const getFormat = (): ExportOutputFormat => formatSelect.value as ExportOutputFormat;

  const getIncludeLocation = (): boolean => locationCheckbox.checked;

  const getRegion = (): string => regionSelect.value;

  const getCouncilCode = (): number => Number(councilSelect.value) || 0;

  const getGeoFilter = (): ExportGeoFilter => ({
    region: getRegion(),
    councilCode: getCouncilCode(),
  });

  const councilCodeForCity = (cityCode: number): number | undefined =>
    cityCouncilMeta(cityCode)?.councilCode;

  const filteredCities = (): City[] =>
    filterCitiesForExport(ctx.cities, getGeoFilter(), councilCodeForCity);

  const geoFilterStatusNote = (): string => {
    const { region, councilCode } = getGeoFilter();
    const parts: string[] = [];
    if (region) parts.push(`מחוז ${region}`);
    if (councilCode > 0) {
      const name = councilSelect.selectedOptions[0]?.textContent?.replace(/\s·\sקוד\s\d+$/, "");
      parts.push(name ? `מועצה ${name}` : `מועצה קוד ${councilCode}`);
    }
    return parts.length ? ` · ${parts.join(" · ")}` : "";
  };

  const syncScopeUi = () => {
    const scope = getScope();
    const format = getFormat();
    cityField.classList.toggle("hidden", scope !== "city-streets");
    const singleCity = scope === "city-streets";
    regionSelect.disabled = singleCity;
    councilSelect.disabled = singleCity;
    const hideLocation = format === "text";
    locationField.classList.toggle("hidden", hideLocation);
    locationField.hidden = hideLocation;
    locationCheckbox.disabled = hideLocation;
  };

  const notifyGeoFilterChange = () => {
    ctx.onGeoFilterChange?.(getGeoFilter());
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
    const { region, councilCode } = getGeoFilter();
    const hasGeoFilter = Boolean(region || councilCode > 0);

    if (!hasGeoFilter) {
      return ensureFlatStreetsAll();
    }

    if (flatStreetsAll) {
      const codes = new Set(cities.map((c) => c.code));
      return flatStreetsAll.filter((row) => codes.has(row.city.code));
    }

    status.textContent = region
      ? `טוען רחובות במחוז ${region}…`
      : `טוען רחובות לסינון הנוכחי…`;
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
    const geoFilter = getGeoFilter();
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
        geoFilter: { region: "", councilCode: 0 },
        includeLocation: getIncludeLocation(),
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
        geoFilter,
        includeLocation: getIncludeLocation(),
      });
      const bytes = estimateUtf8Bytes(lastBuilt.text);
      status.textContent = `${rows.length.toLocaleString("he-IL")} שורות (ישוב + רחוב)${geoFilterStatusNote()} · ${formatExportBytes(bytes)}`;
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
      geoFilter,
      includeLocation: getIncludeLocation(),
    });
    const bytes = estimateUtf8Bytes(lastBuilt.text);
    const note = geoFilterStatusNote();
    status.textContent =
      format === "text"
        ? `${cities.length.toLocaleString("he-IL")} שמות ישוב${note} · ${formatExportBytes(bytes)}`
        : `${cities.length.toLocaleString("he-IL")} ישובים${note} · ${formatExportBytes(bytes)}`;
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
  formatSelect.addEventListener("change", () => {
    syncScopeUi();
    void refresh();
  });
  locationCheckbox.addEventListener("change", () => void refresh());
  regionSelect.addEventListener("change", () => {
    notifyGeoFilterChange();
    void refresh();
  });
  councilSelect.addEventListener("change", () => {
    notifyGeoFilterChange();
    void refresh();
  });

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
      const radio = panel.querySelector<HTMLInputElement>('input[name="export-scope"][value="city-streets"]');
      if (radio) radio.checked = true;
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