import { Button } from "@dokera/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@dokera/ui/components/dialog";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { orpc } from "@/utils/orpc";

import { usePersona, type Persona } from "./persona-context";

export function PersonaPickerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const { setPersona } = usePersona();
  const { data: physicians = [], isLoading } = useQuery({
    ...orpc.physicians.list.queryOptions(),
    enabled: open,
  });
  const [selected, setSelected] = useState<string | null>(null);

  function confirm() {
    if (!selected) return;
    const p = physicians.find((x) => x.id === selected);
    if (!p) return;
    const next: Persona = {
      kind: "physician",
      physicianId: p.id,
      physicianName: p.name,
    };
    setPersona(next);
    setSelected(null);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>View as physician</DialogTitle>
          <DialogDescription>
            Pick a seeded physician to preview the app from their side.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[320px] overflow-auto rounded-md border border-border">
          {isLoading ? (
            <div className="p-4 text-sm text-muted-foreground">Loading…</div>
          ) : physicians.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground">
              No physicians seeded. Run `pnpm --filter @dokera/db db:seed`.
            </div>
          ) : (
            <ul>
              {physicians.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(p.id)}
                    className={
                      "block w-full border-b border-border px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted " +
                      (selected === p.id ? "bg-muted" : "")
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

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!selected} onClick={confirm}>
            View as physician
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
