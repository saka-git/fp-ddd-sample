import { InvitationExpiresAt } from "../valueObjects.js";

const INVITATION_EXPIRATION_DAYS = 7 as const;

// 戻り値を Date ではなく InvitationExpiresAt (VO) にする
// システム計算値なので、エラーになることはあり得ない（バグ扱い）
export const calcExpirationDate = (now: Date): InvitationExpiresAt => {
  const date = new Date(
    now.getTime() + INVITATION_EXPIRATION_DAYS * 24 * 60 * 60 * 1000
  );
  return InvitationExpiresAt(date)._unsafeUnwrap();
};
