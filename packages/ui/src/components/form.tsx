/* eslint-disable @typescript-eslint/no-explicit-any */
import { useStore } from "@tanstack/react-form";
import type { AnyFieldApi, AnyFormApi } from "@tanstack/react-form";
import { cn } from "@dokera/ui/lib/utils";
import * as React from "react";

// ---------------------------------------------------------------------------
// FieldContext – lets child components reach the nearest FieldApi
// ---------------------------------------------------------------------------

const FieldContext = React.createContext<AnyFieldApi | null>(null);

function useFieldContext(): AnyFieldApi {
  const ctx = React.useContext(FieldContext);
  if (!ctx) {
    throw new Error(
      "useFieldContext must be used inside a <FormField> component",
    );
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// FormField
// ---------------------------------------------------------------------------

type FormFieldProps = {
  field: AnyFieldApi;
  children: React.ReactNode;
};

function FormField({ field, children }: FormFieldProps) {
  return (
    <FieldContext.Provider value={field}>
      {children}
    </FieldContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// FormItem
// ---------------------------------------------------------------------------

function FormItem({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="form-item"
      className={cn("flex flex-col gap-1.5", className)}
      {...props}
    />
  );
}

// ---------------------------------------------------------------------------
// FormLabel
// ---------------------------------------------------------------------------

function FormLabel({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"label">) {
  const field = useFieldContext();
  const errors = useStore(field.store, (s: any) => s.meta.errors as unknown[]);
  const hasError = errors.length > 0;

  return (
    <label
      data-slot="form-label"
      htmlFor={String(field.name)}
      className={cn(
        "flex items-center gap-2 text-xs leading-none select-none",
        hasError && "text-destructive",
        className,
      )}
      {...props}
    />
  );
}

// ---------------------------------------------------------------------------
// FormControl
// ---------------------------------------------------------------------------

function FormControl({ children }: { children: React.ReactNode }) {
  const field = useFieldContext();
  const errors = useStore(field.store, (s: any) => s.meta.errors as unknown[]);
  const hasError = errors.length > 0;

  if (!React.isValidElement(children)) return <>{children}</>;

  return React.cloneElement(
    children as React.ReactElement<React.HTMLAttributes<HTMLElement>>,
    {
      id: String(field.name),
      "aria-invalid": hasError ? (true as any) : undefined,
      "aria-describedby": hasError
        ? `${String(field.name)}-error`
        : undefined,
    } as React.HTMLAttributes<HTMLElement>,
  );
}

// ---------------------------------------------------------------------------
// FormDescription
// ---------------------------------------------------------------------------

function FormDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"p">) {
  const field = useFieldContext();

  return (
    <p
      data-slot="form-description"
      id={`${String(field.name)}-description`}
      className={cn("text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

// ---------------------------------------------------------------------------
// FormMessage – renders the first validation error
// ---------------------------------------------------------------------------

function FormMessage({
  className,
  children,
  ...props
}: React.ComponentPropsWithoutRef<"p">) {
  const field = useFieldContext();
  const errors = useStore(field.store, (s: any) => s.meta.errors as unknown[]);
  const body = errors.length > 0 ? String(errors[0]) : children;

  if (!body) return null;

  return (
    <p
      data-slot="form-message"
      id={`${String(field.name)}-error`}
      className={cn("text-xs font-medium text-destructive", className)}
      {...props}
    >
      {body}
    </p>
  );
}

// ---------------------------------------------------------------------------
// AppForm – wraps <form> and wires handleSubmit
// ---------------------------------------------------------------------------

type AppFormProps = {
  form: AnyFormApi;
  children: React.ReactNode;
  className?: string;
} & Omit<React.ComponentPropsWithoutRef<"form">, "onSubmit">;

function AppForm({ form, children, className, ...props }: AppFormProps) {
  return (
    <form
      data-slot="form"
      className={cn("space-y-4", className)}
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void form.handleSubmit();
      }}
      {...props}
    >
      {children}
    </form>
  );
}

export {
  AppForm,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  useFieldContext,
};
