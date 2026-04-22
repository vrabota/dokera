import { Button } from "@dokera/ui/components/button";
import { Input } from "@dokera/ui/components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dokera/ui/components/table";
import { cn } from "@dokera/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { ApplicationStatusPill, type ApplicationStatus } from "@/components/applications/application-status-pill";

import { StatusPill, type JobPostStatus } from "./status-pill";

type Row = {
  id: string;
  title: string;
  specialty: string;
  location: string;
  scheduleType: string | null;
  startDate: string | null;
  status: JobPostStatus;
  createdAt: string | Date;
  application?: {
    id: string;
    status: ApplicationStatus;
    availabilityDate: string;
  } | null;
};

const STATUSES: Array<"all" | JobPostStatus> = ["all", "draft", "open", "closed"];

const SCHEDULE_LABEL: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  locum: "Locum",
  contract: "Contract",
  per_diem: "Per diem",
};

export function JobPostsTable({
  rows,
  mode = "admin",
  onApply,
}: {
  rows: Row[];
  mode?: "admin" | "physician";
  onApply?: (row: Row) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");

  const counts = useMemo(() => {
    const c = { all: rows.length, draft: 0, open: 0, closed: 0 } as Record<
      (typeof STATUSES)[number],
      number
    >;
    for (const r of rows) c[r.status] += 1;
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.specialty.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q)
      );
    });
  }, [rows, query, status]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5">
          <Search className="size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, specialty, or location…"
            className="h-6 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex gap-1 rounded-md border border-border bg-background p-0.5">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={cn(
                "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground",
                status === s && "bg-muted text-foreground",
              )}
            >
              <span className="capitalize">{s}</span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {counts[s]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Specialty</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Schedule</TableHead>
              <TableHead>Start</TableHead>
              <TableHead>Status</TableHead>
              {mode === "physician" ? <TableHead>Application</TableHead> : null}
              <TableHead aria-label="open" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={mode === "physician" ? 8 : 7}
                  className="py-12 text-center text-sm text-muted-foreground"
                >
                  {rows.length === 0
                    ? "No job posts available."
                    : "No job posts match this filter."}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="hover:bg-muted">
                  <TableCell>
                    <Link to="/jobs/$id" params={{ id: r.id }} className="block">
                      <div className="font-semibold text-foreground">{r.title}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {new Date(r.createdAt).toISOString().slice(0, 10)}
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>{r.specialty}</TableCell>
                  <TableCell>{r.location}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.scheduleType ? SCHEDULE_LABEL[r.scheduleType] : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {r.startDate ?? "—"}
                  </TableCell>
                  <TableCell>
                    <StatusPill status={r.status} />
                  </TableCell>
                  {mode === "physician" ? (
                    <TableCell>
                      {r.application ? (
                        <ApplicationStatusPill status={r.application.status} />
                      ) : r.status === "open" ? (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.preventDefault();
                            onApply?.(r);
                          }}
                        >
                          Apply
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {r.status === "closed" ? "Closed" : "Draft"}
                        </span>
                      )}
                    </TableCell>
                  ) : null}
                  <TableCell className="text-muted-foreground">
                    <Link to="/jobs/$id" params={{ id: r.id }}>
                      <ChevronRight className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
