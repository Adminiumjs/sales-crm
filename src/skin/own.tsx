/**
 * THE APP'S OWN LOOK OF ITS FRAME: the announcement, the header and the
 * footer as the quote page draws them, from their slot's props. Every value
 * is a token (`customer.css`), so a token look (a built-in one, the owner's
 * accent) restyles these drawings without redrawing them.
 */
import { Layers, Mail, Phone } from "lucide-react";
import type { ComponentType, ReactNode } from "react";

import { Host } from "./hosts.tsx";
import type { SlotId, SlotProps, Target } from "./props.ts";
import { follow, hrefOf, type RouteId } from "./routes.ts";

/** The business's mark (its logo, else the app's sign on the accent), its name and its line. */
export function BrandLockup({ brand, fallback }: { brand: SlotProps["header"]["brand"]; fallback: string }): ReactNode {
  return (
    <span className="crm-q-brand-in">
      <span className="crm-q-mark" aria-hidden="true">
        {brand.logo === null ? <Layers size={17} /> : <img src={brand.logo.url} alt="" />}
      </span>
      <span className="crm-q-brand-text">
        <span className="crm-q-name">{brand.name === "" ? fallback : brand.name}</span>
        {brand.tagline === null ? null : <span className="crm-q-tagline">{brand.tagline}</span>}
      </span>
    </span>
  );
}

/** A link the owner typed: a route of the page's, or a checked `https:` / `mailto:` / `tel:` address. */
export function TargetLink({ link, className }: { link: Target; className?: string }): ReactNode {
  if (/^(https|mailto|tel):/i.test(link.to)) {
    return (
      <a href={link.to} className={className} {...(link.to.toLowerCase().startsWith("https:") ? { rel: "noopener noreferrer" } : {})}>
        {link.label}
      </a>
    );
  }
  return (
    <a
      href={hrefOf(link.to as RouteId)}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        follow(link.to);
      }}
    >
      {link.label}
    </a>
  );
}

function Announcement({ text, link, t }: SlotProps["announcement"]): ReactNode {
  return (
    <div role="region" aria-label={t.label} className="crm-q-announce">
      <p>
        <span>{text}</span>
        {link === null ? null : (
          <>
            {" "}
            <TargetLink link={link} />
          </>
        )}
      </p>
    </div>
  );
}

function Header({ brand, t }: SlotProps["header"]): ReactNode {
  return (
    <header className="crm-q-brand">
      <BrandLockup brand={brand} fallback={t.quote} />
      <Host id="language" />
    </header>
  );
}

function Footer({ line, lines, contact, t }: SlotProps["footer"]): ReactNode {
  if (line === null && lines.length === 0 && contact.length === 0) return null;
  return (
    <footer className="crm-q-footer">
      {contact.length === 0 ? null : (
        <span className="crm-q-contact">
          {contact.map((c) => {
            const mail = c.to.startsWith("mailto:");
            const Icon = mail ? Mail : Phone;
            return (
              <a key={c.to} href={c.to}>
                <Icon size={13} aria-hidden="true" />
                <span className="crm-sr-only">{mail ? t.email : t.phone} </span>
                <bdi dir="ltr">{c.label}</bdi>
              </a>
            );
          })}
        </span>
      )}
      {lines.length > 0 ? (
        <span className="crm-q-lines-own">
          {lines.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </span>
      ) : line === null ? null : (
        <span>{line}</span>
      )}
    </footer>
  );
}

export const OWN: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  announcement: Announcement,
  header: Header,
  footer: Footer,
};
