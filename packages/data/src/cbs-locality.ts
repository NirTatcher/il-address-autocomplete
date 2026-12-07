/** One row from CBS "קובץ היישובים" (package localities-in-israel / lamas on data.gov.il). */
export interface CbsLocalityRecord {
  _id: number;
  "שם יישוב": string;
  "סמל יישוב": number;
  "שם מעמד מונציפאלי": string;
  "סמל מעמד מונציפאלי": number;
  "צורת יישוב שוטפת - ארעי": number;
  "שם מחוז"?: string;
  "סמל נפה"?: number;
  "שם נפה"?: string;
  "קואורדינטות"?: number;
  "גובה ממוצע עודכון בתאריך 12/02/2025"?: number;
  "שנה"?: number;
  [key: string]: unknown;
}