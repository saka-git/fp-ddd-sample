import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";

import {
  workflow as revokeWorkflow,
  type Unvalidated as RevokeUnvalidated,
} from "../../domain/invitation/workflows/revoke/index.js";
import type {
  GetInvitationById,
  SaveRevokedInvitation,
} from "../../domain/invitation/ports.js";

export type RevokeInvitationDeps = {
  getInvitationById: GetInvitationById;
  saveRevokedInvitation: SaveRevokedInvitation;
};

const invitationIdParamSchema = z.object({
  invitationId: z.string(),
});

export const createRevokeInvitationRoute = (deps: RevokeInvitationDeps) =>
  new Hono().post(
    "/:invitationId/revoke",
    zValidator("param", invitationIdParamSchema),
    async (c) => {
      const { invitationId } = c.req.valid("param");
      const now = new Date();
      const workflowDeps = {
        getInvitationById: deps.getInvitationById,
        now,
      };

      const command: RevokeUnvalidated = {
        kind: "Unvalidated",
        input: {
          invitationId,
        },
      };

      const result = await revokeWorkflow(workflowDeps)(command).andThen(
        deps.saveRevokedInvitation
      );

      return result.match(
        () => c.body(null, 204),
        (error) => {
          switch (error.kind) {
            case "DomainValueError":
              return c.json({ message: error.message }, 400);
            case "InvitationNotFoundError":
              return c.json({ message: error.message }, 404);
            case "NotActiveInvitationError":
              return c.json({ message: error.message }, 409);
            case "RepositoryError":
            case "DataInconsistencyError":
              return c.json({ message: "Internal Server Error" }, 500);
          }
        }
      );
    }
  );
