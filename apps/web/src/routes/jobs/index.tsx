import { Button } from "@dokera/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { FileText, Plus } from "lucide-react";
import { useState } from "react";

import { ApplyDialog } from "@/components/applications/apply-dialog";
import { EmptyState } from "@/components/job-posts/empty-state";
import { JobPostsTable } from "@/components/job-posts/job-posts-table";
import { usePersona } from "@/components/persona/persona-context";
import { getUser } from "@/functions/get-user";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/jobs/")({
  component: JobsListPage,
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

function JobsListPage() {
  const { persona } = usePersona();
  const physicianId = persona.kind === "physician" ? persona.physicianId : undefined;

  const { data: jobs = [], isLoading } = useQuery(
    orpc.jobPosts.list.queryOptions({
      input: physicianId ? { physicianId } : undefined,
    }),
  );

  const [applyTarget, setApplyTarget] = useState<{ id: string; title: string } | null>(null);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-7 py-7">
      <div className="mb-6 flex items-end justify-between gap-5">
        <div>
          <p className="font-mono text-xs tracking-wide text-muted-foreground">
            dokera / jobs
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Job Posts
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {persona.kind === "admin"
              ? "Create and manage hospital job postings."
              : "Browse open roles and submit your application."}
          </p>
        </div>
        {persona.kind === "admin" ? (
          <Link to="/jobs/new">
            <Button>
              <Plus className="size-4" /> New job post
            </Button>
          </Link>
        ) : null}
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card p-8 text-sm text-muted-foreground">
          Loading…
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={<FileText className="size-5" />}
            title={persona.kind === "admin" ? "No job posts available" : "No openings yet"}
            description={
              persona.kind === "admin"
                ? "Create your first job post to get started."
                : "Check back later for new opportunities."
            }
            action={
              persona.kind === "admin" ? (
                <Link to="/jobs/new">
                  <Button>
                    <Plus className="size-4" /> Create job post
                  </Button>
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <JobPostsTable
          rows={jobs}
          mode={persona.kind === "admin" ? "admin" : "physician"}
          onApply={(row) => setApplyTarget({ id: row.id, title: row.title })}
        />
      )}

      {persona.kind === "physician" && applyTarget ? (
        <ApplyDialog
          open
          onOpenChange={(next) => {
            if (!next) setApplyTarget(null);
          }}
          jobPostId={applyTarget.id}
          jobTitle={applyTarget.title}
          physicianId={persona.physicianId}
        />
      ) : null}
    </div>
  );
}
