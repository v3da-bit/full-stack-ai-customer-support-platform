import { getAuth } from "../middleware/auth.middleware.js";
import { prisma } from "../config/database.js";
import { Router } from "express";
import { chatController } from "../controllers/chat.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validator.middleware.js";
import { sendMessageSchema } from "../validators/chat.validator.js";

const router: Router = Router();

router.use(authenticate);

router.post("/send", validateBody(sendMessageSchema), (req, res, next) => {
  chatController.sendMessage(req, res).catch(next);
});

router.get("/", async (req, res) => {
  res.json({
    success: true,
    data: await prisma.chat.findMany({
      where: { organizationId: getAuth(req).organizationId, userId: getAuth(req).userId },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
  });
});
router.get("/:id", (req, res, next) => {
  chatController.getChatHistory(req, res).catch(next);
});

export default router;
