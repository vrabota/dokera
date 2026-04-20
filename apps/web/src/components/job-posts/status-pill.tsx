import { Badge } from "@dokera/ui/components/badge";
import { cn } from "@dokera/ui/lib/utils";

type Status = "draft" | "open" | "closed";

const STYLES: Record<Status, string> = {
  draft:
    "border-slate-300 bg-slate-100 text-slate-600",
  open: "border-emerald-300 bg-emerald-50 text-emerald-700",
  closed: "border-slate-300 bg-slate-50 text-slate-700",
};

const DOT: Record<Status, string> = {
  draft: "bg-slate-500",
  open: "bg-emerald-600 shadow-[0_0_0_3px_rgba(5,150,105,0.18)]",
  closed: "bg-slate-500",
};

const LABEL: Record<Status, string> = {
  draft: "Draft",
  open: "Open",
  closed: "Closed",
};

export function StatusPill({ status }: { status: Status }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wider uppercase",
        STYLES[status],
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOT[status])} />
      {LABEL[status]}
    </Badge>
  );
}

export type { Status as JobPostStatus };
