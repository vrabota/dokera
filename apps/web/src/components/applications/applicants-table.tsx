import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dokera/ui/components/table";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

import {
  ApplicationStatusControl,
} from "./application-status-control";
import type { ApplicationStatus } from "./application-status-pill";

type Row = {
  id: string;
  availabilityDate: string;
  status: ApplicationStatus;
  createdAt: string | Date;
  physician: { id: string; name: string; specialty: string; location: string };
};

export function ApplicantsTable({
  rows,
  jobPostId,
  onRowOpen,
}: {
  rows: Row[];
  jobPostId: string;
  onRowOpen: (id: string) => void;
}) {
  const qc = useQueryClient();

  const updateStatus = useMutation(
    orpc.applications.updateStatus.mutationOptions({
      onSuccess: async () => {
        toast.success("Status updated");
        await qc.invalidateQueries({
          queryKey: orpc.applications.listForJob.queryKey({
            input: { jobPostId },
          }),
        });
      },
      onError: (err: unknown) => {
        const message = (err as { message?: string })?.message ?? "Status change failed";
        toast.error(message);
      },
    }),
  );

  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        No applicants yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Specialty</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Availability</TableHead>
            <TableHead>Status</TableHead>
            <TableHead aria-label="open" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell>
                <button
                  type="button"
                  className="block text-left"
                  onClick={() => onRowOpen(r.id)}
                >
                  <div className="font-semibold text-foreground">
                    {r.physician.name}
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    Applied {new Date(r.createdAt).toISOString().slice(0, 10)}
                  </div>
                </button>
              </TableCell>
              <TableCell>{r.physician.specialty}</TableCell>
              <TableCell>{r.physician.location}</TableCell>
              <TableCell className="font-mono text-xs text-muted-foreground">
                {r.availabilityDate}
              </TableCell>
              <TableCell>
                <ApplicationStatusControl
                  value={r.status}
                  disabled={updateStatus.isPending}
                  onChange={(next) => updateStatus.mutate({ id: r.id, status: next })}
                />
              </TableCell>
              <TableCell className="text-muted-foreground">
                <button type="button" onClick={() => onRowOpen(r.id)}>
                  <ChevronRight className="size-4" />
                </button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
