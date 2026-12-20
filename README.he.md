# מחוזות, יישובים ורחובות בישראל — IL Address

[English documentation →](./README.md)

מאגר מסונכרן מ־[data.gov.il](https://data.gov.il) (ישובים ורחובות רשמיים) **וספריות JavaScript** להשלמה אוטומטית בטפסי כתובת — בלי API key, עם תמיכה בעברית (ניקוד, אותיות סופיות, כינויים).

## אתר הנתונים (עברית)

**[il-address.netlify.app](https://il-address.netlify.app)** — עיון, חיפוש וייצוא:

| קישור | מה תמצאו שם |
|--------|-------------|
| [סקירת מאגר](https://il-address.netlify.app/) | מספרים, מחוזות, מגמת סנכרון, שאלות נפוצות |
| [קטלוג יישובים](https://il-address.netlify.app/catalog.html) | חיפוש, סינון מחוז / מועצה / סוג יישוב |
| [ייצוא CSV / JSON](https://il-address.netlify.app/export.html) | הורדת רשימות לפי מחוז או מועצה |
| [מועצות אזוריות](https://il-address.netlify.app/councils.html) | שיוך מרשימת הישובים |
| [שמות רחוב](https://il-address.netlify.app/street.html) | אילו יישובים חולקים אותו שם רשמי |
| [יומן שינויים](https://il-address.netlify.app/changes.html) | עדכונים אחרי כל סנכרון תוכן |
| [למפתחים](https://il-address.netlify.app/developers.html) | התקנה, דמו, מקורות ושכבות |
| [רשימת יישובים (JSON)](https://cdn.jsdelivr.net/npm/@il-address/data@1.0.8/generated/cities.json) | רשימת היישובים הרשמית מ־npm (`generated/cities.json`) — לטפסים; לא כולל יישובי־רחובות לעיון באתר בלבד |

## ספריות npm (לטפסים ואפליקציות)

```bash
npm install @il-address/core
# React:
npm install @il-address/react
```

| חבילה | תפקיד |
|--------|--------|
| [`@il-address/core`](./packages/core) | חיפוש יישוב ורחוב — כל סביבת JS |
| [`@il-address/react`](./packages/react) | Hooks headless (אתם מעצבים את ה-UI) |
| [`@il-address/data`](./packages/data) | נתונים מובנים (תלות של core) |

דוגמאות חיות: [React](https://il-address.netlify.app/react.html) · [Vanilla](https://il-address.netlify.app/vanilla.html)

**API מלא, בדיקות ופרסום:** [README.md](./README.md) (אנגלית).

## מקור ועדכון

- רשימת **יישובים** ו**רחובות** מרשות האוכלוסין וההגירה ב־data.gov.il.
- סנכרון אוטומטי בתדירות קבועה; שינוי תוכן מופיע ב[יומן](https://il-address.netlify.app/changes.html) וב־[manifest](./packages/data/manifest.json).
- העשרת האתר (סוג יישוב, אוכלוסייה, נפה) מקובץ הלמ״ס — נפרד מסנכרון הרחובות.

## תרומה ורישיון

[CONTRIBUTING.md](./CONTRIBUTING.md) · [MIT](./LICENSE)