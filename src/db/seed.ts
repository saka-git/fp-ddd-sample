import { db } from "./client.js";
import * as schema from "./schema.js";

const seed = async () => {
  console.log("Seeding database...");

  // Companies (UUID v4形式: xxxxxxxx-xxxx-4xxx-[89ab]xxx-xxxxxxxxxxxx)
  const companies = [
    { id: "a1b2c3d4-e5f6-4a7b-8c9d-e0f1a2b3c4d5", name: "株式会社サンプル" },
    { id: "b2c3d4e5-f6a7-4b8c-9d0e-f1a2b3c4d5e6", name: "テスト株式会社" },
  ];

  for (const company of companies) {
    await db
      .insert(schema.companies)
      .values(company)
      .onConflictDoNothing();
  }
  console.log(`  - ${companies.length} companies`);

  // Users (UUID v4形式)
  const users = [
    { id: "c3d4e5f6-a7b8-4c9d-ae0f-1a2b3c4d5e6f", email: "user1@example.com" },
    { id: "d4e5f6a7-b8c9-4dae-8f1a-2b3c4d5e6f7a", email: "user2@example.com" },
  ];

  for (const user of users) {
    await db
      .insert(schema.users)
      .values(user)
      .onConflictDoNothing();
  }
  console.log(`  - ${users.length} users`);

  // Members (user1 belongs to company1)
  const members = [
    {
      id: "e5f6a7b8-c9d0-4eaf-9a2b-3c4d5e6f7a8b",
      companyId: "a1b2c3d4-e5f6-4a7b-8c9d-e0f1a2b3c4d5",
      userId: "c3d4e5f6-a7b8-4c9d-ae0f-1a2b3c4d5e6f",
    },
  ];

  for (const member of members) {
    await db
      .insert(schema.members)
      .values(member)
      .onConflictDoNothing();
  }
  console.log(`  - ${members.length} members`);

  // Invitations (テスト用: 期限切れ、承認済み)
  const now = new Date();
  const past = new Date(now.getTime() - 86400 * 1000); // 1日前
  const future = new Date(now.getTime() + 86400 * 1000); // 1日後

  const invitations = [
    {
      id: "f2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c",
      companyId: "a1b2c3d4-e5f6-4a7b-8c9d-e0f1a2b3c4d5",
      email: "expired@example.com",
      tokenHash: "a".repeat(64), // 64文字の16進数
      expiresAt: past, // 期限切れ
    },
    {
      id: "a3b4c5d6-e7f8-4a9b-8c0d-1e2f3a4b5c6d",
      companyId: "a1b2c3d4-e5f6-4a7b-8c9d-e0f1a2b3c4d5",
      email: "accepted@example.com",
      tokenHash: "b".repeat(64), // 64文字の16進数
      expiresAt: future,
      acceptedAt: past, // 承認済み
    },
  ];

  for (const invitation of invitations) {
    await db
      .insert(schema.invitations)
      .values(invitation)
      .onConflictDoNothing();
  }
  console.log(`  - ${invitations.length} invitations`);

  console.log("Seeding completed!");
};

seed().catch((e) => {
  console.error("Seeding failed:", e);
  process.exit(1);
});
