import { Badge } from "@dokera/ui/components/badge";
import { cn } from "@dokera/ui/lib/utils";

export type ApplicationStatus = "applied" | "shortlisted" | "rejected";

const STYLES: Record<ApplicationStatus, string> = {
  applied: "border-sky-300 bg-sky-50 text-sky-700",
  shortlisted: "border-violet-300 bg-violet-50 text-violet-700",
  rejected: "border-rose-300 bg-rose-50 text-rose-700",
};

const DOT: Record<ApplicationStatus, string> = {
  applied: "bg-sky-500 shadow-[0_0_0_3px_rgba(14,165,233,0.18)]",
  shortlisted: "bg-violet-500 shadow-[0_0_0_3px_rgba(139,92,246,0.18)]",
  rejected: "bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.18)]",
};

const LABEL: Record<ApplicationStatus, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  rejected: "Rejected",
};

export function ApplicationStatusPill({
  status,
  className,
}: {
  status: ApplicationStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wider uppercase",
        STYLES[status],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOT[status])} />
      {LABEL[status]}
    </Badge>
  );
}
