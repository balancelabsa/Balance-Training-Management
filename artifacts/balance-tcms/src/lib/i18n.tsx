import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";

type Language = "en" | "ar";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, replacements?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const dictionary: Record<string, Record<Language, string>> = {
  // App
  "app.name": { en: "Balance TCMS", ar: "نظام التوازن لإدارة التدريب" },
  "app.tagline": { en: "Clinical-grade compliance and competency management for medical laboratories.", ar: "نظام إدارة الامتثال والكفاءات بمعايير المختبرات الطبية." },
  "app.copyright": { en: "Balance Lab. All rights reserved.", ar: "مختبرات بالانس. جميع الحقوق محفوظة." },

  // Navigation
  "nav.dashboard": { en: "Dashboard", ar: "لوحة القيادة" },
  "nav.employees": { en: "Employees", ar: "الموظفون" },
  "nav.trainingPlans": { en: "Training Plans", ar: "خطط التدريب" },
  "nav.trainingSessions": { en: "Training Sessions", ar: "الجلسات التدريبية" },
  "nav.exams": { en: "Exams", ar: "الاختبارات" },
  "nav.competencies": { en: "Competencies", ar: "الكفاءات" },
  "nav.certificates": { en: "Certificates", ar: "الشهادات" },
  "nav.audit": { en: "Audit Log", ar: "سجل التدقيق" },
  "nav.reports": { en: "Reports", ar: "التقارير" },
  "nav.settings": { en: "Settings", ar: "الإعدادات" },
  "nav.platform": { en: "Platform Owner", ar: "مالك المنصة" },
  "nav.videoLibrary": { en: "Video Library", ar: "مكتبة الفيديوهات" },
  "nav.myVideos": { en: "My Video Trainings", ar: "تدريباتي بالفيديو" },
  "nav.videoCompliance": { en: "Compliance Monitor", ar: "مراقبة الامتثال" },
  "nav.sops": { en: "SOP Library", ar: "مكتبة SOP" },
  "nav.mySops": { en: "My SOP Acknowledgments", ar: "توقيعات SOP الخاصة بي" },
  "nav.matrix": { en: "Competency Matrix", ar: "مصفوفة الكفاءات" },
  "nav.gapAnalysis": { en: "Training Gap Analysis", ar: "تحليل الفجوات التدريبية" },
  "nav.authorizedTasks": { en: "Authorized Tasks", ar: "المهام المصرح بها" },
  "nav.onboarding": { en: "Onboarding", ar: "برنامج التأهيل" },
  "nav.knowledge": { en: "Knowledge Library", ar: "مكتبة المعرفة" },
  "nav.corrective": { en: "Corrective Retraining", ar: "إعادة التدريب التصحيحية" },
  "nav.effectiveness": { en: "Training Effectiveness", ar: "فعالية التدريب" },
  "nav.notifications": { en: "Notifications", ar: "الإشعارات" },
  "nav.openMenu": { en: "Open menu", ar: "فتح القائمة" },
  "nav.closeMenu": { en: "Close menu", ar: "إغلاق القائمة" },
  "nav.verify": { en: "Certificate Verification", ar: "التحقق من الشهادات" },
  "nav.group.employees": { en: "Employee Management", ar: "إدارة الموظفين" },
  "nav.group.training": { en: "Training Management", ar: "إدارة التدريب" },
  "nav.group.assessment": { en: "Exams & Assessment", ar: "الاختبارات والتقييم" },
  "nav.group.compliance": { en: "Compliance Monitoring", ar: "المتابعة والامتثال" },
  "nav.group.certificates": { en: "Certificates", ar: "الشهادات" },
  "nav.group.reports": { en: "Reports & Audit", ar: "التقارير والتدقيق" },
  "nav.group.settings": { en: "Settings", ar: "الإعدادات" },
  "nav.group.platform": { en: "Platform", ar: "المنصة" },
  "nav.group.masterData": { en: "Master Data Settings", ar: "الإعدادات الأساسية" },
  "nav.masterDepartments": { en: "Departments", ar: "الأقسام" },
  "nav.masterBranches": { en: "Branches", ar: "الفروع" },
  "nav.masterJobTitles": { en: "Job Titles", ar: "المسميات الوظيفية" },

  // Master data shared
  "masterData.subtitle": { en: "Manage shared lookup lists used across the system.", ar: "إدارة القوائم الأساسية المستخدمة في كافة الشاشات." },
  "master.col.nameAr": { en: "Name (Arabic)", ar: "الاسم بالعربية" },
  "master.col.nameEn": { en: "Name (English)", ar: "الاسم بالإنجليزية" },
  "master.col.actions": { en: "Actions", ar: "إجراءات" },
  "master.dialog.add": { en: "Add Entry", ar: "إضافة عنصر" },
  "master.dialog.edit": { en: "Edit Entry", ar: "تعديل العنصر" },
  "master.empty.search": { en: "No matches found.", ar: "لا توجد نتائج مطابقة." },
  "master.departments.title": { en: "Departments", ar: "الأقسام" },
  "master.departments.empty.title": { en: "No departments yet", ar: "لا توجد أقسام بعد" },
  "master.departments.empty.desc": { en: "Add the first department to start assigning employees.", ar: "أضف أول قسم لبدء تعيين الموظفين." },
  "master.branches.title": { en: "Branches", ar: "الفروع" },
  "master.branches.empty.title": { en: "No branches yet", ar: "لا توجد فروع بعد" },
  "master.branches.empty.desc": { en: "Add the first branch to assign to employees.", ar: "أضف أول فرع لتعيينه للموظفين." },
  "master.jobTitles.title": { en: "Job Titles", ar: "المسميات الوظيفية" },
  "master.jobTitles.empty.title": { en: "No job titles yet", ar: "لا توجد مسميات وظيفية بعد" },
  "master.jobTitles.empty.desc": { en: "Add the first job title to assign to employees.", ar: "أضف أول مسمى وظيفي لتعيينه للموظفين." },

  // Common actions
  "action.save": { en: "Save", ar: "حفظ" },
  "action.saveChanges": { en: "Save Changes", ar: "حفظ التغييرات" },
  "action.saveSettings": { en: "Save Settings", ar: "حفظ الإعدادات" },
  "action.cancel": { en: "Cancel", ar: "إلغاء" },
  "action.create": { en: "Create", ar: "إنشاء" },
  "action.edit": { en: "Edit", ar: "تعديل" },
  "action.delete": { en: "Delete", ar: "حذف" },
  "action.add": { en: "Add", ar: "إضافة" },
  "action.close": { en: "Close", ar: "إغلاق" },
  "action.back": { en: "Back", ar: "رجوع" },
  "action.view": { en: "View", ar: "عرض" },
  "action.upload": { en: "Upload", ar: "رفع" },
  "action.download": { en: "Download", ar: "تنزيل" },
  "action.replace": { en: "Replace", ar: "استبدال" },
  "action.remove": { en: "Remove", ar: "إزالة" },
  "action.print": { en: "Print", ar: "طباعة" },
  "action.printCertificate": { en: "Print Certificate", ar: "طباعة الشهادة" },
  "action.run": { en: "Run", ar: "تشغيل" },
  "action.stop": { en: "Stop", ar: "إيقاف" },
  "action.apply": { en: "Apply", ar: "تطبيق" },
  "action.reject": { en: "Reject", ar: "رفض" },
  "action.regenerate": { en: "Regenerate", ar: "إعادة التوليد" },
  "action.backup": { en: "Backup", ar: "نسخة احتياطية" },
  "action.restore": { en: "Restore", ar: "استعادة" },
  "action.login": { en: "Sign in", ar: "تسجيل الدخول" },
  "action.signingIn": { en: "Signing in...", ar: "جارٍ تسجيل الدخول..." },
  "action.logout": { en: "Log out", ar: "تسجيل خروج" },
  "action.search": { en: "Search", ar: "بحث" },
  "action.filter": { en: "Filter", ar: "تصفية" },
  "action.confirm": { en: "Confirm", ar: "تأكيد" },
  "action.submit": { en: "Submit", ar: "إرسال" },

  // Common labels
  "label.email": { en: "Email", ar: "البريد الإلكتروني" },
  "label.password": { en: "Password", ar: "كلمة المرور" },
  "label.language": { en: "Language", ar: "اللغة" },
  "label.title": { en: "Title", ar: "العنوان" },
  "label.name": { en: "Name", ar: "الاسم" },
  "label.description": { en: "Description", ar: "الوصف" },
  "label.notes": { en: "Notes", ar: "ملاحظات" },
  "label.optional": { en: "(optional)", ar: "(اختياري)" },
  "label.required": { en: "*", ar: "*" },
  "label.date": { en: "Date", ar: "التاريخ" },
  "label.status": { en: "Status", ar: "الحالة" },
  "label.actions": { en: "Actions", ar: "الإجراءات" },
  "label.department": { en: "Department", ar: "القسم" },
  "label.branch": { en: "Branch", ar: "الفرع" },
  "label.phone": { en: "Phone", ar: "الهاتف" },
  "label.employeeNumber": { en: "Employee Number", ar: "الرقم الوظيفي" },
  "label.hireDate": { en: "Hire Date", ar: "تاريخ التوظيف" },
  "label.duration": { en: "Duration", ar: "المدة" },
  "label.durationMin": { en: "Duration (min)", ar: "المدة (دقيقة)" },
  "label.passingScore": { en: "Passing Score", ar: "درجة النجاح" },
  "label.passingScorePct": { en: "Passing Score (%)", ar: "درجة النجاح (%)" },
  "label.attemptsAllowed": { en: "Attempts Allowed", ar: "عدد المحاولات المسموحة" },
  "label.questions": { en: "Questions", ar: "الأسئلة" },
  "label.question": { en: "Question", ar: "سؤال" },
  "label.option": { en: "Option", ar: "خيار" },
  "label.plan": { en: "Plan", ar: "الخطة" },
  "label.trainer": { en: "Trainer", ar: "المدرب" },
  "label.trainerName": { en: "Trainer Name", ar: "اسم المدرب" },
  "label.location": { en: "Location", ar: "الموقع" },
  "label.employee": { en: "Employee", ar: "الموظف" },
  "label.assessor": { en: "Assessor", ar: "المُقيّم" },
  "label.assessorName": { en: "Assessor Name", ar: "اسم المُقيّم" },
  "label.method": { en: "Method", ar: "الأسلوب" },
  "label.assessmentDate": { en: "Assessment Date", ar: "تاريخ التقييم" },
  "label.nextAssessment": { en: "Next Assessment", ar: "التقييم القادم" },
  "label.overallResult": { en: "Overall Result", ar: "النتيجة الإجمالية" },
  "label.actionPlan": { en: "Action Plan", ar: "خطة العمل" },
  "label.criteria": { en: "Criteria", ar: "المعايير" },
  "label.criterionName": { en: "Criterion name", ar: "اسم المعيار" },
  "label.expiry": { en: "Expiry", ar: "تاريخ الانتهاء" },
  "label.issued": { en: "Issued", ar: "تاريخ الإصدار" },
  "label.issueDate": { en: "Issue Date", ar: "تاريخ الإصدار" },
  "label.certificateNo": { en: "Certificate No.", ar: "رقم الشهادة" },
  "label.trainingPlan": { en: "Training Plan", ar: "خطة التدريب" },
  "label.info": { en: "Info", ar: "البيانات" },
  "label.employeeDetails": { en: "Employee Details", ar: "تفاصيل الموظف" },
  "label.demoCredentials": { en: "Demo credentials:", ar: "بيانات تجريبية:" },
  "label.selectPlan": { en: "Select plan", ar: "اختر الخطة" },
  "label.select": { en: "Select", ar: "اختر" },
  "label.dash": { en: "—", ar: "—" },

  // Status (per spec)
  "status.running": { en: "Running", ar: "قيد التشغيل" },
  "status.stopped": { en: "Stopped", ar: "متوقف" },
  "status.building": { en: "Building", ar: "جارٍ البناء" },
  "status.error": { en: "Error", ar: "خطأ" },
  "status.timeout": { en: "Timeout", ar: "انتهت المهلة" },
  "status.active": { en: "Active", ar: "نشط" },
  "status.inactive": { en: "Inactive", ar: "غير نشط" },
  "status.locked": { en: "Locked", ar: "مقفل" },
  "status.paymentDue": { en: "Payment Due", ar: "مستحق السداد" },
  "status.gracePeriod": { en: "Grace Period", ar: "فترة سماح" },
  "status.suspended": { en: "Suspended", ar: "موقوف" },
  "status.scheduled": { en: "Scheduled", ar: "مجدول" },
  "status.inProgress": { en: "In Progress", ar: "قيد التنفيذ" },
  "status.completed": { en: "Completed", ar: "مكتمل" },
  "status.cancelled": { en: "Cancelled", ar: "ملغى" },
  "status.pending": { en: "Pending", ar: "معلّق" },
  "status.pass": { en: "Pass", ar: "ناجح" },
  "status.fail": { en: "Fail", ar: "راسب" },
  "status.passed": { en: "Pass", ar: "نجح" },
  "status.failed": { en: "Fail", ar: "رسب" },
  "status.conditional": { en: "Conditional", ar: "مشروط" },
  "status.met": { en: "Met", ar: "محقق" },
  "status.notMet": { en: "Not Met", ar: "غير محقق" },
  "status.partial": { en: "Partial", ar: "جزئي" },
  "status.notRequired": { en: "Not Required", ar: "غير مطلوب" },
  "status.expired": { en: "Expired", ar: "منتهي" },
  "status.expiringSoon": { en: "Expiring Soon", ar: "قارب على الانتهاء" },
  "status.notFound": { en: "Not Found", ar: "غير موجود" },
  "status.loading": { en: "Loading...", ar: "جارٍ التحميل..." },

  // Loading/empty/states
  "state.loading": { en: "Loading...", ar: "جارٍ التحميل..." },
  "state.noEntries": { en: "No entries.", ar: "لا توجد سجلات." },
  "state.noResults": { en: "No matching results.", ar: "لا توجد نتائج مطابقة." },
  "state.employeeNotFound": { en: "Employee not found.", ar: "الموظف غير موجود." },

  // Toasts / messages
  "toast.saved": { en: "Saved", ar: "تم الحفظ" },
  "toast.savedDesc": { en: "Settings updated.", ar: "تم تحديث الإعدادات." },
  "toast.error": { en: "Error", ar: "خطأ" },
  "toast.created": { en: "Created", ar: "تم الإنشاء" },
  "toast.deleted": { en: "Deleted", ar: "تم الحذف" },
  "toast.uploadFailed": { en: "Upload failed", ar: "فشل الرفع" },
  "toast.failedSave": { en: "Failed to save", ar: "تعذر الحفظ" },
  "toast.loginFailed": { en: "Login failed", ar: "فشل تسجيل الدخول" },
  "toast.systemLocked": { en: "System locked", ar: "تم إيقاف النظام" },
  "toast.systemUnlocked": { en: "System unlocked", ar: "تم تفعيل النظام" },

  // Errors (mapped from backend codes)
  "error.unknown": { en: "Something went wrong.", ar: "حدث خطأ غير متوقع." },
  "error.invalidCredentials": { en: "Invalid email or password.", ar: "بريد إلكتروني أو كلمة مرور غير صحيحة." },
  "error.unauthorized": { en: "You must sign in to continue.", ar: "يلزم تسجيل الدخول للمتابعة." },
  "error.forbidden": { en: "You don't have permission to perform this action.", ar: "لا تملك صلاحية لإجراء هذه العملية." },
  "error.notFound": { en: "The requested item was not found.", ar: "العنصر المطلوب غير موجود." },
  "error.validation": { en: "Some fields are invalid. Please review and try again.", ar: "بعض الحقول غير صحيحة. يرجى المراجعة والمحاولة مجدداً." },
  "error.systemLocked": { en: "The system has been suspended by the platform owner.", ar: "تم إيقاف النظام مؤقتًا من قِبل مالك المنصة." },
  "error.subscriptionExpired": { en: "Your subscription has expired.", ar: "انتهت صلاحية الاشتراك." },
  "error.paymentDue": { en: "Subscription payment is due.", ar: "يوجد استحقاق سداد للاشتراك." },
  "error.aiProviderMissing": { en: "AI provider is not configured.", ar: "موفر الذكاء الاصطناعي غير مهيأ." },
  "error.gitTokenMissing": { en: "Git token is missing.", ar: "رمز Git مفقود." },
  "error.dbConnection": { en: "Database connection failed.", ar: "فشل الاتصال بقاعدة البيانات." },
  "error.commandTimeout": { en: "Command timed out.", ar: "انتهت مهلة تنفيذ الأمر." },
  "error.buildFailed": { en: "Build failed.", ar: "فشل البناء." },
  "error.previewFailed": { en: "Preview failed.", ar: "تعذرت المعاينة." },
  "error.atLeastOneQuestion": { en: "Add at least one complete question.", ar: "أضف سؤالاً واحداً مكتملاً على الأقل." },
  "error.atLeastOneCriterion": { en: "Add at least one criterion.", ar: "أضف معياراً واحداً على الأقل." },

  // Login page
  "login.title": { en: "Sign in", ar: "تسجيل الدخول" },
  "login.subtitle": { en: "Enter your credentials to access the system.", ar: "أدخل بياناتك للوصول إلى النظام." },

  // Settings page
  "settings.lab.title": { en: "Lab Identity & Certificate Branding", ar: "هوية المختبر والشهادات" },
  "settings.labName.en": { en: "Lab Name (English)", ar: "اسم المختبر (إنجليزي)" },
  "settings.labName.ar": { en: "Lab Name (Arabic)", ar: "اسم المختبر (عربي)" },
  "settings.logo": { en: "Company Logo", ar: "شعار الشركة" },
  "settings.logoHint": { en: "Shown on certificates & header.", ar: "يظهر على الشهادات وفي الواجهة." },
  "settings.signature": { en: "Authorized Signature", ar: "التوقيع المعتمد" },
  "settings.signatureHint": { en: "PNG with transparent background preferred.", ar: "يُفضّل صورة PNG بخلفية شفافة." },
  "settings.stamp": { en: "Official Stamp", ar: "الختم الرسمي" },
  "settings.directorName": { en: "Director Name", ar: "اسم المدير" },
  "settings.directorTitle": { en: "Director Title", ar: "المسمى الوظيفي للمدير" },
  "settings.qmName": { en: "Quality Manager Name", ar: "اسم مدير الجودة" },
  "settings.qmTitle": { en: "Quality Manager Title", ar: "المسمى الوظيفي لمدير الجودة" },
  "settings.accreditationText": { en: "Accreditation Text (shown on certificate)", ar: "نص الاعتماد (يظهر أسفل الشهادة)" },
  "settings.certificateFooter": { en: "Certificate Footer", ar: "تذييل الشهادة" },
  "settings.footerPlaceholder": { en: "This certificate can be verified at...", ar: "يمكن التحقق من صحة هذه الشهادة عبر..." },

  // Exams page
  "exams.empty.title": { en: "No exams found", ar: "لا توجد اختبارات" },
  "exams.empty.desc": { en: "Create your first exam.", ar: "أنشئ أول اختبار." },
  "exams.new": { en: "New Exam", ar: "اختبار جديد" },
  "exams.addQuestion": { en: "Add Question", ar: "إضافة سؤال" },

  // Sessions page
  "sessions.empty.title": { en: "No sessions found", ar: "لا توجد جلسات" },
  "sessions.empty.desc": { en: "Schedule your first training session.", ar: "جدول أول جلسة تدريبية." },
  "sessions.new": { en: "New Training Session", ar: "جلسة تدريب جديدة" },

  // Competencies
  "comp.empty.title": { en: "No competencies found", ar: "لا توجد كفاءات" },
  "comp.empty.desc": { en: "Record your first competency assessment.", ar: "سجّل أول تقييم كفاءة." },
  "comp.new": { en: "New Competency Assessment", ar: "تقييم كفاءة جديد" },
  "comp.method.directObs": { en: "Direct Observation", ar: "ملاحظة مباشرة" },
  "comp.method.writtenTest": { en: "Written Test", ar: "اختبار تحريري" },
  "comp.method.practical": { en: "Practical Demonstration", ar: "عرض عملي" },
  "comp.method.caseStudy": { en: "Case Study", ar: "دراسة حالة" },
  "comp.method.blindSample": { en: "Blind Sample", ar: "عينة عمياء" },

  // Certificates page
  "cert.empty.title": { en: "No certificates found", ar: "لا توجد شهادات" },
  "cert.empty.desc": { en: "Issue your first certificate after a training plan is completed.", ar: "أصدر أول شهادة بعد إتمام إحدى خطط التدريب." },

  // Employee profile
  "profile.tab.info": { en: "Info", ar: "البيانات" },
  "profile.tab.plans": { en: "Training Plans", ar: "خطط التدريب" },
  "profile.tab.exams": { en: "Exams", ar: "الاختبارات" },
  "profile.tab.competencies": { en: "Competencies", ar: "الكفاءات" },
  "profile.tab.certificates": { en: "Certificates", ar: "الشهادات" },
  "profile.noPlans": { en: "No assigned plans.", ar: "لا توجد خطط مُعيّنة." },
  "profile.noExams": { en: "No exam attempts.", ar: "لا توجد محاولات اختبار." },
  "profile.noCompetencies": { en: "No competency records.", ar: "لا توجد سجلات كفاءة." },
  "profile.noCertificates": { en: "No certificates issued.", ar: "لا توجد شهادات صادرة." },

  // SOPs
  "sop.title": { en: "SOP & Policy Library", ar: "مكتبة SOP والسياسات" },
  "sop.add": { en: "Add Document", ar: "إضافة وثيقة" },
  "sop.documentNumber": { en: "Doc #", ar: "رقم الوثيقة" },
  "sop.version": { en: "Version", ar: "الإصدار" },
  "sop.effective": { en: "Effective", ar: "تاريخ السريان" },
  "sop.nextReview": { en: "Next Review", ar: "المراجعة القادمة" },
  "sop.owner": { en: "Owner", ar: "المالك" },
  "sop.assign": { en: "Assign for Acknowledgment", ar: "تكليف للتوقيع" },
  "sop.uploadVersion": { en: "Upload New Version", ar: "رفع إصدار جديد" },
  "sop.fileUrl": { en: "File URL", ar: "رابط الملف" },
  "sop.signRequired": { en: "Signature Required", ar: "التوقيع مطلوب" },
  "sop.examRequired": { en: "Exam Required", ar: "اختبار مطلوب" },
  "sop.retrainOnNew": { en: "Retrain on new version", ar: "إعادة التدريب عند إصدار جديد" },
  "sop.signed": { en: "Signed", ar: "موقّع" },
  "sop.pending": { en: "Pending", ar: "معلّق" },
  "sop.signNow": { en: "Sign Now", ar: "وقّع الآن" },
  "sop.signConfirm": { en: "I confirm I have read and understood this document.", ar: "أؤكد أنني قرأت وفهمت هذه الوثيقة." },
  "sop.signedAt": { en: "Signed at", ar: "تاريخ التوقيع" },
  "sop.viewedVersion": { en: "Version", ar: "الإصدار" },
  "sop.empty": { en: "No SOP documents yet.", ar: "لا توجد وثائق SOP بعد." },
  "sop.mySopsEmpty": { en: "No documents to sign.", ar: "لا توجد وثائق للتوقيع." },

  // Competency matrix
  "matrix.title": { en: "Competency Matrix", ar: "مصفوفة الكفاءات" },
  "matrix.subtitle": { en: "Employees × required skills (CBAHI / CAP / ISO 15189)", ar: "الموظفون × المهارات المطلوبة" },
  "matrix.exportPdf": { en: "Export PDF", ar: "تصدير PDF" },
  "matrix.exportExcel": { en: "Export Excel", ar: "تصدير Excel" },
  "matrix.print": { en: "Print", ar: "طباعة" },
  "matrix.legendCompleted": { en: "Completed", ar: "مكتمل" },
  "matrix.legendExpiring": { en: "Expiring Soon", ar: "قارب على الانتهاء" },
  "matrix.legendExpired": { en: "Expired", ar: "منتهي" },
  "matrix.legendPending": { en: "Pending", ar: "معلّق" },
  "matrix.legendFailed": { en: "Failed", ar: "راسب" },
  "matrix.legendNotRequired": { en: "Not Required", ar: "غير مطلوب" },

  // Gap analysis
  "gap.title": { en: "Training Gap Analysis", ar: "تحليل الفجوات التدريبية" },
  "gap.subtitle": { en: "Auto-detected gaps with risk level and recommendations", ar: "فجوات مكتشفة تلقائياً مع مستوى المخاطر والتوصيات" },
  "gap.gap": { en: "Gap", ar: "الفجوة" },
  "gap.risk": { en: "Risk", ar: "المخاطر" },
  "gap.recommendation": { en: "Recommendation", ar: "التوصية" },
  "gap.empty": { en: "No gaps detected. Excellent compliance!", ar: "لا توجد فجوات. التزام ممتاز!" },
  "gap.critical": { en: "Critical", ar: "حرجة" },
  "gap.high": { en: "High", ar: "عالية" },
  "gap.medium": { en: "Medium", ar: "متوسطة" },
  "gap.low": { en: "Low", ar: "منخفضة" },

  // Authorized tasks
  "tasks.title": { en: "Authorized Tasks & Scope of Practice", ar: "المهام المصرح بها ونطاق الممارسة" },
  "tasks.add": { en: "Add Task", ar: "إضافة مهمة" },
  "tasks.task": { en: "Task", ar: "المهمة" },
  "tasks.requirements": { en: "Requirements", ar: "المتطلبات" },
  "tasks.suspend": { en: "Suspend", ar: "تعليق" },
  "tasks.reactivate": { en: "Reactivate", ar: "إعادة تفعيل" },
  "tasks.authorize": { en: "Authorize", ar: "تصريح" },
  "tasks.suspendReason": { en: "Reason for suspension:", ar: "سبب التعليق:" },
  "tasks.statusAuthorized": { en: "Authorized", ar: "مصرّح" },
  "tasks.statusPending": { en: "Pending", ar: "معلّق" },
  "tasks.statusSuspended": { en: "Suspended", ar: "معلّق التصريح" },
  "tasks.statusExpired": { en: "Expired", ar: "منتهي" },

  // Onboarding
  "onb.title": { en: "Employee Onboarding", ar: "برنامج تأهيل الموظفين" },
  "onb.templates": { en: "Templates", ar: "القوالب" },
  "onb.monitor": { en: "Monitor", ar: "المتابعة" },
  "onb.addTemplate": { en: "Add Template", ar: "إضافة قالب" },
  "onb.assign": { en: "Start Onboarding", ar: "بدء التأهيل" },
  "onb.progress": { en: "Progress", ar: "التقدم" },
  "onb.daysSinceHire": { en: "Days since hire", ar: "أيام منذ التوظيف" },
  "onb.markComplete": { en: "Mark item complete", ar: "علّم البند مكتمل" },
  "onb.readyForWork": { en: "Ready for Work", ar: "جاهز للعمل" },

  // Knowledge library
  "kn.title": { en: "Knowledge Library", ar: "مكتبة المعرفة" },
  "kn.add": { en: "Add Asset", ar: "إضافة مادة" },
  "kn.assetType": { en: "Type", ar: "النوع" },

  // Corrective
  "corr.title": { en: "Corrective Retraining", ar: "إعادة التدريب التصحيحية" },
  "corr.add": { en: "Create Trigger", ar: "إنشاء طلب" },
  "corr.reason": { en: "Reason", ar: "السبب" },
  "corr.action": { en: "Required Action", ar: "الإجراء المطلوب" },
  "corr.execStatus": { en: "Execution", ar: "حالة التنفيذ" },

  // Effectiveness
  "eff.title": { en: "Training Effectiveness Evaluation", ar: "تقييم فعالية التدريب" },
  "eff.add": { en: "Schedule Evaluation", ar: "جدولة تقييم" },
  "eff.before": { en: "Errors Before", ar: "أخطاء قبل" },
  "eff.after": { en: "Errors After", ar: "أخطاء بعد" },
  "eff.result": { en: "Result", ar: "النتيجة" },
  "eff.effective": { en: "Effective", ar: "فعّال" },
  "eff.partial": { en: "Partially Effective", ar: "فعّال جزئياً" },
  "eff.notEffective": { en: "Not Effective", ar: "غير فعّال" },

  // Notifications page
  "notif.title": { en: "Notifications", ar: "الإشعارات" },
  "notif.markRead": { en: "Mark all as read", ar: "وضع علامة كمقروء" },
  "notif.empty": { en: "No notifications yet.", ar: "لا توجد إشعارات." },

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

  // Confirms
  "confirm.delete": { en: "Are you sure you want to delete this?", ar: "هل أنت متأكد من الحذف؟" },

  // Dashboard
  "dashboard.totalEmployees": { en: "Total Employees", ar: "إجمالي الموظفين" },
  "dashboard.trained": { en: "Trained", ar: "المدربون" },
  "dashboard.pending": { en: "Pending", ar: "قيد الانتظار" },
  "dashboard.compliance": { en: "Compliance Rate", ar: "معدل الامتثال" },
  "dashboard.subtitle": { en: "Overview of training, competency and compliance status.", ar: "نظرة عامة على حالة التدريب والكفاءة والامتثال." },
  "dashboard.competencies": { en: "Competencies", ar: "الكفاءات" },
  "dashboard.expired": { en: "expired", ar: "منتهية" },
  "dashboard.pendingShort": { en: "pending", ar: "معلّقة" },
  "dashboard.certificates": { en: "Certificates", ar: "الشهادات" },
  "dashboard.issuedThisMonth": { en: "Issued this month", ar: "صادرة هذا الشهر" },
  "dashboard.deptCompliance": { en: "Department Compliance", ar: "الامتثال حسب القسم" },
  "dashboard.competencyStatus": { en: "Competency Status", ar: "حالة الكفاءات" },
  "dashboard.noChartData": { en: "Not enough data to display this chart", ar: "لا توجد بيانات كافية لعرض الرسم البياني" },
  "dashboard.topDelayedDept": { en: "Top delayed department", ar: "أكثر قسم تأخرًا" },
  "dashboard.mostIgnoredVideo": { en: "Most ignored video", ar: "أكثر فيديو تم تجاهله" },

  // License banner
  "license.banner.reminder": { en: "Subscription renewal coming up", ar: "تذكير: اقتراب موعد تجديد الاشتراك" },
  "license.banner.due": { en: "Subscription payment is due", ar: "تنبيه: استحقاق دفع الاشتراك" },
  "license.banner.grace": { en: "Grace period — please renew now", ar: "أنت في فترة السماح — يرجى التجديد الآن" },
  "license.banner.daysToRenewal": { en: "{{n}} day(s) remaining until renewal", ar: "يتبقى {{n}} يوم لانتهاء الاشتراك" },
  "license.banner.graceRemaining": { en: "Subscription expired. {{n}} day(s) of grace remaining", ar: "انتهى الاشتراك. متبقي {{n}} يوم من فترة السماح" },
  "license.banner.pastDue": { en: "Payment past due", ar: "تجاوز موعد الدفع المستحق" },
  "license.banner.dismiss": { en: "Dismiss", ar: "إخفاء" },

  // Locked screen
  "locked.title": { en: "System Temporarily Suspended", ar: "النظام موقوف مؤقتًا" },
  "locked.desc": { en: "Access to the system has been suspended by the platform owner. Please contact your subscription administrator.", ar: "تم إيقاف الوصول إلى النظام من قِبل مالك المنصة. يرجى مراجعة جهة الاشتراك." },

  // Platform Owner
  "owner.title": { en: "Platform Owner Settings", ar: "إعدادات مالك المنصة" },
  "owner.subtitle": { en: "Restricted to the Platform Owner.", ar: "للاستخدام من قبل مالك المنصة فقط." },
  "owner.licenseStatus": { en: "License Status", ar: "حالة الترخيص" },
  "owner.locked": { en: "Locked", ar: "موقوف" },
  "owner.active": { en: "Active", ar: "مفعّل" },
  "owner.lockedAt": { en: "Locked at:", ar: "وقت الإيقاف:" },
  "owner.lockedBy": { en: "By:", ar: "تم بواسطة:" },
  "owner.lockReasonShown": { en: "Reason:", ar: "السبب:" },
  "owner.systemLock": { en: "System Lock", ar: "قفل/تفعيل النظام" },
  "owner.lockReason": { en: "Lock reason (optional)", ar: "سبب الإيقاف (اختياري)" },
  "owner.lockReasonPlaceholder": { en: "Non-payment", ar: "عدم سداد الاشتراك" },
  "owner.stopNow": { en: "Stop System Now", ar: "إيقاف النظام الآن" },
  "owner.stopHelp": { en: "All non-owner sessions will be terminated and login disabled until you unlock.", ar: "سيمنع جميع المستخدمين عدا مالك المنصة من تسجيل الدخول واستخدام النظام." },
  "owner.unlock": { en: "Unlock System", ar: "تفعيل النظام" },
  "owner.unlockHelp": { en: "All user access will resume. Be sure to update the renewal date below first.", ar: "سيتم استئناف وصول جميع المستخدمين. تأكد من تحديث تاريخ التجديد أدناه." },
  "owner.subscriptionRenewal": { en: "Subscription, Renewal & Reminders", ar: "الاشتراك والتجديد والتذكيرات" },
  "owner.paymentDueDate": { en: "Payment Due Date", ar: "تاريخ استحقاق الدفع" },
  "owner.renewalEndDate": { en: "Renewal End Date", ar: "تاريخ نهاية التجديد" },
  "owner.reminderDays": { en: "Reminder starts (days before)", ar: "بدء التذكير قبل (أيام)" },
  "owner.gracePeriodDays": { en: "Grace period (days)", ar: "فترة السماح (أيام)" },
  "owner.msgEn": { en: "Payment message (English)", ar: "نص رسالة الدفع (إنجليزي)" },
  "owner.msgAr": { en: "Payment message (Arabic)", ar: "نص رسالة الدفع (عربي)" },
  "owner.msgEnPlaceholder": { en: "Please renew your subscription to avoid suspension.", ar: "Please renew your subscription to avoid suspension." },
  "owner.msgArPlaceholder": { en: "يرجى تجديد الاشتراك لتجنب إيقاف الخدمة.", ar: "يرجى تجديد الاشتراك لتجنب إيقاف الخدمة." },
  "owner.audit": { en: "Audit Log (last 50)", ar: "سجل التدقيق (آخر 50)" },

  // ===== Status / enums (extras only — base set is above) =====
  "status.onLeave": { en: "On Leave", ar: "في إجازة" },
  "status.approved": { en: "Approved", ar: "معتمد" },
  "status.rejected": { en: "Rejected", ar: "مرفوض" },
  "status.draft": { en: "Draft", ar: "مسودة" },
  "status.published": { en: "Published", ar: "منشور" },
  "status.archived": { en: "Archived", ar: "مؤرشف" },
  "status.notStarted": { en: "Not Started", ar: "لم يبدأ" },
  "status.watched": { en: "Watched", ar: "تمت المشاهدة" },
  "status.notAttempted": { en: "Not Attempted", ar: "لم يحاول" },
  "status.openedNoExam": { en: "Opened — No Exam", ar: "فُتح — بدون اختبار" },

  "result.pass": { en: "Pass", ar: "نجاح" },
  "result.fail": { en: "Fail", ar: "رسوب" },
  "result.conditional": { en: "Conditional", ar: "مشروط" },
  "result.competent": { en: "Competent", ar: "كفؤ" },
  "result.notCompetent": { en: "Not Competent", ar: "غير كفؤ" },
  "result.met": { en: "Met", ar: "مستوفى" },
  "result.notMet": { en: "Not Met", ar: "غير مستوفى" },
  "result.partial": { en: "Partial", ar: "جزئي" },

  "risk.critical": { en: "Critical", ar: "حرج" },
  "risk.high": { en: "High", ar: "عالٍ" },
  "risk.medium": { en: "Medium", ar: "متوسط" },
  "risk.low": { en: "Low", ar: "منخفض" },

  "trainingType.initial": { en: "Initial", ar: "أولي" },
  "trainingType.refresher": { en: "Refresher", ar: "تنشيطي" },
  "trainingType.corrective": { en: "Corrective", ar: "تصحيحي" },
  "trainingType.onboarding": { en: "Onboarding", ar: "تعريفي" },
  "trainingType.mandatory": { en: "Mandatory", ar: "إلزامي" },
  "trainingType.optional": { en: "Optional", ar: "اختياري" },

  "method.directObservation": { en: "Direct Observation", ar: "ملاحظة مباشرة" },
  "method.writtenTest": { en: "Written Test", ar: "اختبار تحريري" },
  "method.practicalDemonstration": { en: "Practical Demonstration", ar: "تطبيق عملي" },
  "method.caseStudy": { en: "Case Study", ar: "دراسة حالة" },
  "method.blindSample": { en: "Blind Sample", ar: "عينة عمياء" },

  // ===== Gap analysis =====
  "gap.totalGaps": { en: "Total Gaps", ar: "إجمالي الفجوات" },
  "gap.kind.videoNotStarted": { en: "Video Not Started", ar: "لم يبدأ مشاهدة الفيديو" },
  "gap.kind.videoNotStartedOverdue": { en: "Video Overdue", ar: "متأخر في مشاهدة الفيديو" },
  "gap.kind.videoNoExam": { en: "Watched — No Exam", ar: "شاهد الفيديو ولم يدخل الاختبار" },
  "gap.kind.examAttemptsExhausted": { en: "Exam Attempts Exhausted", ar: "استنفد محاولات الاختبار" },
  "gap.kind.examPending": { en: "Exam Pending", ar: "اختبار قيد الانتظار" },
  "gap.kind.competencyExpired": { en: "Competency Expired", ar: "انتهت الكفاءة" },
  "gap.kind.competencyExpiring30": { en: "Competency Expiring (30d)", ar: "كفاءة على وشك الانتهاء (30 يومًا)" },
  "gap.kind.competencyExpiring60": { en: "Competency Expiring (60d)", ar: "كفاءة على وشك الانتهاء (60 يومًا)" },
  "gap.kind.competencyPendingApproval": { en: "Competency Pending Approval", ar: "كفاءة بانتظار الاعتماد" },
  "gap.kind.mandatoryNotCompleted": { en: "Mandatory Not Completed", ar: "تدريب إلزامي غير مكتمل" },
  "gap.kind.sopNotAcknowledged": { en: "SOP Not Acknowledged", ar: "إجراء عمل قياسي لم يُوقَّع" },

  "gap.detail.videoNotStartedOverdue": { en: "Video not started; {{days}} days overdue", ar: "لم تبدأ مشاهدة الفيديو؛ متأخر {{days}} يومًا" },
  "gap.detail.videoNotStarted": { en: "Video assigned but not opened", ar: "تم تعيين الفيديو ولم يُفتح بعد" },
  "gap.detail.videoNoExam": { en: "Watched video but did not take the exam", ar: "شاهد الفيديو ولم يدخل الاختبار" },
  "gap.detail.examFailed": { en: "Failed {{attempts}} attempts", ar: "رسب في {{attempts}} محاولات" },
  "gap.detail.competencyExpired": { en: "Competency expired {{days}} days ago", ar: "انتهت الكفاءة منذ {{days}} يومًا" },
  "gap.detail.competencyExpiring": { en: "Competency expires in {{days}} days", ar: "تنتهي الكفاءة خلال {{days}} يومًا" },
  "gap.detail.competencyPendingApproval": { en: "Awaiting supervisor approval", ar: "بانتظار اعتماد المشرف" },
  "gap.detail.mandatoryNotCompleted": { en: "Mandatory training \"{{plan}}\" not completed", ar: "لم يُستكمل التدريب الإلزامي \"{{plan}}\"" },

  "gap.reco.reminderEscalate": { en: "Send reminder + escalate to supervisor", ar: "إرسال تذكير وتصعيد للمشرف" },
  "gap.reco.reminder": { en: "Send reminder", ar: "إرسال تذكير" },
  "gap.reco.examReminder": { en: "Send exam reminder", ar: "إرسال تذكير لأداء الاختبار" },
  "gap.reco.resetAttempts": { en: "Reset attempts after retraining; consider task suspension", ar: "إعادة المحاولات بعد إعادة التدريب؛ مع التفكير في إيقاف المهام" },
  "gap.reco.scheduleReassessmentNow": { en: "Schedule reassessment immediately; suspend related tasks", ar: "جدولة إعادة التقييم فورًا؛ وإيقاف المهام المرتبطة" },
  "gap.reco.scheduleReassessment30": { en: "Schedule reassessment within 30 days", ar: "جدولة إعادة التقييم خلال 30 يومًا" },
  "gap.reco.planReassessment": { en: "Plan reassessment", ar: "التخطيط لإعادة التقييم" },
  "gap.reco.escalateSupervisor": { en: "Escalate to supervisor", ar: "التصعيد للمشرف" },
  "gap.reco.suspendAndAssign": { en: "Suspend related authorized tasks; assign training immediately", ar: "إيقاف المهام المعتمدة المرتبطة؛ وتعيين التدريب فورًا" },
  "gap.reco.assignTraining": { en: "Assign training", ar: "تعيين التدريب" },

  // Compliance row
  "compliance.passed": { en: "Passed", ar: "ناجح" },
  "compliance.failed": { en: "Failed", ar: "راسب" },
  "compliance.daysOverdue": { en: "{{n}}d overdue", ar: "متأخر {{n}} يومًا" },

  // Employees / plans / sessions / certs / exams /competencies
  "employees.col.name": { en: "Employee", ar: "الموظف" },
  "employees.col.dept": { en: "Department", ar: "القسم" },
  "employees.col.job": { en: "Job Title", ar: "المسمى الوظيفي" },
  "employees.col.status": { en: "Status", ar: "الحالة" },
  "employees.add": { en: "Add Employee", ar: "إضافة موظف" },
  "employees.empty.title": { en: "No employees found", ar: "لا يوجد موظفون" },
  "employees.empty.desc": { en: "Add your first employee to get started.", ar: "أضف أول موظف للبدء." },
  "label.fullNameEn": { en: "Full Name (EN)", ar: "الاسم الكامل (إنجليزي)" },
  "label.fullNameAr": { en: "Full Name (AR)", ar: "الاسم الكامل (عربي)" },
  "label.jobTitle": { en: "Job Title", ar: "المسمى الوظيفي" },
  "label.type": { en: "Type", ar: "النوع" },
  "label.validity": { en: "Validity", ar: "مدة الصلاحية" },
  "label.validityMonths": { en: "Validity (months)", ar: "مدة الصلاحية (أشهر)" },
  "label.months": { en: "months", ar: "شهر" },
  "label.startDate": { en: "Start Date", ar: "تاريخ البدء" },
  "label.endDate": { en: "End Date", ar: "تاريخ الانتهاء" },
  "label.mandatory": { en: "Mandatory", ar: "إلزامي" },
  "label.requiresExam": { en: "Requires Exam", ar: "يتطلب اختبارًا" },
  "label.requiresCompetency": { en: "Requires Competency", ar: "يتطلب تقييم كفاءة" },
  "label.issuesCertificate": { en: "Issues Certificate", ar: "يصدر شهادة" },
  "label.nameEn": { en: "Name (EN)", ar: "الاسم (إنجليزي)" },
  "label.nameAr": { en: "Name (AR)", ar: "الاسم (عربي)" },
  "plan.add": { en: "New Training Plan", ar: "خطة تدريب جديدة" },
  "plan.edit": { en: "Edit Training Plan", ar: "تعديل خطة التدريب" },
  "plan.empty.title": { en: "No plans found", ar: "لا توجد خطط" },
  "plan.empty.desc": { en: "Create your first training plan.", ar: "أنشئ أول خطة تدريب." },
  "plan.col.plan": { en: "Plan", ar: "الخطة" },

  "comp.col.employee": { en: "Employee", ar: "الموظف" },
  "comp.col.plan": { en: "Plan", ar: "الخطة" },
  "comp.col.assessor": { en: "Assessor", ar: "المُقيِّم" },
  "comp.col.date": { en: "Date", ar: "التاريخ" },
  "comp.col.result": { en: "Result", ar: "النتيجة" },
  "comp.field.assessorName": { en: "Assessor Name", ar: "اسم المُقيِّم" },
  "comp.field.method": { en: "Method", ar: "الطريقة" },
  "comp.field.assessmentDate": { en: "Assessment Date", ar: "تاريخ التقييم" },
  "comp.field.nextAssessment": { en: "Next Assessment", ar: "التقييم التالي" },
  "comp.field.overall": { en: "Overall Result", ar: "النتيجة الإجمالية" },
  "comp.field.notes": { en: "Notes", ar: "ملاحظات" },
  "comp.field.actionPlan": { en: "Action Plan", ar: "خطة إجراءات" },
  "comp.criteria": { en: "Criteria", ar: "المعايير" },
  "comp.criteriaName": { en: "Criterion name", ar: "اسم المعيار" },
  "comp.notesOpt": { en: "Notes (optional)", ar: "ملاحظات (اختياري)" },
  "comp.errAtLeastOne": { en: "Add at least one criterion", ar: "أضف معيارًا واحدًا على الأقل" },

  "action.select": { en: "Select", ar: "اختر" },
  "error.generic": { en: "Something went wrong. Please try again.", ar: "حدث خطأ ما. الرجاء المحاولة مرة أخرى." },
  "gap.col.plan": { en: "Plan", ar: "الخطة" },
};

const missingKeys = new Set<string>();

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem("app-lang");
    return saved === "en" || saved === "ar" ? saved : "ar";
  });

  useEffect(() => {
    localStorage.setItem("app-lang", language);
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;
  }, [language]);

  const t = (key: string, replacements?: Record<string, string | number>) => {
    const entry = dictionary[key];
    if (!entry) {
      if (import.meta.env.DEV && !missingKeys.has(key)) {
        missingKeys.add(key);
        // eslint-disable-next-line no-console
        console.warn("[i18n] Missing translation key:", key);
      }
      return key;
    }
    let text = entry[language] || entry.en || key;
    if (replacements) {
      Object.entries(replacements).forEach(([k, v]) => {
        text = text.replace(`{{${k}}}`, String(v));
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
