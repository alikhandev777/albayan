import { describe, expect, it } from "vitest";
import { ar, en, dirOf, formatDate, formatNumber, pick, pickContent } from "@albayan/i18n";
import { loc, qs } from "@/lib/utils";

const keys = (o: unknown, p = ""): string[] => (o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}${k}.`)) : [p.slice(0, -1)]);

describe("translations", () => {
  it("Arabic has exactly the same keys as English (no missing or stray strings)", () => expect(keys(ar).sort()).toEqual(keys(en).sort()));
  it("keeps placeholders identical between languages", () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    const at = (o: unknown, path: string): string => path.split(".").reduce<unknown>((a, p) => (a as Record<string, unknown>)[p], o) as string;
    for (const k of keys(en)) expect(ph(at(ar, k)), k).toBe(ph(at(en, k)));
  });
  it("never invents an Arabic company name", () => expect(ar.meta.siteName).toBe(en.meta.siteName));
});

describe("localisation helpers", () => {
  it("falls back to English and reports the language actually used", () => {
    expect(pick({ nameEn: "Tube", nameAr: null }, "name", "ar")).toEqual({ text: "Tube", lang: "en" });
    expect(pick({ nameEn: "Tube", nameAr: "أنبوب" }, "name", "ar")).toEqual({ text: "أنبوب", lang: "ar" });
    expect(pick({ nameEn: "Tube", nameAr: "أنبوب" }, "name", "en")).toEqual({ text: "Tube", lang: "en" });
    expect(loc({ nameEn: "Tube", nameAr: "" }, "name", "ar").lang).toBe("en");
    expect(loc({ nameEn: "Tube" }, "name", "en").lang).toBeUndefined();
  });
  it("reads CMS blocks with the same fallback", () => {
    expect(pickContent({ en: { t: "Hello" }, ar: {} }, "t", "ar")).toBe("Hello");
    expect(pickContent({ en: { t: "Hello" }, ar: { t: "مرحبا" } }, "t", "ar")).toBe("مرحبا");
  });
  it("sets direction and keeps Western digits in Arabic formatting", () => {
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("en")).toBe("ltr");
    expect(formatNumber(1234, "ar")).toMatch(/^[0-9,٬.]+$/);
    expect(formatNumber(1234, "ar")).not.toMatch(/[٠-٩]/);
    expect(formatDate("2026-03-05T10:00:00Z", "ar")).not.toMatch(/[٠-٩]/);
  });
  it("builds clean query strings", () => expect(qs({ a: "1", b: undefined, c: "", d: "x y" })).toBe("?a=1&d=x+y"));
});
