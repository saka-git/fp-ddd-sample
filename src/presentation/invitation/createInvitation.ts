import { randomBytes, randomUUID } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { okAsync } from "neverthrow";

import { workflow as createWorkflow } from "../../domain/invitation/workflows/create/index.js";
import {
  findLatestInvitation,
  saveInvitation,
} from "../../infrastructure/invitation/repository.js";
import { checkAlreadyMember } from "../../infrastructure/member/repository.js";
import { getCompanyName } from "../../infrastructure/company/repository.js";
import { hashToken } from "../../infrastructure/invitation/hashToken.js";
import type { DbClient } from "../../db/client.js";

type CreateInvitationResponse = {
  id: string;
};

const createInvitationSchema = z.object({
  companyId: z.string(),
  email: z.string(),
});

export const createCreateInvitationRoute = (db: DbClient) =>
  new Hono().post(
    "/",
    zValidator("json", createInvitationSchema),
    async (c) => {
      const input = c.req.valid("json");
      const now = new Date();
      const deps = {
        findLatestInvitation: findLatestInvitation(db),
        checkAlreadyMember: checkAlreadyMember(db),
        getCompanyName: getCompanyName(db),
        hashToken,
        now,
      };
      const save = saveInvitation(db);

      const result = await okAsync({
        kind: "Unvalidated" as const,
        input: {
          invitationId: randomUUID(),
          companyId: input.companyId,
          email: input.email,
          token: randomBytes(32).toString("base64url"),
        },
      })
        .andThen(createWorkflow(deps))
        .andThen(save);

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
