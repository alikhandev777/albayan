"use client";
import { createContext, useContext, type ReactNode } from "react";
import { fmt, type Locale, type Messages } from "@albayan/i18n";

type Ctx = { locale: Locale; m: Messages; dir: "ltr" | "rtl" };
const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  return <I18nContext.Provider value={{ locale, m: messages, dir: locale === "ar" ? "rtl" : "ltr" }}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

export { fmt };
