import { ToggleGroup, ToggleGroupItem } from "@dokera/ui/components/toggle-group";
import { cn } from "@dokera/ui/lib/utils";

import type { JobPostStatus } from "./status-pill";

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
  const openDisabledTitle =
    !canOpen && missing.length > 0
      ? `Fill ${missing.join(", ")} before setting to Open`
      : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <ToggleGroup
        value={[value]}
        onValueChange={(v) => {
          const next = v[0];
          if (next) onChange(next as JobPostStatus);
        }}
        className={cn(
          "rounded-md border border-border bg-muted p-0.5",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        <ToggleGroupItem value="draft" className="text-xs">
          Draft
        </ToggleGroupItem>
        <ToggleGroupItem
          value="open"
          disabled={!canOpen}
          title={openDisabledTitle}
          className={cn(
            "text-xs",
            value === "open" && "data-[state=on]:bg-emerald-50 data-[state=on]:text-emerald-700",
          )}
        >
          Open
        </ToggleGroupItem>
        <ToggleGroupItem value="closed" className="text-xs">
          Closed
        </ToggleGroupItem>
      </ToggleGroup>
      {!canOpen && missing.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Open requires: {missing.join(", ")}
        </p>
      ) : null}
    </div>
  );
}
