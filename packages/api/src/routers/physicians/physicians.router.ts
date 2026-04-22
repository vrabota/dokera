import type { InferRouterOutputs } from "@orpc/server";
import { ORPCError } from "@orpc/server";

import { protectedProcedure } from "../../index";
import { physicianIdInput } from "./physicians.dto";
import { findAllPhysicians, findPhysicianById } from "./physicians.repository";

export const physiciansRouter = {
  list: protectedProcedure.handler(async () => {
    return findAllPhysicians();
  }),

  getById: protectedProcedure.input(physicianIdInput).handler(async ({ input }) => {
    const row = await findPhysicianById(input.id);
    if (!row) throw new ORPCError("NOT_FOUND", { message: "Physician not found" });
    return row;
  }),
};

type Outputs = InferRouterOutputs<typeof physiciansRouter>;
export type PhysicianListOutput = Outputs["list"];
export type PhysicianDetailOutput = Outputs["getById"];
