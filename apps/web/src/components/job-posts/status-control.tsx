import { ToggleGroup, ToggleGroupItem } from "@dokera/ui/components/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@dokera/ui/components/tooltip";
import { cn } from "@dokera/ui/lib/utils";

import type { JobPostStatus } from "./status-pill";

const STATUSES: JobPostStatus[] = ["draft", "open", "closed"];

const LABEL: Record<JobPostStatus, string> = {
  draft: "Draft",
  open: "Open",
  closed: "Closed",
};

const ITEM_CLASSES =
  "h-9 min-w-20 rounded-none px-4 text-xs font-medium transition-colors " +
  "text-muted-foreground hover:bg-transparent hover:text-foreground " +
  "aria-pressed:bg-primary aria-pressed:text-primary-foreground " +
  "aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground";

export function StatusControl({
  value,
  onChange,
  canOpen,
  missing,
  disabled,
}: {
  value: JobPostStatus;
  onChange: (next: JobPostStatus) => void;
  canOpen: boolean;
  missing: string[];
  disabled?: boolean;
}) {
  const openLocked = !canOpen;
  const lockedMessage =
    missing.length > 0
      ? `Fill ${missing.join(", ")} before setting to Open`
      : "Cannot set to Open right now";

  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(v) => {
        const next = v[0];
        if (!next) return;
        if (next === "open" && openLocked) return;
        onChange(next as JobPostStatus);
      }}
      className={cn(
        "inline-flex overflow-hidden rounded-md border border-border bg-muted p-0",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      {STATUSES.map((status, i) => {
        const isLocked = status === "open" && openLocked;

        const item = (
          <ToggleGroupItem
            value={status}
            aria-disabled={isLocked || undefined}
            aria-label={
              isLocked ? `${LABEL[status]} — ${lockedMessage}` : LABEL[status]
            }
            className={cn(
              ITEM_CLASSES,
              i > 0 && "border-l border-border",
              isLocked &&
                "cursor-not-allowed text-muted-foreground/60 hover:text-muted-foreground/60",
            )}
          >
            {LABEL[status]}
          </ToggleGroupItem>
        );

        if (!isLocked) return <span key={status} className="inline-flex">{item}</span>;

        return (
          <Tooltip key={status}>
            <TooltipTrigger
              delay={150}
              render={<span className="inline-flex" />}
            >
              {item}
            </TooltipTrigger>
            <TooltipContent>{lockedMessage}</TooltipContent>
          </Tooltip>
        );
      })}
    </ToggleGroup>
  );
}
