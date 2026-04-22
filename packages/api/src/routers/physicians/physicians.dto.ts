import { z } from "zod";

export const physicianIdInput = z.object({ id: z.string().uuid() });
