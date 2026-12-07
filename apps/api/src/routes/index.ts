import workspaceRoutes from "./workspace.routes.js";
import { Router } from "express";
import authRoutes from "./auth.routes.js";
import chatRoutes from "./chat.routes.js";
import ticketRoutes from "./ticket.routes.js";
import documentRoutes from "./document.routes.js";

const router: Router = Router();

router.use("/workspace", workspaceRoutes);
router.use("/auth", authRoutes);
router.use("/chats", chatRoutes);
router.use("/tickets", ticketRoutes);
router.use("/documents", documentRoutes);

router.get("/", (_req, res) => {
  res.status(200).json({
    name: "AI Customer Support Platform API",
    version: "1.0.0",
    endpoints: {
      auth: "/api/v1/auth",
      chats: "/api/v1/chats",
      tickets: "/api/v1/tickets",
      documents: "/api/v1/documents",
    },
  });
});

export default router;
