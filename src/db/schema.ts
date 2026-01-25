// DB構造は意図的に簡略化しています。
import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const companies = sqliteTable("companies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
});

export const invitations = sqliteTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`)
      .$onUpdate(() => new Date()),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    acceptedAt: integer("accepted_at", { mode: "timestamp" }),
    revokedAt: integer("revoked_at", { mode: "timestamp" }),
  },
  (table) => [
    uniqueIndex("invitations_active_unique_idx")
      .on(table.companyId, table.email)
      .where(sql`${table.acceptedAt} IS NULL AND ${table.revokedAt} IS NULL`),
  ]
);

export const members = sqliteTable(
  "members",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`)
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("members_company_user_idx").on(table.companyId, table.userId),
  ]
);

export const invitationEmailOutbox = sqliteTable(
  "invitation_email_outbox",
  {
    id: text("id").primaryKey(),
    invitationId: text("invitation_id")
      .notNull()
      .unique()
      .references(() => invitations.id),
    toEmail: text("to_email").notNull(),
    companyName: text("company_name").notNull(),
    // デモ用のため平文だが,ここ平文で保存は良くない
    tokenPlain: text("token_plain").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    occurredOn: integer("occurred_on", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    processedOn: integer("processed_on", { mode: "timestamp" }),
    error: text("error"),
  },
  (table) => [
    index("idx_invitation_email_outbox_unprocessed")
      .on(table.occurredOn)
      .where(sql`${table.processedOn} IS NULL`),
  ]
);
