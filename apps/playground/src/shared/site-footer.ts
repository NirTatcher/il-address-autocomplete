import { SITE_FOOTER, siteFooterDemoClass, type SiteFooterActive } from "./site-footer-content";

export type { SiteFooterActive };

export function renderSiteFooter(active?: SiteFooterActive): string {
  const F = SITE_FOOTER;
  return `<footer class="site-footer">
  <div class="site-footer__panels">
    <section class="site-footer__panel site-footer__panel--meta" aria-labelledby="site-footer-data-title">
      <p class="site-footer__kicker">${F.dataKicker}</p>
      <p id="site-footer-data-title" class="site-footer__lead">
        ${F.dataLeadBefore}<a href="${F.dataGovHref}" target="_blank" rel="noreferrer">${F.dataGovLabel}</a>${F.dataLeadAfter}
      </p>
      <nav class="site-footer__meta" aria-label="קישורים נוספים">
        <a href="${F.dataSiteHref}">${F.dataSiteLabel}</a>
        <a href="${F.exportHref}">${F.exportLabel}</a>
        <a href="${F.changesHref}">${F.changesLabel}</a>
        <a href="${F.githubHref}" target="_blank" rel="noreferrer">${F.githubLabel}</a>
        <a href="${F.npmHref}" target="_blank" rel="noreferrer">${F.npmLabel}</a>
      </nav>
    </section>
    <section class="site-footer__panel site-footer__panel--demos site-footer__panel--secondary" aria-labelledby="site-footer-dev-title">
      <p class="site-footer__kicker">${F.devKicker}</p>
      <p id="site-footer-dev-title" class="site-footer__title">${F.devTitle}</p>
      <p class="site-footer__lead">${F.devLead}</p>
      <div class="site-footer__demo-actions">
        <a class="site-footer__demo-btn site-footer__demo-btn--ghost" href="${F.developersHref}">${F.developersLabel}</a>
        <a class="${siteFooterDemoClass(active, "react")}" href="${F.reactHref}">${F.reactLabel}</a>
        <a class="${siteFooterDemoClass(active, "vanilla")}" href="${F.vanillaHref}">${F.vanillaLabel}</a>
      </div>
    </section>
  </div>
</footer>`;
}