import { Hono } from "hono";
import { createCreateInvitationRoute } from "./createInvitation.js";
import { createRevokeInvitationRoute } from "./revokeInvitation.js";
import { db } from "../../db/client.js";

export const invitationRoutes = new Hono()
  .route("/", createCreateInvitationRoute(db))
  .route("/", createRevokeInvitationRoute(db));
