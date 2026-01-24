import { Hono } from "hono";
import { createCreateInvitationRoute } from "./createInvitation.js";
import { createRevokeInvitationRoute } from "./revokeInvitation.js";
import { db } from "../../db/client.js";
import {
  findLatestInvitation,
  saveInvitation,
  getInvitationById,
  updateInvitationAsRevoked,
} from "../../infrastructure/invitation/repository.js";
import { checkAlreadyMember } from "../../infrastructure/member/repository.js";
import { getCompanyName } from "../../infrastructure/company/repository.js";
import { hashToken } from "../../infrastructure/invitation/hashToken.js";

export const invitationRoutes = new Hono()
  .route(
    "/",
    createCreateInvitationRoute({
      findLatestInvitation: findLatestInvitation(db),
      checkAlreadyMember: checkAlreadyMember(db),
      getCompanyName: getCompanyName(db),
      hashToken,
      saveInvitation: saveInvitation(db),
    })
  )
  .route(
    "/",
    createRevokeInvitationRoute({
      getInvitationById: getInvitationById(db),
      saveRevokedInvitation: updateInvitationAsRevoked(db),
    })
  );
