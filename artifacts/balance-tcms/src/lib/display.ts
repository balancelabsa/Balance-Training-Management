import { useLanguage } from "./i18n";

export function pickName(en?: string | null, ar?: string | null, lang: "en" | "ar" = "en"): string {
  if (lang === "ar") return (ar && ar.trim()) || en || "—";
  return (en && en.trim()) || ar || "—";
}

export function useDisplayName() {
  const { language } = useLanguage();
  return (en?: string | null, ar?: string | null) => pickName(en, ar, language);
}

export function useEmployeeName() {
  const pick = useDisplayName();
  return (e: { fullName?: string | null; fullNameAr?: string | null } | null | undefined) =>
    e ? pick(e.fullName, e.fullNameAr) : "—";
}
