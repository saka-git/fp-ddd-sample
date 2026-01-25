/**
 * 招待（Invitation）ドメインモデル
 *
 * ## Readonly の適用方針
 * すべての型に Readonly を付与することは現実的に難しいため、
 * 以下の方針で不変性を担保しています：
 * - models.ts: ドメインモデル（エンティティ、集約）の型定義
 * - workflows/: ワークフロー内の状態遷移を表す型定義
 *
 * これらはドメインロジックの中核であり、意図しない変更を防ぐために
 * Readonly を明示的に付与しています。
 */
import { Result, safeTry, ok, err } from "neverthrow";
import type {
  DataInconsistencyError,
  DomainValueError,
} from "../shared/errors.js";
import {
  InvitationId,
  InviteeEmail,
  InvitationExpiresAt,
  InvitationTokenPlain,
  InvitationTokenHash,
  InvitationAcceptedAt,
  InvitationRevokedAt,
} from "./valueObjects.js";
import { CompanyId, CompanyName } from "../company/valueObjects.js";

// =============================================================================
// [1] Public Interface (型定義)
// =============================================================================

// 共通プロパティ（Base）
type InvitationBase = Readonly<{
  invitationId: InvitationId;
  companyId: CompanyId;
  inviteeEmail: InviteeEmail;
  tokenHash: InvitationTokenHash;
}>;

// 各ステート定義
export type ActiveInvitation = Readonly<
  InvitationBase & {
    kind: "ActiveInvitation";
    expiresAt: InvitationExpiresAt;
  }
>;

export type ExpiredInvitation = Readonly<
  InvitationBase & {
    kind: "ExpiredInvitation";
    expiresAt: InvitationExpiresAt;
  }
>;

export type AcceptedInvitation = Readonly<
  InvitationBase & {
    kind: "AcceptedInvitation";
    acceptedAt: InvitationAcceptedAt;
  }
>;

export type RevokedInvitation = Readonly<
  InvitationBase & {
    kind: "RevokedInvitation";
    revokedAt: InvitationRevokedAt;
  }
>;

// Union型
export type Invitation =
  | ActiveInvitation
  | ExpiredInvitation
  | AcceptedInvitation
  | RevokedInvitation;

// DBレコード型
export type InvitationRecord = Readonly<{
  id: string;
  companyId: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
}>;

// コマンド型
export type SendInvitationEmailCommand = Readonly<{
  invitationId: InvitationId;
  to: InviteeEmail;
  companyName: CompanyName;
  tokenPlain: InvitationTokenPlain;
  expiresAt: InvitationExpiresAt;
}>;

// エラー型定義
export type InvitationValidationError =
  | DomainValueError
  | DataInconsistencyError;

// =============================================================================
// [2] Factory (DB復元ロジック)
// =============================================================================

export const reconstructInvitation = (
  record: InvitationRecord,
  now: Date
): Result<Invitation, InvitationValidationError> => {
  return safeTry(function* () {
    // 1. 共通項目のバリデーション
    const base: InvitationBase = {
      invitationId: yield* InvitationId(record.id),
      companyId: yield* CompanyId(record.companyId),
      inviteeEmail: yield* InviteeEmail(record.email),
      tokenHash: yield* InvitationTokenHash(record.tokenHash),
    };

    // 2. 不整合チェック
    if (record.revokedAt && record.acceptedAt) {
      return err({
        kind: "DataInconsistencyError" as const,
        message: `Invitation has both revokedAt and acceptedAt: ${record.id}`,
      });
    }

    // 3. 状態判定とオブジェクト生成
    if (record.revokedAt) {
      const revokedAt = yield* InvitationRevokedAt(record.revokedAt);
      return ok({
        kind: "RevokedInvitation" as const,
        ...base,
        revokedAt,
      });
    }

    if (record.acceptedAt) {
      const acceptedAt = yield* InvitationAcceptedAt(record.acceptedAt);
      return ok({
        kind: "AcceptedInvitation" as const,
        ...base,
        acceptedAt,
      });
    }

    const expiresAt = yield* InvitationExpiresAt(record.expiresAt);

    if (record.expiresAt <= now) {
      return ok({
        kind: "ExpiredInvitation" as const,
        ...base,
        expiresAt,
      });
    }

    return ok({
      kind: "ActiveInvitation" as const,
      ...base,
      expiresAt,
    });
  });
};
