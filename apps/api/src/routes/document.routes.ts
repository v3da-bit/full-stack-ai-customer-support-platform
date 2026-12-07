import { getAuth } from "../middleware/auth.middleware.js";
import { documentService } from "../services/document.service.js";
import { Router } from "express";
import multer from "multer";
import { Role } from "@prisma/client";
import { documentController } from "../controllers/document.controller.js";
import { authenticate, requireRole } from "../middleware/auth.middleware.js";

const upload = multer({
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max file size limit
});

const router: Router = Router();

router.use(authenticate);

router.post("/upload", requireRole(Role.ADMIN), upload.single("file"), (req, res, next) => {
  documentController.upload(req, res).catch(next);
});

router.get("/", (req, res, next) => {
  documentController.list(req, res).catch(next);
});

router.get("/:id", (req, res, next) => {
  documentController.getDetails(req, res).catch(next);
});

router.delete("/:id", requireRole(Role.ADMIN), (req, res, next) => {
  documentController.delete(req, res).catch(next);
});

router.post("/:id/retry", requireRole(Role.ADMIN), async (req, res) => {
  await documentService.retry(
    req.params.id as string,
    getAuth(req).organizationId,
    getAuth(req).userId,
  );
  res.json({ success: true });
});
export default router;
