import { ToggleGroup, ToggleGroupItem } from "@dokera/ui/components/toggle-group";
import { cn } from "@dokera/ui/lib/utils";

import type { ApplicationStatus } from "./application-status-pill";

const STATUSES: ApplicationStatus[] = ["applied", "shortlisted", "rejected"];

const LABEL: Record<ApplicationStatus, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  rejected: "Rejected",
};

const ITEM_CLASSES =
  "h-8 min-w-24 rounded-none px-3 text-[11px] font-medium transition-colors " +
  "text-muted-foreground hover:bg-transparent hover:text-foreground " +
  "aria-pressed:bg-primary aria-pressed:text-primary-foreground " +
  "aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground";

export function ApplicationStatusControl({
  value,
  onChange,
  disabled,
}: {
  value: ApplicationStatus;
  onChange: (next: ApplicationStatus) => void;
  disabled?: boolean;
}) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(v) => {
        const next = v[0];
        if (!next) return;
        onChange(next as ApplicationStatus);
      }}
      className={cn(
        "inline-flex overflow-hidden rounded-md border border-border bg-muted p-0",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      {STATUSES.map((status, i) => (
        <ToggleGroupItem
          key={status}
          value={status}
          aria-label={LABEL[status]}
          className={cn(ITEM_CLASSES, i > 0 && "border-l border-border")}
        >
          {LABEL[status]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
