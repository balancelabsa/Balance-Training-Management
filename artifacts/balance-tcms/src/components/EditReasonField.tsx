import { useLanguage } from "@/lib/i18n";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle } from "lucide-react";

/**
 * Use on edit forms whenever the record being edited is in an active /
 * published state. The backend rejects updates without a reason of 5+ chars
 * for protected records.
 */
export function EditReasonField({
  value, onChange, required, statusLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  required: boolean;
  statusLabel?: string;
}) {
  const { language } = useLanguage();
  const ar = language === "ar";
  if (!required) return null;
  return (
    <div className="sm:col-span-2 border-t pt-3 mt-2">
      <div className="text-xs flex items-start gap-1.5 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded p-2 mb-2">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          {ar
            ? `هذا السجل في حالة ${statusLabel ?? "نشطة"}. يلزم توثيق سبب التعديل (5 أحرف على الأقل) للحفاظ على قابلية التتبع.`
            : `This record is ${statusLabel ?? "active/published"}. A documented edit reason (5+ chars) is required for traceability.`}
        </span>
      </div>
      <Label>{ar ? "سبب التعديل *" : "Edit reason *"}</Label>
      <Textarea
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={ar ? "مثال: تصحيح اسم المدرب بناءً على طلب القسم" : "e.g. corrected trainer name per department request"}
        data-testid="input-edit-reason"
      />
    </div>
  );
}
