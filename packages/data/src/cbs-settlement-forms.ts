/**
 * Hebrew labels for CBS "צורת יישוב שוטפת" (3-digit codes, מפקד 2008+).
 * @see https://www.cbs.gov.il/he/publications/doclib/2019/ishuvim/intro.pdf
 */
export const CBS_SETTLEMENT_FORM_LABELS: Record<number, string> = {
  120: "עיר (100,000+ תושבים)",
  130: "עיר (100,000+ תושבים)",
  140: "עיר (50,000–99,999)",
  150: "עיר (20,000–49,999)",
  160: "עיר (10,000–19,999)",
  170: "עיר (5,000–9,999)",
  180: "עיר (2,000–4,999)",
  190: "עיר (2,000–4,999)",
  191: "עיר — מושבים בגודל עיר",
  192: "עיר — מושב שיתופי בגודל עיר",
  193: "עיר — קיבוץ בגודל עיר",
  250: "עיר בדואית (5,000+)",
  260: "עיר ערבית (5,000+)",
  270: "עיר ערבית (2,000–4,999)",
  280: "עיר ערבית לא־תושבית (5,000+)",
  290: "עיר ערבית לא־תושבית (2,000–4,999)",
  310: "מושב",
  320: "מושב שיתופי",
  330: "קיבוץ",
  340: "יישוב מוסדי (יהודי)",
  350: "יישוב כפרי אחר (יהודי)",
  370: "יישוב קהילתי",
  440: "יישוב מוסדי (לא יהודי)",
  450: "יישוב כפרי אחר (לא יהודי)",
  460: "שבט בדואי",
  510: "אזור תעסוקה / מוסדי",
  520: "אזור תעסוקה",
  530: "אזור מיוחד / מוקף",
};

export function cbsSettlementFormLabel(code: number | null | undefined): string {
  if (code == null || Number.isNaN(code)) return "לא ידוע";
  return CBS_SETTLEMENT_FORM_LABELS[code] ?? `צורת יישוב ${code}`;
}

/** Short labels for tables and FAQ (CBS rural/urban families). */
export function cbsSettlementFormShortLabel(code: number | null | undefined): string {
  if (code == null || Number.isNaN(code)) return "לא ידוע";
  if (code === 310) return "מושב";
  if (code === 320) return "מושב שיתופי";
  if (code === 330) return "קיבוץ";
  if (code === 370) return "יישוב קהילתי";
  if (code >= 120 && code <= 193) return "עיר (לפי גודל)";
  if (code >= 250 && code <= 290) return "עיר (ערבית/בדואית)";
  if (code === 350) return "כפרי אחר";
  if (code === 340 || code === 440) return "יישוב מוסדי";
  if (code === 450) return "כפרי אחר";
  if (code === 460) return "שבט";
  return cbsSettlementFormLabel(code);
}