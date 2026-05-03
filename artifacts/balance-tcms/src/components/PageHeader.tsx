import React from "react";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface PageHeaderProps {
  titleKey: string;
  descriptionKey?: string;
  actionKey?: string;
  onAction?: () => void;
  children?: React.ReactNode;
}

export function PageHeader({ titleKey, descriptionKey, actionKey, onAction, children }: PageHeaderProps) {
  const t = useT();

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {t(titleKey)}
        </h1>
        {descriptionKey && (
          <p className="text-muted-foreground mt-1">
            {t(descriptionKey)}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {children}
        {actionKey && onAction && (
          <Button onClick={onAction}>
            <Plus className="w-4 h-4 mr-2" />
            {t(actionKey)}
          </Button>
        )}
      </div>
    </div>
  );
}
