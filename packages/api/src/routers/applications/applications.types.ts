import type { z } from "zod";

import type {
  applicationCreateInput,
  applicationStatusUpdateInput,
} from "./applications.dto";

export type ApplicationCreateInput = z.infer<typeof applicationCreateInput>;
export type ApplicationStatusUpdateInput = z.infer<
  typeof applicationStatusUpdateInput
>;
