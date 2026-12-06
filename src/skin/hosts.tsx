/**
 * The page's own control a look may place in its frame (a host): the page's
 * language. A look places it; it never draws its own, so its name, its state
 * and its keyboard path stay the page's. The page has no light-or-dark switch:
 * it follows the device, as it always has.
 */
import { HOST_OFF } from "@adminiumjs/skin-kit/react";
import { Check, Languages } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import { LOCALES, LOCALE_TAGS } from "../i18n/locales.ts";
import type { HostId } from "./props.ts";

function LanguageMenu() {
  const { t, locale, setLocale } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onDown = (event: MouseEvent) => {
      if (box.current !== null && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="crm-lang" ref={box}>
      <button type="button" className="crm-icon-btn" aria-label={t("customer.language")} title={t("customer.language")} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen((v) => !v)}>
        <Languages size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="crm-lang-menu" role="menu" id={menuId} aria-label={t("customer.language")}>
          {LOCALE_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              role="menuitemradio"
              aria-checked={tag === locale}
              lang={LOCALES[tag].tag}
              className="crm-lang-item"
              onClick={() => {
                setLocale(tag);
                setOpen(false);
              }}
            >
              <span>{LOCALES[tag].native}</span>
              {tag === locale && <Check size={13} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const HOST_DRAWERS: { readonly [K in HostId]: () => ReactNode | typeof HOST_OFF } = {
  language: () => <LanguageMenu />,
};

export function Host({ id }: { id: HostId }): ReactNode {
  const drawn = HOST_DRAWERS[id]();
  return drawn === HOST_OFF ? null : drawn;
}
