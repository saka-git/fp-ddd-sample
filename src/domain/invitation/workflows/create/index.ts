import { Result, ResultAsync, safeTry, ok, okAsync, errAsync } from "neverthrow";
import {
  InvitationId,
  InviteeEmail,
  InvitationTokenPlain,
} from "../../valueObjects.js";
import { CompanyId } from "../../../company/valueObjects.js";
import type {
  FindLatestInvitation,
  FindLatestInvitationError,
  CheckAlreadyMember,
  GetCompanyName,
  GetCompanyNameError,
  HashToken,
} from "../../ports.js";
import type {
  ActiveInvitation,
  SendInvitationEmailCommand,
} from "../../models.js";
import type { DomainValueError } from "../../../shared/errors.js";
import { calcExpirationDate } from "../../rules/expiration.js";

// =============================================================================
// [1] Public Interface (契約)
// =============================================================================

// 入力（Input）
export type Unvalidated = Readonly<{
  kind: "Unvalidated";
  input: Readonly<{
    invitationId: string;
    companyId: string;
    email: string;
    token: string;
  }>;
}>;

// 依存関係（Dependencies）
export type WorkflowDeps = Readonly<{
  findLatestInvitation: FindLatestInvitation;
  checkAlreadyMember: CheckAlreadyMember;
  getCompanyName: GetCompanyName;
  hashToken: HashToken;
  now: Date;
}>;

// 最終的な出力（Output）
export type EmailCommandAttached = Readonly<{
  kind: "EmailCommandAttached";
  invitation: ActiveInvitation;
  sendEmailCommand: SendInvitationEmailCommand;
}>;

export type InvitationSaved = Readonly<{
  kind: "InvitationSaved";
  invitation: ActiveInvitation;
}>;

// 発生しうるエラー全体（Error Union）
export type WorkflowError =
  | ValidationError
  | CheckDuplicateError
  | CreateSendEmailCommandError;

export type Workflow = (
  deps: WorkflowDeps
) => (command: Unvalidated) => ResultAsync<EmailCommandAttached, WorkflowError>;

// =============================================================================
// [2] Internal Types (内部詳細)
// =============================================================================

// 詳細エラー定義
type AlreadyInvitedError = Readonly<{
  kind: "AlreadyInvitedError";
  message: string;
}>;

type AlreadyMemberError = Readonly<{
  kind: "AlreadyMemberError";
  message: string;
}>;

type ValidationError = Readonly<{
  kind: "ValidationError";
  message: string;
}>;

const toValidationError = (error: DomainValueError): ValidationError => ({
  kind: "ValidationError",
  message: error.message,
});

type CheckDuplicateError =
  | AlreadyInvitedError
  | AlreadyMemberError
  | FindLatestInvitationError;

type CreateSendEmailCommandError = GetCompanyNameError;

// 中間状態（State Definitions）
type Validated = Readonly<{
  kind: "Validated";
  input: Readonly<{
    invitationId: InvitationId;
    companyId: CompanyId;
    inviteeEmail: InviteeEmail;
    tokenPlain: InvitationTokenPlain;
  }>;
}>;

type DuplicateChecked = Readonly<{
  kind: "DuplicateChecked";
  input: Readonly<{
    invitationId: InvitationId;
    companyId: CompanyId;
    inviteeEmail: InviteeEmail;
    tokenPlain: InvitationTokenPlain;
  }>;
}>;

type InvitationCreated = Readonly<{
  kind: "InvitationCreated";
  invitation: ActiveInvitation;
  tokenPlain: InvitationTokenPlain;
}>;

// =============================================================================
// [3] Implementations (実装)
// =============================================================================

const validateCommand = ({
  input: { invitationId, companyId, email, token },
}: Unvalidated): Result<Validated, ValidationError> =>
  safeTry(function* () {
    const vInvitationId = yield* InvitationId(invitationId);
    const vCompanyId = yield* CompanyId(companyId);
    const vInviteeEmail = yield* InviteeEmail(email);
    const vTokenPlain = yield* InvitationTokenPlain(token);

    return ok({
      kind: "Validated" as const,
      input: {
        invitationId: vInvitationId,
        companyId: vCompanyId,
        inviteeEmail: vInviteeEmail,
        tokenPlain: vTokenPlain,
      },
    });
  }).mapErr(toValidationError);

const checkDuplicate =
  (
    findLatestInvitation: FindLatestInvitation,
    checkAlreadyMember: CheckAlreadyMember,
    now: Date
  ) =>
  (command: Validated): ResultAsync<DuplicateChecked, CheckDuplicateError> => {
    const { companyId, inviteeEmail } = command.input;

    return ResultAsync.combine([
      findLatestInvitation(companyId, inviteeEmail, now),
      checkAlreadyMember(companyId, inviteeEmail),
    ]).andThen(([latestInvitation, isMember]) => {
      if (latestInvitation && latestInvitation.kind === "ActiveInvitation") {
        return errAsync({
          kind: "AlreadyInvitedError" as const,
          message: "Already invited",
        });
      }
      if (isMember) {
        return errAsync({
          kind: "AlreadyMemberError" as const,
          message: "Already member",
        });
      }
      return okAsync({
        kind: "DuplicateChecked" as const,
        input: command.input,
      });
    });
  };

// システム生成値のみを使用するためエラーは発生しない
const createInvitation =
  (hashToken: HashToken, now: Date) =>
  (command: DuplicateChecked): InvitationCreated => {
    const expiresAt = calcExpirationDate(now);
    const tokenHash = hashToken(command.input.tokenPlain);

    return {
      kind: "InvitationCreated" as const,
      invitation: {
        kind: "ActiveInvitation" as const,
        invitationId: command.input.invitationId,
        companyId: command.input.companyId,
        inviteeEmail: command.input.inviteeEmail,
        expiresAt,
        tokenHash,
      },
      tokenPlain: command.input.tokenPlain,
    };
  };

const createSendEmailCommand =
  (getCompanyName: GetCompanyName) =>
  (
    command: InvitationCreated
  ): ResultAsync<EmailCommandAttached, CreateSendEmailCommandError> =>
    getCompanyName(command.invitation.companyId).map((companyName) => ({
      kind: "EmailCommandAttached" as const,
      invitation: command.invitation,
      sendEmailCommand: {
        invitationId: command.invitation.invitationId,
        to: command.invitation.inviteeEmail,
        companyName,
        tokenPlain: command.tokenPlain,
        expiresAt: command.invitation.expiresAt,
      },
    }));

// =============================================================================
// [4] Workflow Composition (合成)
// =============================================================================

export const workflow: Workflow = (deps) => (command) => {
  return okAsync(command)
    .andThen(validateCommand)
    .andThen(
      checkDuplicate(
        deps.findLatestInvitation,
        deps.checkAlreadyMember,
        deps.now
      )
    )
    .map(createInvitation(deps.hashToken, deps.now))
    .andThen(createSendEmailCommand(deps.getCompanyName));
};
