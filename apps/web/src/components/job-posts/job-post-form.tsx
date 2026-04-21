import { Button } from "@dokera/ui/components/button";
import { Input } from "@dokera/ui/components/input";
import { Label } from "@dokera/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@dokera/ui/components/native-select";
import { Textarea } from "@dokera/ui/components/textarea";
import { cn } from "@dokera/ui/lib/utils";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { z } from "zod";

import { StatusControl } from "./status-control";

import {
  jobPostCreateInput,
  scheduleTypeValues,
} from "@dokera/api/routers/job-posts/job-posts.dto";
import { canOpen, missingRequired } from "@dokera/api/routers/job-posts/job-posts.utils";

export type JobPostFormValues = z.infer<typeof jobPostCreateInput>;

function getErrorMessage(err: unknown): string | undefined {
  if (!err) return undefined;
  if (typeof err === "string") return err;
  if (typeof err === "object" && "message" in err && typeof (err as Record<string, unknown>).message === "string") {
    return (err as { message: string }).message;
  }
  return String(err);
}

const SCHEDULE_LABELS: Record<(typeof scheduleTypeValues)[number], string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  locum: "Locum",
  contract: "Contract",
  per_diem: "Per diem",
};

const SPECIALTY_OPTIONS = [
  "Internal Medicine",
  "Cardiology",
  "Emergency Medicine",
  "Pediatrics",
  "Family Medicine",
  "Psychiatry",
  "Radiology",
  "Surgery",
];

const DEFAULTS: JobPostFormValues = {
  title: "",
  specialty: "",
  location: "",
  scheduleType: null,
  compensation: null,
  startDate: null,
  description: null,
  status: "draft",
};

export function JobPostForm({
  defaultValues,
  onSubmit,
  submitLabel,
  onCancel,
  serverError,
}: {
  defaultValues?: Partial<JobPostFormValues>;
  onSubmit: (values: JobPostFormValues) => Promise<void>;
  submitLabel: string;
  onCancel?: () => void;
  serverError?: { message: string; missing?: string[] } | null;
}) {
  const [submitting, setSubmitting] = useState(false);
  const form = useForm({
    defaultValues: { ...DEFAULTS, ...defaultValues } as JobPostFormValues,
    validators: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      onSubmit: jobPostCreateInput as any,
    },
    onSubmit: async ({ value }) => {
      setSubmitting(true);
      try {
        await onSubmit(value);
      } finally {
        setSubmitting(false);
      }
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-5"
    >
      {serverError ? (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          {serverError.message}
          {serverError.missing && serverError.missing.length > 0 ? (
            <> Missing: <strong>{serverError.missing.join(", ")}</strong>.</>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <form.Field name="title">
          {(field) => (
            <Field
              label="Job title"
              required
              error={getErrorMessage(field.state.meta.errors[0])}
              className="md:col-span-2"
            >
              <Input
                value={field.state.value ?? ""}
                onChange={(e) => field.handleChange(e.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0}
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="specialty">
          {(field) => (
            <Field
              label="Specialty / department"
              required
              error={getErrorMessage(field.state.meta.errors[0])}
            >
              <NativeSelect
                className="w-full"
                value={field.state.value ?? ""}
                onChange={(e) => field.handleChange(e.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0}
              >
                <NativeSelectOption value="">Select a specialty</NativeSelectOption>
                {SPECIALTY_OPTIONS.map((s) => (
                  <NativeSelectOption key={s} value={s}>{s}</NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          )}
        </form.Field>

        <form.Field name="location">
          {(field) => (
            <Field
              label="Location"
              required
              error={getErrorMessage(field.state.meta.errors[0])}
            >
              <Input
                value={field.state.value ?? ""}
                onChange={(e) => field.handleChange(e.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0}
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="scheduleType">
          {(field) => (
            <Field label="Schedule type">
              <NativeSelect
                className="w-full"
                value={field.state.value ?? ""}
                onChange={(e) =>
                  field.handleChange(
                    (e.target.value || null) as JobPostFormValues["scheduleType"],
                  )
                }
                onBlur={field.handleBlur}
              >
                <NativeSelectOption value="">Select a schedule</NativeSelectOption>
                {scheduleTypeValues.map((v) => (
                  <NativeSelectOption key={v} value={v}>{SCHEDULE_LABELS[v]}</NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          )}
        </form.Field>

        <form.Field name="compensation">
          {(field) => (
            <Field label="Compensation" hint="e.g. $180k–$220k / yr">
              <Input
                value={field.state.value ?? ""}
                onChange={(e) => field.handleChange(e.target.value || null)}
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="startDate">
          {(field) => (
            <Field label="Start date">
              <Input
                type="date"
                value={field.state.value ?? ""}
                onChange={(e) => field.handleChange(e.target.value || null)}
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="description">
          {(field) => (
            <Field label="Description" className="md:col-span-2">
              <Textarea
                rows={5}
                value={field.state.value ?? ""}
                onChange={(e) => field.handleChange(e.target.value || null)}
              />
            </Field>
          )}
        </form.Field>

        <form.Subscribe
          selector={(s) => ({
            title: s.values.title,
            specialty: s.values.specialty,
            location: s.values.location,
            status: s.values.status,
          })}
        >
          {(snap) => {
            const snapCanOpen = canOpen(snap);
            const missing = missingRequired(snap);
            return (
              <Field label="Status" className="md:col-span-2">
                <form.Field name="status">
                  {(field) => (
                    <StatusControl
                      value={field.state.value}
                      onChange={(next) => field.handleChange(next)}
                      canOpen={snapCanOpen}
                      missing={missing}
                    />
                  )}
                </form.Field>
              </Field>
            );
          }}
        </form.Subscribe>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  required,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between">
        <Label className="text-xs font-medium text-muted-foreground">
          {label}
          {required ? <span className="ml-0.5 text-primary">*</span> : null}
        </Label>
        {hint ? (
          <span className="text-[11px] text-muted-foreground">{hint}</span>
        ) : null}
      </div>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
