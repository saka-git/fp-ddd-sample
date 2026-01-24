import { db } from "./client.js";
import * as schema from "./schema.js";

const seed = async () => {
  console.log("Seeding database...");

  // Companies
  const companies = [
    { id: "11111111-1111-1111-1111-111111111111", name: "株式会社サンプル" },
    { id: "22222222-2222-2222-2222-222222222222", name: "テスト株式会社" },
  ];

  for (const company of companies) {
    await db
      .insert(schema.companies)
      .values(company)
      .onConflictDoNothing();
  }
  console.log(`  - ${companies.length} companies`);

  // Users
  const users = [
    { id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", email: "user1@example.com" },
    { id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", email: "user2@example.com" },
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
      id: "mmmmmmmm-mmmm-mmmm-mmmm-mmmmmmmmmmmm",
      companyId: "11111111-1111-1111-1111-111111111111",
      userId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    },
  ];

  for (const member of members) {
    await db
      .insert(schema.members)
      .values(member)
      .onConflictDoNothing();
  }
  console.log(`  - ${members.length} members`);

  console.log("Seeding completed!");
};

seed().catch((e) => {
  console.error("Seeding failed:", e);
  process.exit(1);
});
