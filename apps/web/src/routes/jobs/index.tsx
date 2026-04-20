import { Button } from "@dokera/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { FileText, Plus } from "lucide-react";

import { EmptyState } from "@/components/job-posts/empty-state";
import { JobPostsTable } from "@/components/job-posts/job-posts-table";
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
      throw redirect({
        to: "/login",
      });
    }
  },
});

function JobsListPage() {
  const { data: jobs = [], isLoading } = useQuery(orpc.jobPosts.list.queryOptions());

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
            Create and manage hospital job postings.
          </p>
        </div>
        <Link to="/jobs/new">
          <Button>
            <Plus className="size-4" /> New job post
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card p-8 text-sm text-muted-foreground">
          Loading…
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={<FileText className="size-5" />}
            title="No job posts available"
            description="Create your first job post to get started."
            action={
              <Link to="/jobs/new">
                <Button>
                  <Plus className="size-4" /> Create job post
                </Button>
              </Link>
            }
          />
        </div>
      ) : (
        <JobPostsTable rows={jobs} />
      )}
    </div>
  );
}
