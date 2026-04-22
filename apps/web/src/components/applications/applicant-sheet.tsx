import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@dokera/ui/components/sheet";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

import {
  ApplicationStatusControl,
} from "./application-status-control";

export function ApplicantSheet({
  applicationId,
  jobPostId,
  open,
  onOpenChange,
}: {
  applicationId: string | null;
  jobPostId: string;
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const qc = useQueryClient();

  const { data: app } = useQuery({
    ...orpc.applications.getById.queryOptions({
      input: { id: applicationId ?? "" },
    }),
    enabled: Boolean(applicationId) && open,
  });

  const updateStatus = useMutation(
    orpc.applications.updateStatus.mutationOptions({
      onSuccess: async () => {
        toast.success("Status updated");
        await Promise.all([
          qc.invalidateQueries({
            queryKey: orpc.applications.listForJob.queryKey({
              input: { jobPostId },
            }),
          }),
          applicationId
            ? qc.invalidateQueries({
                queryKey: orpc.applications.getById.queryKey({
                  input: { id: applicationId },
                }),
              })
            : Promise.resolve(),
        ]);
      },
      onError: (err: unknown) => {
        const message = (err as { message?: string })?.message ?? "Status change failed";
        toast.error(message);
      },
    }),
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[420px] sm:w-[480px]">
        <SheetHeader>
          <SheetTitle>{app?.physician.name ?? "Applicant"}</SheetTitle>
          <SheetDescription className="font-mono text-xs">
            {app ? `Application · ${app.id.slice(0, 8)}` : ""}
          </SheetDescription>
        </SheetHeader>

        {app ? (
          <div className="mt-5 flex flex-col gap-5 px-4">
            <div className="grid grid-cols-2 overflow-hidden rounded-md border border-border">
              <Fact k="Specialty" v={app.physician.specialty} />
              <Fact k="Location" v={app.physician.location} />
              <Fact k="Availability" v={app.availabilityDate} mono />
              <Fact
                k="Created"
                v={new Date(app.createdAt).toISOString().slice(0, 10)}
                mono
              />
            </div>

            <div>
              <div className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                Status
              </div>
              <ApplicationStatusControl
                value={app.status}
                disabled={updateStatus.isPending}
                onChange={(next) =>
                  updateStatus.mutate({ id: app.id, status: next })
                }
              />
            </div>
          </div>
        ) : (
          <div className="mt-5 px-4 text-sm text-muted-foreground">Loading…</div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Fact({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="border border-border bg-card p-3">
      <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">
        {k}
      </div>
      <div className={mono ? "font-mono text-sm" : "text-sm font-medium"}>{v}</div>
    </div>
  );
}
