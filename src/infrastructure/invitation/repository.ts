import { ResultAsync, err, okAsync } from "neverthrow";
import { and, eq, desc } from "drizzle-orm";
import type { DbClient } from "../../db/client.js";
import * as schema from "../../db/schema.js";
import { reconstructInvitation } from "../../domain/invitation/models.js";
import type { RepositoryError } from "../../domain/shared/errors.js";
import type {
  FindLatestInvitation,
  GetInvitationById,
  SaveRevokedInvitation,
  SaveInvitation,
} from "../../domain/invitation/ports.js";
import { mapDomainValueToDataInconsistency } from "../shared/errorMapping.js";

export const findLatestInvitation =
  (db: DbClient): FindLatestInvitation =>
  (companyId, inviteeEmail, now) => {
    return ResultAsync.fromPromise(
      db
        .select()
        .from(schema.invitations)
        .where(
          and(
            eq(schema.invitations.companyId, companyId),
            eq(schema.invitations.email, inviteeEmail)
          )
        )
        .orderBy(desc(schema.invitations.createdAt))
        .limit(1),
      (error) => ({
        kind: "RepositoryError" as const,
        message: error instanceof Error ? error.message : "Unknown error",
      })
    ).andThen((rows) => {
      const row = rows[0];
      if (!row) return okAsync(null);

      return reconstructInvitation(row, now).mapErr((e) =>
        e.kind === "DomainValueError" ? mapDomainValueToDataInconsistency(e) : e
      );
    });
  };

export const saveInvitation =
  (db: DbClient): SaveInvitation =>
  (command) => {
    const { invitation, sendEmailCommand } = command;
    return ResultAsync.fromPromise(
      db.transaction(async (tx) => {
        await tx
          .insert(schema.invitations)
          .values({
            id: invitation.invitationId,
            companyId: invitation.companyId,
            email: invitation.inviteeEmail,
            tokenHash: invitation.tokenHash,
            expiresAt: invitation.expiresAt,
          })
          .returning();
        await tx.insert(schema.invitationEmailOutbox).values({
          id: crypto.randomUUID(),
          invitationId: sendEmailCommand.invitationId,
          toEmail: sendEmailCommand.to,
          companyName: sendEmailCommand.companyName,
          tokenPlain: sendEmailCommand.tokenPlain,
          expiresAt: sendEmailCommand.expiresAt,
        });
      }),
      (error) => ({
        kind: "RepositoryError" as const,
        message: error instanceof Error ? error.message : "Unknown error",
      })
    ).map(() => ({
      kind: "InvitationSaved" as const,
      invitation,
    }));
  };

export const getInvitationById =
  (db: DbClient): GetInvitationById =>
  (invitationId, now) => {
    return ResultAsync.fromPromise(
      db
        .select()
        .from(schema.invitations)
        .where(eq(schema.invitations.id, invitationId))
        .limit(1),
      (error): RepositoryError => ({
        kind: "RepositoryError" as const,
        message: error instanceof Error ? error.message : "Unknown error",
      })
    ).andThen((rows) => {
      const row = rows[0];
      if (!row) {
        return err({
          kind: "InvitationNotFoundError" as const,
          message: `Invitation not found: ${invitationId}`,
        });
      }

      return reconstructInvitation(
        {
          id: row.id,
          companyId: row.companyId,
          email: row.email,
          tokenHash: row.tokenHash,
          expiresAt: row.expiresAt,
          acceptedAt: row.acceptedAt,
          revokedAt: row.revokedAt,
        },
        now
      ).mapErr((e) =>
        e.kind === "DomainValueError" ? mapDomainValueToDataInconsistency(e) : e
      );
    });
  };

export const updateInvitationAsRevoked =
  (db: DbClient): SaveRevokedInvitation =>
  (command) => {
    const { invitation } = command;
    return ResultAsync.fromPromise(
      db
        .update(schema.invitations)
        .set({ revokedAt: invitation.revokedAt })
        .where(eq(schema.invitations.id, invitation.invitationId)),
      (error) => ({
        kind: "RepositoryError" as const,
        message: error instanceof Error ? error.message : "Unknown error",
      })
    ).map(() => ({
      kind: "InvitationRevoked" as const,
      invitation,
    }));
  };
