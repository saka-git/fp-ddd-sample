import { describe, it, expect, assert } from "vitest";
import { okAsync, errAsync } from "neverthrow";
import { randomUUID } from "node:crypto";
import { workflow, type WorkflowDeps, type Unvalidated } from "./index.js";
import {
  InvitationId,
  InviteeEmail,
  InvitationTokenHash,
  InvitationExpiresAt,
  InvitationAcceptedAt,
  InvitationRevokedAt,
} from "../../valueObjects.js";
import { CompanyId } from "../../../company/valueObjects.js";
import type {
  ActiveInvitation,
  AcceptedInvitation,
  RevokedInvitation,
  ExpiredInvitation,
} from "../../models.js";

describe("招待取り消しワークフロー (Revoke Invitation Workflow)", () => {
  const NOW = new Date("2023-01-01T10:00:00Z");

  // テスト用の有効なID
  const VALID_ID = randomUUID();
  const VALID_COMMAND: Unvalidated = {
    kind: "Unvalidated",
    input: { invitationId: VALID_ID },
  };

  // ----------------------------------------------------------------
  // テストデータ作成ヘルパー (各状態の招待オブジェクトを生成)
  // ----------------------------------------------------------------
  const baseProps = {
    invitationId: InvitationId(VALID_ID)._unsafeUnwrap(),
    companyId: CompanyId(randomUUID())._unsafeUnwrap(),
    inviteeEmail: InviteeEmail("test@example.com")._unsafeUnwrap(),
    tokenHash: InvitationTokenHash("a".repeat(64))._unsafeUnwrap(),
  };

  const activeInvitation: ActiveInvitation = {
    kind: "ActiveInvitation",
    ...baseProps,
    expiresAt: InvitationExpiresAt(new Date("2023-02-01"))._unsafeUnwrap(), // 未来
  };

  const acceptedInvitation: AcceptedInvitation = {
    kind: "AcceptedInvitation",
    ...baseProps,
    acceptedAt: InvitationAcceptedAt(new Date("2022-12-31"))._unsafeUnwrap(),
  };

  const revokedInvitation: RevokedInvitation = {
    kind: "RevokedInvitation",
    ...baseProps,
    revokedAt: InvitationRevokedAt(new Date("2022-12-31"))._unsafeUnwrap(),
  };

  const expiredInvitation: ExpiredInvitation = {
    kind: "ExpiredInvitation",
    ...baseProps,
    expiresAt: InvitationExpiresAt(new Date("2020-01-01"))._unsafeUnwrap(), // 過去
  };

  // ----------------------------------------------------------------
  // 依存関係（Deps）のファクトリ
  // ----------------------------------------------------------------
  const createDeps = (overrides: Partial<WorkflowDeps> = {}): WorkflowDeps => ({
    // デフォルトでは「取り消し可能な状態（Active）」を返す
    getInvitationById: () => okAsync(activeInvitation),
    now: NOW,
    ...overrides,
  });

  // ================================================================
  // テスト仕様記述
  // ================================================================

  describe("入力値の検証 (Input Validation)", () => {
    it("招待IDがUUID形式でない場合、バリデーションエラーとなる", async () => {
      const deps = createDeps();
      const command = {
        kind: "Unvalidated" as const,
        input: { invitationId: "invalid-uuid-string" },
      };

      const result = await workflow(deps)(command);
      const error = result._unsafeUnwrapErr();

      // DomainValueError が返る (Workflow内でのマッピングは特にないため)
      expect(error.kind).toBe("DomainValueError");
      expect(error.message).toContain("InvitationId");
    });
  });

  describe("取り消しの可否判定 (Revocability Rules)", () => {
    // [Active] -> OK
    it("有効中(Active)の招待であれば、取り消しが可能である", async () => {
      const deps = createDeps({
        getInvitationById: () => okAsync(activeInvitation),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const value = result._unsafeUnwrap(); // 失敗したらテスト落ちる

      assert(value.kind === "Revoked");
      assert(value.invitation.kind === "RevokedInvitation");

      // 取り消し日時は現在時刻(NOW)であること
      expect(value.invitation.revokedAt).toEqual(NOW);
    });

    // [Accepted] -> NG
    it("既に承認済み(Accepted)の招待は、取り消すことができない", async () => {
      const deps = createDeps({
        getInvitationById: () => okAsync(acceptedInvitation),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("NotActiveInvitationError");
      expect(error.message).toContain("AcceptedInvitation");
    });

    // [Revoked] -> NG
    it("既に取り消し済み(Revoked)の招待は、再度取り消すことはできない（多重取り消し不可）", async () => {
      const deps = createDeps({
        getInvitationById: () => okAsync(revokedInvitation),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("NotActiveInvitationError");
      expect(error.message).toContain("RevokedInvitation");
    });

    // [Expired] -> NG
    it("既に期限切れ(Expired)の招待は、取り消す対象にはならない", async () => {
      // 補足: 既に無効なものを「無効化」する必要はない、というドメインルール
      const deps = createDeps({
        getInvitationById: () => okAsync(expiredInvitation),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("NotActiveInvitationError");
      expect(error.message).toContain("ExpiredInvitation");
    });
  });

  describe("リソースの存在確認 (Resource Resolution)", () => {
    it("指定された招待IDが存在しない場合、InvitationNotFoundError となる", async () => {
      const deps = createDeps({
        getInvitationById: () =>
          errAsync({
            kind: "InvitationNotFoundError",
            message: "Not Found",
          }),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("InvitationNotFoundError");
    });

    it("DB接続エラー等が発生した場合、RepositoryError が伝播される", async () => {
      const deps = createDeps({
        getInvitationById: () =>
          errAsync({
            kind: "RepositoryError",
            message: "DB Down",
          }),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("RepositoryError");
    });
  });

  describe("状態遷移の完了 (Completion)", () => {
    it("取り消し処理が完了すると、RevokedInvitation オブジェクトが返される", async () => {
      const deps = createDeps();

      const result = await workflow(deps)(VALID_COMMAND);
      const value = result._unsafeUnwrap();

      assert(value.invitation.kind === "RevokedInvitation");

      // 元の招待と同じIDなどを保持しているか確認
      expect(value.invitation.invitationId).toBe(baseProps.invitationId);
      expect(value.invitation.companyId).toBe(baseProps.companyId);
    });
  });
});
