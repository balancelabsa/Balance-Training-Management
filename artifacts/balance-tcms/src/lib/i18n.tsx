import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";

type Language = "en" | "ar";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, replacements?: Record<string, string>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const dictionary: Record<string, Record<Language, string>> = {
  // Navigation
  "nav.dashboard": { en: "Dashboard", ar: "لوحة القيادة" },
  "nav.employees": { en: "Employees", ar: "الموظفين" },
  "nav.trainingPlans": { en: "Training Plans", ar: "خطط التدريب" },
  "nav.trainingSessions": { en: "Sessions", ar: "الجلسات" },
  "nav.exams": { en: "Exams", ar: "الاختبارات" },
  "nav.competencies": { en: "Competencies", ar: "الكفاءات" },
  "nav.certificates": { en: "Certificates", ar: "الشهادات" },
  "nav.audit": { en: "Audit Log", ar: "سجل التدقيق" },
  "nav.reports": { en: "Reports", ar: "التقارير" },
  "nav.settings": { en: "Settings", ar: "الإعدادات" },

  // General
  "app.name": { en: "Balance TCMS", ar: "نظام التوازن لإدارة التدريب" },
  "action.logout": { en: "Log out", ar: "تسجيل خروج" },
  "action.login": { en: "Sign in", ar: "تسجيل الدخول" },
  "action.save": { en: "Save", ar: "حفظ" },
  "action.cancel": { en: "Cancel", ar: "إلغاء" },
  "action.create": { en: "Create", ar: "إنشاء" },
  "action.edit": { en: "Edit", ar: "تعديل" },
  "action.delete": { en: "Delete", ar: "حذف" },
  
  // Dashboard
  "dashboard.totalEmployees": { en: "Total Employees", ar: "إجمالي الموظفين" },
  "dashboard.trained": { en: "Trained", ar: "المدربين" },
  "dashboard.pending": { en: "Pending", ar: "قيد الانتظار" },
  "dashboard.compliance": { en: "Compliance Rate", ar: "معدل الامتثال" },
};

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem("app-lang");
    return (saved as Language) || "en";
  });

  useEffect(() => {
    localStorage.setItem("app-lang", language);
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;
  }, [language]);

  const t = (key: string, replacements?: Record<string, string>) => {
    let text = dictionary[key]?.[language] || key;
    if (replacements) {
      Object.entries(replacements).forEach(([k, v]) => {
        text = text.replace(`{{${k}}}`, v);
      });
    }
    return text;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
};

export const useT = () => {
  const { t } = useLanguage();
  return t;
};
