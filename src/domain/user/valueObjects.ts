import { err, ok, Result } from "neverthrow";

declare const __brand: unique symbol;
type Brand<T, B> = T & { readonly [__brand]: B };

export type UserId = Brand<string, "UserId">;
export type UserIdError = {
  kind: "InvalidUserId";
  message: string;
};

const brandUserId = (input: string): UserId => input as UserId;

export const UserId = (input: string): Result<UserId, UserIdError> =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    input
  )
    ? ok(brandUserId(input))
    : err({
        kind: "InvalidUserId",
        message: "ユーザーIDはUUID形式である必要があります",
      });
