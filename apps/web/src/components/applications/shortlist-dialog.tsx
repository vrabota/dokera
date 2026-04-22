import { Button } from "@dokera/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@dokera/ui/components/dialog";
import { Input } from "@dokera/ui/components/input";
import { Label } from "@dokera/ui/components/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

export function ShortlistDialog({
  open,
  onOpenChange,
  jobPostId,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  jobPostId: string;
}) {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [availabilityDate, setAvailabilityDate] = useState("");

  const { data: physicians = [] } = useQuery({
    ...orpc.physicians.list.queryOptions(),
    enabled: open,
  });

  const { data: applicants = [] } = useQuery({
    ...orpc.applications.listForJob.queryOptions({ input: { jobPostId } }),
    enabled: open,
  });

  const availablePhysicians = useMemo(() => {
    const appliedIds = new Set(applicants.map((a) => a.physicianId));
    return physicians.filter((p) => !appliedIds.has(p.id));
  }, [physicians, applicants]);

  const create = useMutation(
    orpc.applications.create.mutationOptions({
      onSuccess: async () => {
        toast.success("Physician shortlisted");
        await qc.invalidateQueries({
          queryKey: orpc.applications.listForJob.queryKey({
            input: { jobPostId },
          }),
        });
        setSelectedId(null);
        setAvailabilityDate("");
        onOpenChange(false);
      },
      onError: (err: unknown) => {
        const message = (err as { message?: string })?.message ?? "Shortlist failed";
        toast.error(message);
      },
    }),
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !availabilityDate) return;
    create.mutate({
      jobPostId,
      physicianId: selectedId,
      availabilityDate,
      status: "shortlisted",
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Shortlist a physician</DialogTitle>
            <DialogDescription>
              Pick a physician and an availability date. The application is created with status "Shortlisted".
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label>Physician</Label>
            <div className="max-h-[260px] overflow-auto rounded-md border border-border">
              {availablePhysicians.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">
                  All seeded physicians have already applied to this job.
                </div>
              ) : (
                <ul>
                  {availablePhysicians.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(p.id)}
                        className={
                          "block w-full border-b border-border px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted " +
                          (selectedId === p.id ? "bg-muted" : "")
                        }
                      >
                        <div className="font-medium text-foreground">{p.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {p.specialty} · {p.location}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="shortlist-availability">Availability date</Label>
            <Input
              id="shortlist-availability"
              type="date"
              value={availabilityDate}
              onChange={(e) => setAvailabilityDate(e.target.value)}
              required
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!selectedId || !availabilityDate || create.isPending}
            >
              {create.isPending ? "Shortlisting…" : "Shortlist physician"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
