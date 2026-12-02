function hubIcon(svg: string): string {
  return `<span class="explore-hub__icon" aria-hidden="true">${svg}</span>`;
}

const icons = {
  catalog: `<svg class="explore-hub__icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/><path d="M9 10h.01M15 10h.01"/></svg>`,
  regions: `<svg class="explore-hub__icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 20 4 17V7l5-3 6 3 5-2.5v10l-5 3-6-3-5 2.5z"/><path d="M9 7v13M15 4v13"/></svg>`,
  streets: `<svg class="explore-hub__icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="18" r="3"/></svg>`,
  export: `<svg class="explore-hub__icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m8 11 4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`,
  changes: `<svg class="explore-hub__icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M21 3v5h-5M3 21v-5h5"/></svg>`,
};

export function renderExploreHub(): string {
  return `<section class="explore-hub" aria-labelledby="explore-heading">
    <h2 id="explore-heading" class="explore-hub__title">לאן ממשיכים?</h2>
    <div class="explore-hub__grid">
      <a class="explore-hub__card" href="/catalog.html">
        ${hubIcon(icons.catalog)}
        <h3>יישובים</h3>
        <p>חיפוש ישוב, מעבר לרשימת הרחובות שלו, ייצוא CSV.</p>
      </a>
      <a class="explore-hub__card" href="/regions.html">
        ${hubIcon(icons.regions)}
        <h3>מחוזות</h3>
        <p>סיכום לפי מחוז, תובנות וקישור ליישובים.</p>
      </a>
      <a class="explore-hub__card" href="/street.html">
        ${hubIcon(icons.streets)}
        <h3>שמות רחוב</h3>
        <p>כמה יישובים משתמשים באותו שם רשמי ברחבי הארץ.</p>
      </a>
      <a class="explore-hub__card explore-hub__card--muted" href="/export.html">
        ${hubIcon(icons.export)}
        <h3>ייצוא קבצים</h3>
        <p>CSV או JSON לישובים, מחוז או ישוב בודד — להורדה ל־Excel.</p>
      </a>
      <a class="explore-hub__card explore-hub__card--muted" href="/changes.html">
        ${hubIcon(icons.changes)}
        <h3>שינויים</h3>
        <p>מה השתנה בסנכרון האחרון מול data.gov.il.</p>
      </a>
    </div>
  </section>`;
}