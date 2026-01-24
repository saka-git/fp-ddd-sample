import { Hono } from "hono";
import { createInvitationRoute } from "./createInvitation.js";
import { revokeInvitationRoute } from "./revokeInvitation.js";

export const invitationRoutes = new Hono()
  .route("/", createInvitationRoute)
  .route("/", revokeInvitationRoute);
