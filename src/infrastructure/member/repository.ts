import { ResultAsync } from "neverthrow";
import { and, eq } from "drizzle-orm";
import type { DbClient } from "../../db/client.js";
import * as schema from "../../db/schema.js";
import type { CheckAlreadyMember } from "../../domain/invitation/ports.js";

export const checkAlreadyMember =
  (db: DbClient): CheckAlreadyMember =>
  (companyId, inviteeEmail) => {
    return ResultAsync.fromPromise(
      db
        .select()
        .from(schema.members)
        .innerJoin(schema.users, eq(schema.members.userId, schema.users.id))
        .where(
          and(
            eq(schema.members.companyId, companyId),
            eq(schema.users.email, inviteeEmail)
          )
        )
        .then((rows) => rows.length > 0),
      (error) => ({
        kind: "RepositoryError" as const,
        message: error instanceof Error ? error.message : "Unknown error",
      })
    );
  };
