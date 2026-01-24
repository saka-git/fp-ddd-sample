import { describe, test, expect } from "vitest";
import { InvitationId } from "./valueObjects.js";

describe("招待ドメイン ValueObjects", () => {
  describe("InvitationId", () => {
    test("有効なUUID形式の場合は成功する", () => {
      const validUuid = "11111111-1111-4111-8111-111111111111";
      const result = InvitationId(validUuid);

      expect(result.isOk()).toBe(true);
      if (result.isOk()) {
        expect(result.value).toBe(validUuid);
      }
    });

    test.each([
      ["空文字", ""],
      ["UUIDではない文字列", "invalid-uuid-string"],
      ["桁数が足りない", "11111111-1111-1111-1111-111"],
      ["ハイフンがない", "11111111111111111111111111111111"],
    ])("不正な形式の場合はエラーになる: %s", (_, input) => {
      const result = InvitationId(input);

      expect(result.isErr()).toBe(true);
      if (result.isErr()) {
        expect(result.error.kind).toBe("DomainValueError");
        expect(result.error.message).toContain("InvitationId");
        expect(result.error.message).toContain("UUID形式である必要があります");
      }
    });
  });
});
