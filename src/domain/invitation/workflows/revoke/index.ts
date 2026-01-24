import { Result, ResultAsync, ok, okAsync, err, safeTry } from "neverthrow";
import { InvitationId, InvitationRevokedAt } from "../../valueObjects.js";
import type { GetInvitationById, GetInvitationByIdError } from "../../ports.js";
import type { DomainValueError } from "../../../shared/errors.js";
import type {
  Invitation,
  ActiveInvitation,
  RevokedInvitation,
} from "../../models.js";

// =============================================================================
// [1] Public Interface (契約)
// =============================================================================

// 入力（Input）
export type Unvalidated = Readonly<{
  kind: "Unvalidated";
  input: Readonly<{
    invitationId: string;
  }>;
}>;

// 依存関係（Dependencies）
export type WorkflowDeps = Readonly<{
  getInvitationById: GetInvitationById;
  now: Date;
}>;

// 最終的な出力（Output）
export type Revoked = Readonly<{
  kind: "Revoked";
  invitation: RevokedInvitation;
}>;

export type InvitationRevoked = Readonly<{
  kind: "InvitationRevoked";
  invitation: RevokedInvitation;
}>;

// 発生しうるエラー全体（Error Union）
export type WorkflowError =
  | RevokeValidationError
  | GetInvitationByIdError
  | NotActiveInvitationError;

export type Workflow = (
  deps: WorkflowDeps
) => (command: Unvalidated) => ResultAsync<Revoked, WorkflowError>;

// =============================================================================
// [2] Internal Types (内部詳細)
// =============================================================================

// 詳細エラー定義
type NotActiveInvitationError = Readonly<{
  kind: "NotActiveInvitationError";
  message: string;
}>;

type RevokeValidationError = DomainValueError;

// 中間状態（State Definitions）
type Validated = Readonly<{
  kind: "Validated";
  input: Readonly<{
    invitationId: InvitationId;
  }>;
}>;

type InvitationFetched = Readonly<{
  kind: "InvitationFetched";
  invitation: Invitation;
}>;

type ActiveConfirmed = Readonly<{
  kind: "ActiveConfirmed";
  invitation: ActiveInvitation;
}>;

// =============================================================================
// [3] Implementations (実装)
// =============================================================================

const validateCommand = (
  command: Unvalidated
): Result<Validated, DomainValueError> =>
  safeTry(function* () {
    const vInvitationId = yield* InvitationId(command.input.invitationId);
    return ok({
      kind: "Validated" as const,
      input: {
        invitationId: vInvitationId,
      },
    });
  });

const fetchInvitation =
  (getInvitationById: GetInvitationById, now: Date) =>
  (
    command: Validated
  ): ResultAsync<InvitationFetched, GetInvitationByIdError> =>
    getInvitationById(command.input.invitationId, now).map((invitation) => ({
      kind: "InvitationFetched" as const,
      invitation,
    }));

const confirmActiveInvitation = (
  fetched: InvitationFetched
): Result<ActiveConfirmed, NotActiveInvitationError> => {
  const { invitation } = fetched;
  switch (invitation.kind) {
    case "ActiveInvitation":
      return ok({
        kind: "ActiveConfirmed" as const,
        invitation,
      });
    case "AcceptedInvitation":
    case "RevokedInvitation":
    case "ExpiredInvitation":
      return err({
        kind: "NotActiveInvitationError" as const,
        message: `Invitation ${invitation.invitationId} is not active (current state: ${invitation.kind})`,
      });
  }
};

// システム生成値（now）のみを使用するためエラーは発生しない
const revokeInvitation =
  (now: Date) =>
  (confirmed: ActiveConfirmed): Revoked => {
    const revokedAt = InvitationRevokedAt(now)._unsafeUnwrap();
    return {
      kind: "Revoked" as const,
      invitation: {
        kind: "RevokedInvitation" as const,
        invitationId: confirmed.invitation.invitationId,
        companyId: confirmed.invitation.companyId,
        inviteeEmail: confirmed.invitation.inviteeEmail,
        tokenHash: confirmed.invitation.tokenHash,
        revokedAt,
      },
    };
  };

// =============================================================================
// [4] Workflow Composition (合成)
// =============================================================================

export const workflow: Workflow = (deps) => (command) => {
  return okAsync(command)
    .andThen(validateCommand)
    .andThen(fetchInvitation(deps.getInvitationById, deps.now))
    .andThen(confirmActiveInvitation)
    .map(revokeInvitation(deps.now));
};
