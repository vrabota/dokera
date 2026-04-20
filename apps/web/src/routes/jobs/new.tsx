import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { JobPostForm } from "@/components/job-posts/job-post-form";
import { getUser } from "@/functions/get-user";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/jobs/new")({
  component: JobsNewPage,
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

function JobsNewPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [serverError, setServerError] = useState<
    { message: string; missing?: string[] } | null
  >(null);

  const create = useMutation(
    orpc.jobPosts.create.mutationOptions({
      onSuccess: async (row) => {
        toast.success("Job post created");
        await qc.invalidateQueries({ queryKey: orpc.jobPosts.list.queryKey() });
        void navigate({ to: "/jobs/$id", params: { id: row.id } });
      },
      onError: (err: unknown) => {
        const data = (err as { data?: { code?: string; missing?: string[] } })?.data;
        const message = (err as { message?: string })?.message ?? "Create failed";
        setServerError({ message, missing: data?.missing });
        toast.error(message);
      },
    }),
  );

  return (
    <div className="mx-auto w-full max-w-3xl px-7 py-7">
      <p className="font-mono text-xs tracking-wide text-muted-foreground">
        dokera / jobs / new
      </p>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">New job post</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Required fields must be filled to mark the post Open.
      </p>

      <JobPostForm
        submitLabel="Create job post"
        onSubmit={async (values) => {
          setServerError(null);
          await create.mutateAsync(values);
        }}
        onCancel={() => navigate({ to: "/jobs" })}
        serverError={serverError}
      />
    </div>
  );
}
