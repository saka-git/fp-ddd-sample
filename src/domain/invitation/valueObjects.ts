import { err, ok, Result } from "neverthrow";
import type { DomainValueError } from "../shared/errors.js";

declare const __brand: unique symbol;
type Brand<T, B> = T & { readonly [__brand]: B };

// =============================================================================
// [1] ID系
// =============================================================================

export type InvitationId = Brand<string, "InvitationId">;
export const InvitationId = (
  input: string
): Result<InvitationId, DomainValueError> =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    input
  )
    ? ok(input as InvitationId)
    : err({
        kind: "DomainValueError",
        field: "InvitationId",
        value: input,
        reason: "UUID形式である必要があります",
      });

// =============================================================================
// [2] 主要データ系
// =============================================================================

export type InviteeEmail = Brand<string, "InviteeEmail">;
export const InviteeEmail = (
  input: string
): Result<InviteeEmail, DomainValueError> =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)
    ? ok(input as InviteeEmail)
    : err({
        kind: "DomainValueError",
        field: "InviteeEmail",
        value: input,
        reason: "有効なメールアドレス形式である必要があります",
      });

export type InvitationTokenPlain = Brand<string, "InvitationTokenPlain">;
export const InvitationTokenPlain = (
  input: string
): Result<InvitationTokenPlain, DomainValueError> =>
  input.length > 10
    ? ok(input as InvitationTokenPlain)
    : err({
        kind: "DomainValueError",
        field: "InvitationTokenPlain",
        value: `(length: ${input.length})`,
        reason: "10文字より長い必要があります",
      });

export type InvitationTokenHash = Brand<string, "InvitationTokenHash">;
export const InvitationTokenHash = (
  input: string
): Result<InvitationTokenHash, DomainValueError> =>
  /^[a-f0-9]{64}$/i.test(input)
    ? ok(input as InvitationTokenHash)
    : err({
        kind: "DomainValueError",
        field: "InvitationTokenHash",
        value: `(length: ${input.length})`,
        reason: "64文字の16進数である必要があります",
      });

// =============================================================================
// [3] 時間系
// =============================================================================

export type InvitationExpiresAt = Brand<Date, "InvitationExpiresAt">;
export const InvitationExpiresAt = (
  input: Date
): Result<InvitationExpiresAt, DomainValueError> =>
  !isNaN(input.getTime())
    ? ok(input as InvitationExpiresAt)
    : err({
        kind: "DomainValueError",
        field: "InvitationExpiresAt",
        value: String(input),
        reason: "有効な日付である必要があります",
      });

export type InvitationAcceptedAt = Brand<Date, "InvitationAcceptedAt">;
export const InvitationAcceptedAt = (
  input: Date
): Result<InvitationAcceptedAt, DomainValueError> =>
  !isNaN(input.getTime())
    ? ok(input as InvitationAcceptedAt)
    : err({
        kind: "DomainValueError",
        field: "InvitationAcceptedAt",
        value: String(input),
        reason: "有効な日付である必要があります",
      });

export type InvitationRevokedAt = Brand<Date, "InvitationRevokedAt">;
export const InvitationRevokedAt = (
  input: Date
): Result<InvitationRevokedAt, DomainValueError> =>
  !isNaN(input.getTime())
    ? ok(input as InvitationRevokedAt)
    : err({
        kind: "DomainValueError",
        field: "InvitationRevokedAt",
        value: String(input),
        reason: "有効な日付である必要があります",
      });
