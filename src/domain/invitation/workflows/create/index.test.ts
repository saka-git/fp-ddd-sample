import { describe, it, expect, assert } from "vitest";
import { okAsync, errAsync } from "neverthrow";
import { randomUUID } from "node:crypto";
import { workflow, type WorkflowDeps, type Unvalidated } from "./index.js";
import {
  InvitationTokenHash,
  InvitationId,
  InviteeEmail,
  InvitationExpiresAt,
} from "../../valueObjects.js";
import { CompanyId, CompanyName } from "../../../company/valueObjects.js";

describe("招待作成ワークフロー (Create Invitation Workflow)", () => {
  // 共通のテストデータ定義（Validな値）
  const NOW = new Date("2023-01-01T10:00:00Z");
  const VALID_COMMAND: Unvalidated = {
    kind: "Unvalidated",
    input: {
      invitationId: randomUUID(),
      companyId: randomUUID(),
      email: "invitee@example.com",
      token: "valid-token-string-over-10-chars",
    },
  };

  // 依存関係（Deps）のファクトリ関数
  // デフォルトでは「何も障害がなく、招待可能な状態」を返す
  const createDeps = (overrides: Partial<WorkflowDeps> = {}): WorkflowDeps => ({
    findLatestInvitation: () => okAsync(null), // 過去の招待なし
    checkAlreadyMember: () => okAsync(false), // メンバーではない
    getCompanyName: () =>
      okAsync(CompanyName("株式会社テスト")._unsafeUnwrap()),
    hashToken: () => InvitationTokenHash("a".repeat(64))._unsafeUnwrap(),
    now: NOW,
    ...overrides,
  });

  describe("入力値の検証 (Input Validation)", () => {
    it("メールアドレスの形式が不正な場合、バリデーションエラーとなる", async () => {
      const deps = createDeps();
      const command = {
        ...VALID_COMMAND,
        input: { ...VALID_COMMAND.input, email: "invalid-email" },
      };

      const result = await workflow(deps)(command);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("ValidationError");
      expect(error.message).toContain("InviteeEmail");
    });

    it("トークンが短すぎる場合、バリデーションエラーとなる", async () => {
      const deps = createDeps();
      const command = {
        ...VALID_COMMAND,
        input: { ...VALID_COMMAND.input, token: "short" },
      };

      const result = await workflow(deps)(command);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("ValidationError");
      expect(error.message).toContain("InvitationTokenPlain");
    });

    it("会社IDがUUID形式でない場合、バリデーションエラーとなる", async () => {
      const deps = createDeps();
      const command = {
        ...VALID_COMMAND,
        input: { ...VALID_COMMAND.input, companyId: "invalid-uuid" },
      };

      const result = await workflow(deps)(command);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("ValidationError");
      expect(error.message).toContain("CompanyId");
    });

    it("招待IDがUUID形式でない場合、バリデーションエラーとなる", async () => {
      const deps = createDeps();
      const command = {
        ...VALID_COMMAND,
        input: { ...VALID_COMMAND.input, invitationId: "not-a-uuid" },
      };

      const result = await workflow(deps)(command);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("ValidationError");
      expect(error.message).toContain("InvitationId");
    });
  });

  describe("再招待の可否判定 (Re-invitation Rules)", () => {
    it("既に有効期限内の招待が存在する場合、重複招待として拒否される", async () => {
      // 状況: まだ有効(Active)な招待がDBに残っている
      const activeInvitationStub = {
        kind: "ActiveInvitation" as const,
        invitationId: InvitationId(randomUUID())._unsafeUnwrap(),
        companyId: CompanyId(VALID_COMMAND.input.companyId)._unsafeUnwrap(),
        inviteeEmail: InviteeEmail(VALID_COMMAND.input.email)._unsafeUnwrap(),
        tokenHash: InvitationTokenHash("a".repeat(64))._unsafeUnwrap(),
        expiresAt: InvitationExpiresAt(new Date())._unsafeUnwrap(), // ダミーの日付
      };

      const deps = createDeps({
        findLatestInvitation: () => okAsync(activeInvitationStub),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("AlreadyInvitedError");
      expect(error.message).toBe("Already invited");
    });

    it("過去の招待が期限切れであれば、再度招待を作成できる", async () => {
      // 状況: 過去に招待したが、期限切れ(Expired)になっている
      const expiredInvitationStub = {
        kind: "ExpiredInvitation" as const,
        invitationId: InvitationId(randomUUID())._unsafeUnwrap(),
        companyId: CompanyId(VALID_COMMAND.input.companyId)._unsafeUnwrap(),
        inviteeEmail: InviteeEmail(VALID_COMMAND.input.email)._unsafeUnwrap(),
        tokenHash: InvitationTokenHash("a".repeat(64))._unsafeUnwrap(),
        expiresAt: InvitationExpiresAt(new Date("2020-01-01"))._unsafeUnwrap(),
      };

      const deps = createDeps({
        findLatestInvitation: () => okAsync(expiredInvitationStub),
      });

      const result = await workflow(deps)(VALID_COMMAND);

      // 期待値: エラーにならず成功する
      expect(result.isOk()).toBe(true);
    });
  });

  describe("既存メンバーの扱い (Membership Check)", () => {
    it("既に対象企業のメンバーである場合、招待は拒否される", async () => {
      // 状況: ユーザーは既にメンバーである
      const deps = createDeps({
        checkAlreadyMember: () => okAsync(true),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("AlreadyMemberError");
      expect(error.message).toBe("Already member");
    });
  });

  describe("外部リソース依存の解決 (Resource Resolution)", () => {
    it("招待元の会社が存在しない場合、エラーとなる", async () => {
      const deps = createDeps({
        getCompanyName: () =>
          errAsync({
            kind: "CompanyNotFoundError",
            message: "Company not found",
          }),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("CompanyNotFoundError");
    });

    it("メンバー確認時にDBエラーが発生した場合、RepositoryError が伝播される", async () => {
      const deps = createDeps({
        checkAlreadyMember: () =>
          errAsync({
            kind: "RepositoryError",
            message: "DB Connection Failed",
          }),
      });

      const result = await workflow(deps)(VALID_COMMAND);
      const error = result._unsafeUnwrapErr();

      expect(error.kind).toBe("RepositoryError");
    });
  });

  describe("招待作成の完了 (Completion)", () => {
    it("全てのルールを満たす場合、招待オブジェクトとメール送信コマンドが生成される", async () => {
      const deps = createDeps();

      const result = await workflow(deps)(VALID_COMMAND);
      const value = result._unsafeUnwrap();

      // 1. 生成された招待データの検証
      assert(value.invitation.kind === "ActiveInvitation");
      expect(value.invitation.inviteeEmail).toBe(VALID_COMMAND.input.email);
      expect(value.invitation.companyId).toBe(VALID_COMMAND.input.companyId);

      // 仕様: 有効期限は現在日時から算出される
      const expectedExpiresAt = new Date("2023-01-08T10:00:00Z"); // +7 days
      expect(value.invitation.expiresAt).toStrictEqual(expectedExpiresAt);

      // 2. 生成されたメール送信コマンドの検証
      expect(value.sendEmailCommand).toStrictEqual({
        invitationId: value.invitation.invitationId,
        to: value.invitation.inviteeEmail,
        companyName: "株式会社テスト", // depsから取得した値
        tokenPlain: VALID_COMMAND.input.token,
        expiresAt: value.invitation.expiresAt,
      });
    });
  });
});
