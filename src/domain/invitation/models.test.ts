import { describe, it, expect, assert } from "vitest";
import { randomUUID } from "node:crypto";
import { reconstructInvitation, type InvitationRecord } from "./models.js";

describe("reconstructInvitation", () => {
  // テストの基準日時
  const NOW = new Date("2023-01-01T10:00:00Z");

  // ヘルパー: バリデーションを通過する有効なレコードを生成する
  // デフォルトでは「有効（Active）」な状態のデータを返す
  const createValidRecord = (
    overrides: Partial<InvitationRecord> = {}
  ): InvitationRecord => ({
    id: randomUUID(),
    companyId: randomUUID(),
    email: "test@example.com",
    tokenHash: "a".repeat(64), // 64文字のhex
    expiresAt: new Date("2023-01-08T10:00:00Z"), // NOWより未来
    acceptedAt: null,
    revokedAt: null,
    ...overrides,
  });

  describe("状態遷移の優先順位と判定 (State Determination)", () => {
    describe("ActiveInvitation (有効中)", () => {
      it("有効期限が未来で、承認も無効化もされていない場合、ActiveInvitation として復元されること", () => {
        const record = createValidRecord({
          expiresAt: new Date("2023-01-02T10:00:00Z"),
        });

        // ResultがErrならここで例外が投げられテストが失敗する (Fail Fast)
        const invitation = reconstructInvitation(record, NOW)._unsafeUnwrap();

        // アサーションで型を絞り込む
        assert(invitation.kind === "ActiveInvitation");

        // 型が確定したので expiresAt に安全にアクセスできる
        expect(invitation.expiresAt).toEqual(record.expiresAt);
      });
    });

    describe("ExpiredInvitation (期限切れ)", () => {
      it("有効期限が現在時刻と同じか過去の場合、ExpiredInvitation として復元されること", () => {
        const record = createValidRecord({
          expiresAt: NOW, // 境界値（現在時刻ちょうどは期限切れ扱い）
        });

        const invitation = reconstructInvitation(record, NOW)._unsafeUnwrap();

        assert(invitation.kind === "ExpiredInvitation");
        expect(invitation.expiresAt).toEqual(record.expiresAt);
      });
    });

    describe("AcceptedInvitation (承認済み)", () => {
      it("acceptedAt が存在する場合、有効期限が切れていても AcceptedInvitation が優先されること", () => {
        // ドメインルール: 期限切れでも、過去に承認されていれば「承認済み」ステータス
        const record = createValidRecord({
          expiresAt: new Date("2000-01-01T00:00:00Z"), // 過去（期限切れ）
          acceptedAt: new Date("2023-01-01T09:00:00Z"), // 承認済み
        });

        const invitation = reconstructInvitation(record, NOW)._unsafeUnwrap();

        assert(invitation.kind === "AcceptedInvitation");
        expect(invitation.acceptedAt).toEqual(record.acceptedAt);
      });
    });

    describe("RevokedInvitation (無効化済み)", () => {
      it("revokedAt が存在する場合、有効期限が切れていても RevokedInvitation が優先されること", () => {
        // ドメインルール: 期限切れでも、無効化されていれば「無効化済み」ステータス
        const record = createValidRecord({
          expiresAt: new Date("2000-01-01T00:00:00Z"), // 過去
          revokedAt: new Date("2023-01-01T09:00:00Z"), // 無効化済み
        });

        const invitation = reconstructInvitation(record, NOW)._unsafeUnwrap();

        assert(invitation.kind === "RevokedInvitation");
        expect(invitation.revokedAt).toEqual(record.revokedAt);
      });
    });
  });

  describe("データの整合性チェック (Data Integrity)", () => {
    it("revokedAt と acceptedAt の両方が存在する場合、不整合エラー(DataInconsistencyError)となること", () => {
      const record = createValidRecord({
        acceptedAt: new Date("2023-01-01T09:00:00Z"),
        revokedAt: new Date("2023-01-01T09:30:00Z"),
      });

      // エラーを期待する場合: _unsafeUnwrapErr() を使う
      // ResultがOk（成功）ならここで例外が投げられテストが失敗する
      const error = reconstructInvitation(record, NOW)._unsafeUnwrapErr();

      expect(error.kind).toBe("DataInconsistencyError");
      expect(error.message).toContain("has both revokedAt and acceptedAt");
    });
  });

  describe("値オブジェクトのバリデーション (Value Object Validation)", () => {
    it("不正なメールアドレス形式の場合、DomainValueError が返されること", () => {
      const record = createValidRecord({
        email: "invalid-email-format",
      });

      const error = reconstructInvitation(record, NOW)._unsafeUnwrapErr();

      expect(error.kind).toBe("DomainValueError");
      expect(error.message).toContain("InviteeEmail");
    });

    it("不正なID形式(UUIDではない)の場合、DomainValueError が返されること", () => {
      const record = createValidRecord({
        id: "not-a-uuid",
      });

      const error = reconstructInvitation(record, NOW)._unsafeUnwrapErr();

      expect(error.kind).toBe("DomainValueError");
      expect(error.message).toContain("InvitationId");
    });
  });
});
