import { describe, it, expect } from "vitest";
import { Hono } from "hono";
import { okAsync, errAsync } from "neverthrow";
import {
  InvitationId,
  InvitationTokenHash,
  InviteeEmail,
  InvitationExpiresAt,
} from "../../domain/invitation/valueObjects.js";
import { CompanyId, CompanyName } from "../../domain/company/valueObjects.js";
import {
  createCreateInvitationRoute,
  type CreateInvitationDeps,
} from "./createInvitation.js";

describe("POST /invitations", () => {
  // =================================================================
  // [Setup] テスト用ヘルパー & デフォルトモック
  // =================================================================

  const validJson = {
    companyId: "11111111-1111-4111-8111-111111111111",
    email: "test@example.com",
  };

  /**
   * 依存関係（Deps）のスタブを作成するファクトリ関数
   * デフォルトでは「全てのチェックを通過し、保存に成功する」状態を返します。
   * テストケースごとに必要な部分だけ override して使います。
   */
  const createMockDeps = (
    overrides: Partial<CreateInvitationDeps> = {}
  ): CreateInvitationDeps => ({
    // デフォルト: 重複する招待はない
    findLatestInvitation: () => okAsync(null),

    // デフォルト: メンバーではない
    checkAlreadyMember: () => okAsync(false),

    // デフォルト: 会社名は取得可能
    getCompanyName: () =>
      okAsync(CompanyName("株式会社テスト")._unsafeUnwrap()),

    // デフォルト: ハッシュ化は成功する
    hashToken: () => InvitationTokenHash("a".repeat(64))._unsafeUnwrap(),

    // デフォルト: 保存は成功する
    saveInvitation: (command) =>
      okAsync({
        kind: "InvitationSaved",
        invitation: command.invitation,
      }),

    ...overrides,
  });

  /**
   * アプリケーションを組み立てるヘルパー
   */
  const buildApp = (deps: CreateInvitationDeps) => {
    return new Hono().route("/", createCreateInvitationRoute(deps));
  };

  // =================================================================
  // [Specs] テスト仕様
  // =================================================================

  describe("招待の作成に成功する場合 (Successful Creation)", () => {
    it("有効なリクエストを送ると、201 Created と共に招待IDが返される", async () => {
      // Arrange
      const deps = createMockDeps();
      const app = buildApp(deps);

      // Act
      const res = await app.request("/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validJson),
      });

      // Assert
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body).toHaveProperty("id");
      expect(body.id).toMatch(/^[0-9a-f-]{36}$/); // UUID形式であることを確認
    });
  });

  describe("リクエスト内容に不備がある場合 (Invalid Request)", () => {
    it("必須項目（Email）が不足している場合、400 Bad Request が返される", async () => {
      const app = buildApp(createMockDeps());

      const res = await app.request("/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // email 欠損
          companyId: validJson.companyId,
        }),
      });

      expect(res.status).toBe(400);
    });

    it("メールアドレスの形式が不正な場合、バリデーションエラーとして 400 が返される", async () => {
      const app = buildApp(createMockDeps());

      const res = await app.request("/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: validJson.companyId,
          email: "invalid-email-format",
        }),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.message).toContain("InviteeEmail");
    });
  });

  describe("ビジネスルールによる拒否 (Business Rule Violation)", () => {
    it("指定された会社が存在しない場合、404 Not Found が返される", async () => {
      // Arrange: 会社名取得で CompanyNotFoundError を返す
      const deps = createMockDeps({
        getCompanyName: () =>
          errAsync({
            kind: "CompanyNotFoundError",
            message: "Company not found",
          }),
      });
      const app = buildApp(deps);

      // Act
      const res = await app.request("/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validJson),
      });

      // Assert
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.message).toBe("Company not found");
    });

    it("既に有効な招待が存在する場合（重複）、409 Conflict が返される", async () => {
      // Arrange: findLatestInvitation が有効な招待(ActiveInvitation)を返すようにする
      // これにより、createWorkflow内のロジックが走り AlreadyInvitedError になることを確認する
      const deps = createMockDeps({
        findLatestInvitation: () =>
          okAsync({
            kind: "ActiveInvitation",
            invitationId: InvitationId(validJson.companyId)._unsafeUnwrap(), // ダミーID
            companyId: CompanyId(validJson.companyId)._unsafeUnwrap(),
            inviteeEmail: InviteeEmail(validJson.email)._unsafeUnwrap(),
            tokenHash: InvitationTokenHash("a".repeat(64))._unsafeUnwrap(),
            expiresAt: InvitationExpiresAt(new Date())._unsafeUnwrap(),
          }),
      });
      const app = buildApp(deps);

      const res = await app.request("/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validJson),
      });

      expect(res.status).toBe(409);
      const body = await res.json();
      expect(body.message).toContain("Already invited");
    });

    it("ユーザーが既にメンバーである場合、409 Conflict が返される", async () => {
      // Arrange: checkAlreadyMember が true を返す
      const deps = createMockDeps({
        checkAlreadyMember: () => okAsync(true),
      });
      const app = buildApp(deps);

      const res = await app.request("/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validJson),
      });

      expect(res.status).toBe(409);
      const body = await res.json();
      expect(body.message).toContain("Already member");
    });
  });

  describe("システム内部エラー (System Errors)", () => {
    it("DB保存時などに予期せぬエラーが発生した場合、500 Internal Server Error を返す", async () => {
      // Arrange: saveInvitation が RepositoryError を返す
      const deps = createMockDeps({
        saveInvitation: () =>
          errAsync({
            kind: "RepositoryError",
            message: "Database connection failed",
          }),
      });
      const app = buildApp(deps);

      const res = await app.request("/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validJson),
      });

      expect(res.status).toBe(500);
      const body = await res.json();
      // セキュリティのため、内部エラーの詳細はクライアントに返さないことを確認
      expect(body.message).toBe("Internal Server Error");
    });
  });
});
