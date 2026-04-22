import { Button } from "@dokera/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@dokera/ui/components/popover";
import { UserRound, Stethoscope } from "lucide-react";
import { useState } from "react";

import { usePersona } from "./persona-context";
import { PersonaPickerDialog } from "./persona-picker-dialog";

export function PersonaSwitcher() {
  const { persona, setPersona, ready } = usePersona();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);

  if (!ready) return null;

  const label =
    persona.kind === "admin"
      ? "Admin"
      : `Dr. ${persona.physicianName.split(" ")[0]}`;
  const Icon = persona.kind === "admin" ? UserRound : Stethoscope;

  return (
    <>
      <div className="fixed bottom-5 right-5 z-50">
        <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
          <PopoverTrigger
            render={
              <Button variant="outline" className="shadow-md">
                <Icon className="size-4" />
                <span className="text-xs font-medium">{label}</span>
              </Button>
            }
          />
          <PopoverContent align="end" className="w-56 p-1">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"
              onClick={() => {
                setPersona({ kind: "admin" });
                setPopoverOpen(false);
              }}
            >
              <UserRound className="size-4" /> View as Admin
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"
              onClick={() => {
                setPopoverOpen(false);
                setPickerOpen(true);
              }}
            >
              <Stethoscope className="size-4" /> View as Physician…
            </button>
          </PopoverContent>
        </Popover>
      </div>

      <PersonaPickerDialog open={pickerOpen} onOpenChange={setPickerOpen} />
    </>
  );
}
