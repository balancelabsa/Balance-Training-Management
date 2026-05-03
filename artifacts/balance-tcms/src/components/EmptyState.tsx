import React from "react";
import { LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  icon: LucideIcon;
  titleKey: string;
  descriptionKey: string;
  actionKey?: string;
  onAction?: () => void;
}

export function EmptyState({ icon: Icon, titleKey, descriptionKey, actionKey, onAction }: EmptyStateProps) {
  const t = useT();

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
        <Icon className="h-6 w-6 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-1">
        {t(titleKey)}
      </h3>
      <p className="text-sm text-muted-foreground max-w-sm mb-6">
        {t(descriptionKey)}
      </p>
      {actionKey && onAction && (
        <Button onClick={onAction} variant="outline">
          {t(actionKey)}
        </Button>
      )}
    </div>
  );
}
