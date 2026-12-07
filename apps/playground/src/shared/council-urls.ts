import councilStats from "@il-address/site-data/regional-council-stats.json";

export type CityCouncilMeta = {
  councilCode: number;
  councilName: string | null;
};

const cityByCode = councilStats.cityByCode as Record<string, CityCouncilMeta>;

export function cityCouncilMeta(cityCode: number): CityCouncilMeta | undefined {
  return cityByCode[String(cityCode)];
}

export function councilPageUrl(councilCode: number): string {
  return `/councils.html?council=${councilCode}`;
}

export function catalogCouncilUrl(councilCode: number): string {
  return `/catalog.html?council=${councilCode}`;
}