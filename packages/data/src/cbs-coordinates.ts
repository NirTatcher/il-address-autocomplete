/** GRS80 / WGS84 semi-major axis and flattening (Israel TM / EPSG:2039). */
const A = 6378137;
const F = 1 / 298.257222101;
const E2 = F * (2 - F);
const E4 = E2 * E2;
const E6 = E4 * E2;

const LAT0 = (31.73439361111111 * Math.PI) / 180;
const LON0 = (35.20451694444444 * Math.PI) / 180;
const K0 = 1.0000067;
const FALSE_EAST = 219529.584;
const FALSE_NORTH = 626907.39;

/** Meridional arc from equator to φ (radians). */
function meridionalArc(phiRad: number): number {
  return (
    A *
    ((1 - E2 / 4 - (3 * E4) / 64 - (5 * E6) / 256) * phiRad -
      ((3 * E2) / 8 + (3 * E4) / 32 + (45 * E6) / 1024) * Math.sin(2 * phiRad) +
      ((15 * E4) / 256 + (45 * E6) / 1024) * Math.sin(4 * phiRad) -
      ((35 * E6) / 3072) * Math.sin(6 * phiRad))
  );
}

const M0 = meridionalArc(LAT0);

/** Inverse Transverse Mercator (Israel grid) → WGS84 degrees. */
function itmToWgs84(east: number, north: number): { lat: number; lon: number } {
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const ep2 = E2 / (1 - E2);

  const x = (east - FALSE_EAST) / K0;
  const y = (north - FALSE_NORTH) / K0;
  const M = y + M0;

  const mu =
    M / (A * (1 - E2 / 4 - (3 * E4) / 64 - (5 * E6) / 256));
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu);

  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = Math.tan(phi1);
  const C1 = ep2 * cos1 * cos1;
  const T1 = tan1 * tan1;
  const N1 = A / Math.sqrt(1 - E2 * sin1 * sin1);
  const R1 = (A * (1 - E2)) / (1 - E2 * sin1 * sin1) ** 1.5;
  const D = x / N1;

  const latRad =
    phi1 -
    ((N1 * tan1) / R1) *
      (D * D / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4) / 24);
  const lonRad = LON0 + (D - ((1 + 2 * T1 + C1) * D ** 3) / 6) / cos1;

  return {
    lat: (latRad * 180) / Math.PI,
    lon: (lonRad * 180) / Math.PI,
  };
}

/** Decode Lam ס «קואורדינטות» = 6-digit ITM east + 6-digit ITM north. */
export function decodeCbsItmPair(raw: number): { east: number; north: number } | null {
  if (!Number.isFinite(raw) || raw <= 0) return null;
  const n = Math.trunc(raw);
  if (n < 100_000_000_000) return null;
  const east = Math.floor(n / 1_000_000);
  const north = n % 1_000_000;
  if (east < 100_000 || east > 350_000 || north < 350_000 || north > 850_000) return null;
  return { east, north };
}

/** ITM locality centroid → WGS84 (degrees). */
export function cbsRawToWgs84(raw: number): { lat: number; lon: number } | null {
  const pair = decodeCbsItmPair(raw);
  if (!pair) return null;
  const { lat, lon } = itmToWgs84(pair.east, pair.north);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon };
}