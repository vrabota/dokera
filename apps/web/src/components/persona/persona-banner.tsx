import { useState } from "react";

import { usePersona } from "./persona-context";
import { PersonaPickerDialog } from "./persona-picker-dialog";

export function PersonaBanner() {
  const { persona, setPersona } = usePersona();
  const [pickerOpen, setPickerOpen] = useState(false);

  if (persona.kind !== "physician") return null;

  return (
    <>
      <div className="flex items-center justify-between bg-primary/10 px-7 py-2 text-xs text-foreground">
        <span>
          Viewing as <strong>Dr. {persona.physicianName}</strong> — Physician preview mode
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="underline underline-offset-2 hover:no-underline"
            onClick={() => setPickerOpen(true)}
          >
            Switch physician
          </button>
          <button
            type="button"
            className="underline underline-offset-2 hover:no-underline"
            onClick={() => setPersona({ kind: "admin" })}
          >
            Return to Admin
          </button>
        </div>
      </div>

      <PersonaPickerDialog open={pickerOpen} onOpenChange={setPickerOpen} />
    </>
  );
}
