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
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

export function ApplyDialog({
  open,
  onOpenChange,
  jobPostId,
  jobTitle,
  physicianId,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  jobPostId: string;
  jobTitle: string;
  physicianId: string;
}) {
  const qc = useQueryClient();
  const [availabilityDate, setAvailabilityDate] = useState("");

  const create = useMutation(
    orpc.applications.create.mutationOptions({
      onSuccess: async () => {
        toast.success("Application submitted");
        await Promise.all([
          qc.invalidateQueries({
            queryKey: orpc.jobPosts.list.queryKey({ input: { physicianId } }),
          }),
          qc.invalidateQueries({
            queryKey: orpc.jobPosts.getById.queryKey({
              input: { id: jobPostId, physicianId },
            }),
          }),
          qc.invalidateQueries({
            queryKey: orpc.applications.listForJob.queryKey({
              input: { jobPostId },
            }),
          }),
        ]);
        onOpenChange(false);
        setAvailabilityDate("");
      },
      onError: (err: unknown) => {
        const message = (err as { message?: string })?.message ?? "Apply failed";
        toast.error(message);
      },
    }),
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!availabilityDate) return;
    create.mutate({
      jobPostId,
      physicianId,
      availabilityDate,
      status: "applied",
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Apply to “{jobTitle}”</DialogTitle>
            <DialogDescription>
              Confirm the date you could start in this role.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="availability-date">Availability date</Label>
            <Input
              id="availability-date"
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
            <Button type="submit" disabled={!availabilityDate || create.isPending}>
              {create.isPending ? "Submitting…" : "Submit application"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
