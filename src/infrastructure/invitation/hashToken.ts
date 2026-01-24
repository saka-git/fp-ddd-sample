import { createHash } from "node:crypto";
import { InvitationTokenHash } from "../../domain/invitation/valueObjects.js";
import type { HashToken } from "../../domain/invitation/ports.js";

export const hashToken: HashToken = (tokenPlain) => {
  const hash = createHash("sha256").update(tokenPlain).digest("hex");
  return InvitationTokenHash(hash)._unsafeUnwrap();
};
