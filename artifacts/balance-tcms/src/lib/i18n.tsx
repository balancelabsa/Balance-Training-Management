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
  "nav.videoLibrary": { en: "Video Library", ar: "مكتبة الفيديوهات" },
  "nav.myVideos": { en: "My Video Trainings", ar: "تدريبات الفيديو الخاصة بي" },
  "nav.videoCompliance": { en: "Video Compliance Monitor", ar: "مراقب الامتثال للفيديو" },

  // Video module
  "video.add": { en: "Add Video", ar: "إضافة فيديو" },
  "video.edit": { en: "Edit Video", ar: "تعديل الفيديو" },
  "video.preview": { en: "Preview", ar: "معاينة" },
  "video.assign": { en: "Assign", ar: "تعيين" },
  "video.minutes": { en: "min", ar: "د" },
  "video.openInDrive": { en: "Open in Google Drive", ar: "افتح في جوجل درايف" },
  "video.embed.fallback": { en: "Embedded preview unavailable for this link.", ar: "المعاينة المضمنة غير متوفرة لهذا الرابط." },
  "video.lockedTitle": { en: "Video must be opened first", ar: "يجب فتح الفيديو أولاً" },
  "video.lockedDesc": { en: "Open and review the training video before starting the exam.", ar: "افتح وراجع فيديو التدريب قبل بدء الاختبار." },
  "video.examPassed": { en: "Exam passed", ar: "تم اجتياز الاختبار" },
  "video.examFailed": { en: "Exam failed", ar: "لم يتم اجتياز الاختبار" },
  "video.examError": { en: "Cannot start exam", ar: "تعذر بدء الاختبار" },
  "video.score": { en: "Score", ar: "الدرجة" },
  "video.noAttempts": { en: "No attempts remaining", ar: "لا توجد محاولات متبقية" },
  "video.empty.title": { en: "No videos yet", ar: "لا توجد فيديوهات" },
  "video.empty.desc": { en: "Publish your first training video.", ar: "انشر أول فيديو تدريب." },
  "video.col.title": { en: "Title", ar: "العنوان" },
  "video.col.dept": { en: "Department", ar: "القسم" },
  "video.col.duration": { en: "Duration", ar: "المدة" },
  "video.col.due": { en: "Due", ar: "تاريخ الاستحقاق" },
  "video.col.assigned": { en: "Assigned", ar: "المعيّن" },
  "video.col.exam": { en: "Linked Exam", ar: "الاختبار المرتبط" },
  "video.col.status": { en: "Status", ar: "الحالة" },
  "video.col.actions": { en: "Actions", ar: "الإجراءات" },
  "video.field.titleEn": { en: "Title (English)", ar: "العنوان (إنجليزي)" },
  "video.field.titleAr": { en: "Title (Arabic)", ar: "العنوان (عربي)" },
  "video.field.description": { en: "Description", ar: "الوصف" },
  "video.field.driveUrl": { en: "Google Drive Link", ar: "رابط جوجل درايف" },
  "video.field.driveHelp": { en: "Make sure the file is shared as 'Anyone with the link'.", ar: "تأكد من مشاركة الملف كـ 'أي شخص لديه الرابط'." },
  "video.field.dept": { en: "Department", ar: "القسم" },
  "video.field.plan": { en: "Linked Training Plan", ar: "خطة التدريب المرتبطة" },
  "video.field.duration": { en: "Duration (minutes)", ar: "المدة (دقائق)" },
  "video.field.status": { en: "Status", ar: "الحالة" },
  "video.field.start": { en: "Start Date", ar: "تاريخ البدء" },
  "video.field.due": { en: "Due Date", ar: "تاريخ الاستحقاق" },
  "video.field.mandatory": { en: "Mandatory", ar: "إلزامي" },
  "video.field.jobs": { en: "Job Titles", ar: "المسميات الوظيفية" },
  "video.assign.title": { en: "Assign Video to Employees", ar: "تعيين الفيديو للموظفين" },
  "video.assign.exam": { en: "Linked Exam", ar: "الاختبار المرتبط" },
  "video.assign.noExam": { en: "No exam (view only)", ar: "بدون اختبار (مشاهدة فقط)" },
  "video.assign.attempts": { en: "Maximum attempts", ar: "الحد الأقصى للمحاولات" },
  "video.assign.employees": { en: "Employees", ar: "الموظفين" },
  "video.assign.selected": { en: "selected", ar: "محدد" },
  "video.assign.confirm": { en: "Assign", ar: "تعيين" },

  // My videos
  "myvideos.empty.title": { en: "No video trainings yet", ar: "لا توجد تدريبات فيديو بعد" },
  "myvideos.empty.desc": { en: "Your assigned videos will appear here.", ar: "ستظهر الفيديوهات المعيّنة لك هنا." },
  "myvideos.openVideo": { en: "Open Video", ar: "افتح الفيديو" },
  "myvideos.takeExam": { en: "Take Exam", ar: "خذ الاختبار" },
  "myvideos.completed": { en: "Completed", ar: "مكتمل" },
  "myvideos.opens": { en: "Opens", ar: "مرات الفتح" },
  "myvideos.attempts": { en: "Attempts", ar: "المحاولات" },
  "myvideos.overdue": { en: "overdue", ar: "متأخر" },
  "myvideos.submitExam": { en: "Submit Exam", ar: "إرسال الاختبار" },

  // Compliance
  "compliance.published": { en: "Published Videos", ar: "الفيديوهات المنشورة" },
  "compliance.assigned": { en: "Assigned", ar: "المُعيَّن" },
  "compliance.notStarted": { en: "Not Started", ar: "لم يبدأ" },
  "compliance.openedNoExam": { en: "Opened — No Exam", ar: "فُتح — بدون اختبار" },
  "compliance.examsRemaining": { en: "Exams Remaining", ar: "اختبارات متبقية" },
  "compliance.overdue": { en: "Overdue", ar: "متأخر" },
  "compliance.passRate": { en: "Pass Rate", ar: "معدل النجاح" },
  "compliance.search": { en: "Search employee or video…", ar: "ابحث بالموظف أو الفيديو…" },
  "compliance.allDepts": { en: "All Departments", ar: "كل الأقسام" },
  "compliance.allBranches": { en: "All Branches", ar: "كل الفروع" },
  "compliance.allVideos": { en: "All Videos", ar: "كل الفيديوهات" },
  "compliance.allStatuses": { en: "All Statuses", ar: "كل الحالات" },
  "compliance.branch": { en: "Branch", ar: "الفرع" },
  "compliance.video": { en: "Video", ar: "الفيديو" },
  "compliance.employee": { en: "Employee", ar: "الموظف" },
  "compliance.dept": { en: "Department", ar: "القسم" },
  "compliance.due": { en: "Due", ar: "الاستحقاق" },
  "compliance.opens": { en: "Opens", ar: "مرات الفتح" },
  "compliance.attempts": { en: "Attempts", ar: "المحاولات" },
  "compliance.score": { en: "Score", ar: "الدرجة" },
  "compliance.status": { en: "Status", ar: "الحالة" },
  "compliance.remind": { en: "Send reminder", ar: "إرسال تذكير" },
  "compliance.extend": { en: "Extend due date", ar: "تمديد الاستحقاق" },
  "compliance.reassign": { en: "Reset & reassign", ar: "إعادة التعيين" },
  "compliance.reassignConfirm": { en: "Reset this assignment to NotStarted?", ar: "هل تريد إعادة تعيين هذا التكليف؟" },
  "compliance.reminderSent": { en: "Reminder sent", ar: "تم إرسال التذكير" },
  "compliance.reassigned": { en: "Assignment reset", ar: "تم إعادة التعيين" },
  "compliance.newDuePrompt": { en: "Enter new due date (YYYY-MM-DD):", ar: "أدخل تاريخ الاستحقاق الجديد (YYYY-MM-DD):" },
  "compliance.empty": { en: "No matching assignments.", ar: "لا توجد تكليفات مطابقة." },

  "action.close": { en: "Close", ar: "إغلاق" },
  "confirm.delete": { en: "Are you sure you want to delete this?", ar: "هل أنت متأكد من الحذف؟" },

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
