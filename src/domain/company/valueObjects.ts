import { err, ok, Result } from "neverthrow";
import type { DomainValueError } from "../shared/errors.js";

declare const __brand: unique symbol;
type Brand<T, B> = T & { readonly [__brand]: B };

export type CompanyId = Brand<string, "CompanyId">;
export const CompanyId = (input: string): Result<CompanyId, DomainValueError> =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    input
  )
    ? ok(input as CompanyId)
    : err({
        kind: "DomainValueError",
        field: "CompanyId",
        value: input,
        reason: "UUID形式である必要があります",
      });

export type CompanyName = Brand<string, "CompanyName">;
export const CompanyName = (
  input: string
): Result<CompanyName, DomainValueError> => {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return err({
      kind: "DomainValueError",
      field: "CompanyName",
      value: input,
      reason: "空にできません",
    });
  }
  if (trimmed.length > 100) {
    return err({
      kind: "DomainValueError",
      field: "CompanyName",
      value: `(length: ${trimmed.length})`,
      reason: "100文字以内である必要があります",
    });
  }
  return ok(trimmed as CompanyName);
};
