import { SITE_FOOTER, siteFooterDemoClass, type SiteFooterActive } from "./shared/site-footer-content";

export function SiteFooter({ active }: { active?: SiteFooterActive }) {
  const F = SITE_FOOTER;
  return (
    <footer className="site-footer">
      <div className="site-footer__panels">
        <section className="site-footer__panel site-footer__panel--demos" aria-labelledby="site-footer-dev-title">
          <p className="site-footer__kicker">{F.devKicker}</p>
          <p id="site-footer-dev-title" className="site-footer__title">
            {F.devTitle}
          </p>
          <p className="site-footer__lead">{F.devLead}</p>
          <div className="site-footer__demo-actions">
            <a className={siteFooterDemoClass(active, "react")} href={F.reactHref}>
              {F.reactLabel}
            </a>
            <a className={siteFooterDemoClass(active, "vanilla")} href={F.vanillaHref}>
              {F.vanillaLabel}
            </a>
          </div>
        </section>
        <section className="site-footer__panel site-footer__panel--meta" aria-labelledby="site-footer-data-title">
          <p className="site-footer__kicker">{F.dataKicker}</p>
          <p id="site-footer-data-title" className="site-footer__lead">
            {F.dataLeadBefore}
            <a href={F.dataGovHref} target="_blank" rel="noreferrer">
              {F.dataGovLabel}
            </a>
            {F.dataLeadAfter}
          </p>
          <nav className="site-footer__meta" aria-label="קישורים נוספים">
            <a href={F.dataSiteHref}>{F.dataSiteLabel}</a>
            <a href={F.githubHref} target="_blank" rel="noreferrer">
              {F.githubLabel}
            </a>
            <a href={F.npmHref} target="_blank" rel="noreferrer">
              {F.npmLabel}
            </a>
          </nav>
        </section>
      </div>
    </footer>
  );
}