import { randomBytes, randomUUID } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { okAsync } from "neverthrow";

import { workflow as createWorkflow } from "../../domain/invitation/workflows/create/index.js";
import type {
  FindLatestInvitation,
  CheckAlreadyMember,
  GetCompanyName,
  HashToken,
  SaveInvitation,
} from "../../domain/invitation/ports.js";

type CreateInvitationResponse = {
  id: string;
};

export type CreateInvitationDeps = {
  findLatestInvitation: FindLatestInvitation;
  checkAlreadyMember: CheckAlreadyMember;
  getCompanyName: GetCompanyName;
  hashToken: HashToken;
  saveInvitation: SaveInvitation;
};

const createInvitationSchema = z.object({
  companyId: z.string(),
  email: z.string(),
});

export const createCreateInvitationRoute = (deps: CreateInvitationDeps) =>
  new Hono().post(
    "/",
    zValidator("json", createInvitationSchema),
    async (c) => {
      const input = c.req.valid("json");
      const now = new Date();
      const workflowDeps = {
        findLatestInvitation: deps.findLatestInvitation,
        checkAlreadyMember: deps.checkAlreadyMember,
        getCompanyName: deps.getCompanyName,
        hashToken: deps.hashToken,
        now,
      };

      const result = await okAsync({
        kind: "Unvalidated" as const,
        input: {
          invitationId: randomUUID(),
          companyId: input.companyId,
          email: input.email,
          token: randomBytes(32).toString("base64url"),
        },
      })
        .andThen(createWorkflow(workflowDeps))
        .andThen(deps.saveInvitation);

      return result.match(
        (saved) =>
          c.json<CreateInvitationResponse>(
            { id: saved.invitation.invitationId },
            201
          ),
        (error) => {
          switch (error.kind) {
            case "ValidationError":
              return c.json({ message: error.message }, 400);
            case "CompanyNotFoundError":
              return c.json({ message: error.message }, 404);
            case "AlreadyInvitedError":
            case "AlreadyMemberError":
              return c.json({ message: error.message }, 409);
            case "RepositoryError":
            case "DataInconsistencyError":
              return c.json({ message: "Internal Server Error" }, 500);
          }
        }
      );
    }
  );
