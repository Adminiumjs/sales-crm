/**
 * The quote page's `Slot`: `<Slot id="header" props={…} />` draws the look in
 * force's drawing of a slot (the app's own, `own.tsx`, until a skin is worn),
 * inside a `display: contents` wrapper that carries `data-slot`.
 */
import { makeSlot } from "@adminiumjs/skin-kit/react";
import type { ComponentType } from "react";

import { useI18n, type TFunction } from "../i18n/index.tsx";
import { OWN } from "./own.tsx";
import type { SlotId, SlotProps } from "./props.ts";

/** Each slot's own words, in the customer's language. */
export const WORDS: { [K in SlotId]: (t: TFunction) => SlotProps[K]["t"] } = {
  announcement: (t) => ({ label: t("customer.announcement") }),
  header: (t) => ({ quote: t("customer.brand") }),
  footer: (t) => ({ email: t("customer.email"), phone: t("customer.phone") }),
};

const useT = (): TFunction => useI18n().t;
const useDrawing = <K extends SlotId>(id: K): ComponentType<SlotProps[K]> => OWN[id] as unknown as ComponentType<SlotProps[K]>;

export const Slot = makeSlot<SlotProps, TFunction>({ className: "crm-slot-in", words: WORDS, useT, useDrawing });
