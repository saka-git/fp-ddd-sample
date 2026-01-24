import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { invitationRoutes } from "./presentation/invitation/index.js";

const app = new Hono()
  .get("/", (c) => {
    return c.text("Hello Hono!");
  })
  .route("/invitations", invitationRoutes);

serve(
  {
    fetch: app.fetch,
    port: 3000,
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`);
  }
);
