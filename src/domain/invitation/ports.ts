import type { ResultAsync } from "neverthrow";
import type {
  InvitationId,
  InviteeEmail,
  InvitationTokenPlain,
  InvitationTokenHash,
} from "./valueObjects.js";
import type { CompanyId, CompanyName } from "../company/valueObjects.js";
import type {
  RepositoryError,
  DataInconsistencyError,
} from "../shared/errors.js";
import type { Invitation } from "./models.js";
import type {
  EmailCommandAttached,
  InvitationSaved,
} from "./workflows/create/index.js";
import type { InvitationRevoked, Revoked } from "./workflows/revoke/index.js";

export type FindLatestInvitationError =
  | RepositoryError
  | DataInconsistencyError;

export type FindLatestInvitation = (
  companyId: CompanyId,
  inviteeEmail: InviteeEmail,
  now: Date
) => ResultAsync<Invitation | null, FindLatestInvitationError>;

export type CheckAlreadyMember = (
  companyId: CompanyId,
  inviteeEmail: InviteeEmail
) => ResultAsync<boolean, RepositoryError>;

export type CompanyNotFoundError = Readonly<{
  kind: "CompanyNotFoundError";
  message: string;
}>;

export type GetCompanyNameError =
  | RepositoryError
  | DataInconsistencyError
  | CompanyNotFoundError;

export type GetCompanyName = (
  companyId: CompanyId
) => ResultAsync<CompanyName, GetCompanyNameError>;

export type InvitationNotFoundError = Readonly<{
  kind: "InvitationNotFoundError";
  message: string;
}>;

export type GetInvitationByIdError =
  | RepositoryError
  | InvitationNotFoundError
  | DataInconsistencyError;

export type GetInvitationById = (
  invitationId: InvitationId,
  now: Date
) => ResultAsync<Invitation, GetInvitationByIdError>;

export type SaveRevokedInvitation = (
  command: Revoked
) => ResultAsync<InvitationRevoked, RepositoryError>;

export type SaveInvitation = (
  command: EmailCommandAttached
) => ResultAsync<InvitationSaved, RepositoryError>;

// システム生成用（失敗しない前提）
export type HashToken = (tokenPlain: InvitationTokenPlain) => InvitationTokenHash;
