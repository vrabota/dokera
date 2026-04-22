import { Button } from "@dokera/ui/components/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@dokera/ui/components/tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ApplicantSheet } from "@/components/applications/applicant-sheet";
import { ApplicantsTable } from "@/components/applications/applicants-table";
import { ApplicationStatusPill } from "@/components/applications/application-status-pill";
import { ApplyDialog } from "@/components/applications/apply-dialog";
import { ShortlistDialog } from "@/components/applications/shortlist-dialog";
import { JobPostForm } from "@/components/job-posts/job-post-form";
import { StatusControl } from "@/components/job-posts/status-control";
import { StatusPill } from "@/components/job-posts/status-pill";
import { usePersona } from "@/components/persona/persona-context";
import { getUser } from "@/functions/get-user";
import { orpc } from "@/utils/orpc";

import { canOpen, missingRequired } from "@dokera/api/routers/job-posts/job-posts.utils";

export const Route = createFileRoute("/jobs/$id")({
  component: JobDetailPage,
  beforeLoad: async () => {
    const session = await getUser();
    return { session };
  },
  loader: async ({ context }) => {
    if (!context.session) {
      throw redirect({ to: "/login" });
    }
  },
});

const SCHEDULE_LABEL: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  locum: "Locum",
  contract: "Contract",
  per_diem: "Per diem",
};

function JobDetailPage() {
  const { id } = Route.useParams();
  const { persona } = usePersona();
  const physicianId = persona.kind === "physician" ? persona.physicianId : undefined;

  const qc = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<"details" | "applicants">("details");
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [sheetAppId, setSheetAppId] = useState<string | null>(null);
  const [serverError, setServerError] = useState<
    { message: string; missing?: string[] } | null
  >(null);

  const { data: job, isLoading } = useQuery(
    orpc.jobPosts.getById.queryOptions({
      input: physicianId ? { id, physicianId } : { id },
    }),
  );

  const { data: applicants = [] } = useQuery({
    ...orpc.applications.listForJob.queryOptions({ input: { jobPostId: id } }),
    enabled: persona.kind === "admin",
  });

  const updateStatus = useMutation(
    orpc.jobPosts.updateStatus.mutationOptions({
      onSuccess: async () => {
        toast.success("Status updated");
        await qc.invalidateQueries({
          queryKey: orpc.jobPosts.getById.queryKey({
            input: physicianId ? { id, physicianId } : { id },
          }),
        });
        await qc.invalidateQueries({ queryKey: orpc.jobPosts.list.queryKey() });
      },
      onError: (err: unknown) => {
        const data = (err as { data?: { missing?: string[] } })?.data;
        const message = (err as { message?: string })?.message ?? "Status change failed";
        setServerError({ message, missing: data?.missing });
        toast.error(message);
      },
    }),
  );

  const update = useMutation(
    orpc.jobPosts.update.mutationOptions({
      onSuccess: async () => {
        toast.success("Saved");
        setEditing(false);
        await qc.invalidateQueries({
          queryKey: orpc.jobPosts.getById.queryKey({
            input: physicianId ? { id, physicianId } : { id },
          }),
        });
        await qc.invalidateQueries({ queryKey: orpc.jobPosts.list.queryKey() });
      },
      onError: (err: unknown) => {
        const data = (err as { data?: { missing?: string[] } })?.data;
        const message = (err as { message?: string })?.message ?? "Save failed";
        setServerError({ message, missing: data?.missing });
        toast.error(message);
      },
    }),
  );

  const remove = useMutation(
    orpc.jobPosts.delete.mutationOptions({
      onSuccess: async () => {
        toast.success("Deleted");
        await qc.invalidateQueries({ queryKey: orpc.jobPosts.list.queryKey() });
        void navigate({ to: "/jobs" });
      },
    }),
  );

  const workflow = useMemo(() => {
    if (!job) return { canOpen: false, missing: [] as string[] };
    return { canOpen: canOpen(job), missing: missingRequired(job) };
  }, [job]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-sm text-muted-foreground">Loading…</div>
    );
  }
  if (!job) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-sm text-muted-foreground">Not found.</div>
    );
  }

  const isAdmin = persona.kind === "admin";
  const application = "application" in job ? job.application : null;

  // Admin edit mode — replaces the Details tab content in place.
  if (isAdmin && editing) {
    return (
      <div className="mx-auto w-full max-w-3xl px-7 py-7">
        <p className="font-mono text-xs tracking-wide text-muted-foreground">
          dokera / jobs / {id.slice(0, 8)} / edit
        </p>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Edit job post</h1>
        <JobPostForm
          defaultValues={{
            title: job.title,
            specialty: job.specialty,
            location: job.location,
            scheduleType: job.scheduleType,
            compensation: job.compensation,
            startDate: job.startDate,
            description: job.description,
            status: job.status,
          }}
          submitLabel="Save changes"
          onSubmit={async (values) => {
            setServerError(null);
            await update.mutateAsync({ id, ...values });
          }}
          onCancel={() => setEditing(false)}
          serverError={serverError}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-7 py-7">
      <p className="font-mono text-xs tracking-wide text-muted-foreground">
        dokera / jobs / {id.slice(0, 8)}
      </p>
      <div className="mb-4 flex items-start justify-between gap-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <StatusPill status={job.status} />
            <span>·</span>
            <span>{job.specialty}</span>
            <span>·</span>
            <span>{job.location}</span>
          </div>
        </div>
        {isAdmin ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> Edit
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirm("Delete this job post?")) remove.mutate({ id });
              }}
            >
              <Trash2 className="size-4" /> Delete
            </Button>
          </div>
        ) : (
          <div>
            {application ? (
              <ApplicationStatusPill status={application.status} />
            ) : job.status === "open" ? (
              <Button onClick={() => setApplyOpen(true)}>Apply</Button>
            ) : (
              <span className="text-xs text-muted-foreground">
                {job.status === "closed" ? "Closed" : "Draft"}
              </span>
            )}
          </div>
        )}
      </div>

      {isAdmin ? (
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "details" | "applicants")}
          className="w-full"
        >
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="applicants">
              Applicants ({applicants.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="mt-4">
            <div className="mb-6">
              <StatusControl
                value={job.status}
                canOpen={workflow.canOpen}
                missing={workflow.missing}
                disabled={updateStatus.isPending}
                onChange={(next) => {
                  setServerError(null);
                  updateStatus.mutate({ id, status: next });
                }}
              />
              {serverError ? (
                <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  {serverError.message}
                  {serverError.missing && serverError.missing.length > 0 ? (
                    <>
                      {" "}
                      Missing: <strong>{serverError.missing.join(", ")}</strong>.
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>

            <JobFactGrid job={job} />

            {job.description ? (
              <div className="mt-6">
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Description
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {job.description}
                </p>
              </div>
            ) : null}
          </TabsContent>

          <TabsContent value="applicants" className="mt-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Applicants</h2>
              <Button
                variant="outline"
                disabled={job.status !== "open"}
                title={
                  job.status !== "open"
                    ? "Reopen this job to shortlist new physicians."
                    : undefined
                }
                onClick={() => setShortlistOpen(true)}
              >
                <UserPlus className="size-4" /> Shortlist a physician
              </Button>
            </div>

            <ApplicantsTable
              rows={applicants}
              jobPostId={id}
              onRowOpen={(appId) => setSheetAppId(appId)}
            />

            <ShortlistDialog
              open={shortlistOpen}
              onOpenChange={setShortlistOpen}
              jobPostId={id}
            />

            <ApplicantSheet
              applicationId={sheetAppId}
              jobPostId={id}
              open={Boolean(sheetAppId)}
              onOpenChange={(next) => {
                if (!next) setSheetAppId(null);
              }}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <>
          <JobFactGrid job={job} />

          {job.description ? (
            <div className="mt-6">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Description
              </h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {job.description}
              </p>
            </div>
          ) : null}
        </>
      )}

      {persona.kind === "physician" ? (
        <ApplyDialog
          open={applyOpen}
          onOpenChange={setApplyOpen}
          jobPostId={id}
          jobTitle={job.title}
          physicianId={persona.physicianId}
        />
      ) : null}
    </div>
  );
}

function JobFactGrid({
  job,
}: {
  job: {
    specialty: string;
    location: string;
    scheduleType: string | null;
    startDate: string | null;
    compensation: string | null;
    createdAt: string | Date;
  };
}) {
  return (
    <div className="mb-6 grid grid-cols-2 overflow-hidden rounded-md border border-border">
      <Fact k="Specialty" v={job.specialty} />
      <Fact k="Location" v={job.location} />
      <Fact
        k="Schedule"
        v={job.scheduleType ? SCHEDULE_LABEL[job.scheduleType] : "—"}
      />
      <Fact k="Start date" v={job.startDate ?? "—"} mono />
      <Fact k="Compensation" v={job.compensation ?? "—"} />
      <Fact
        k="Created"
        v={new Date(job.createdAt).toISOString().slice(0, 10)}
        mono
      />
    </div>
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
