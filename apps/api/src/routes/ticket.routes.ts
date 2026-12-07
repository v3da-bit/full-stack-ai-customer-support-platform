import { Router } from "express";
import { Role } from "@prisma/client";
import { ticketController } from "../controllers/ticket.controller.js";
import { authenticate, requireRole } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validator.middleware.js";
import {
  createTicketSchema,
  replyTicketSchema,
  assignAgentSchema,
  updateTicketStatusSchema,
} from "../validators/ticket.validator.js";

const router: Router = Router();

router.use(authenticate);

router.post("/", validateBody(createTicketSchema), (req, res, next) => {
  ticketController.createTicket(req, res).catch(next);
});

router.get("/", (req, res, next) => {
  ticketController.listTickets(req, res).catch(next);
});

router.get("/:id", (req, res, next) => {
  ticketController.getTicketDetails(req, res).catch(next);
});

router.post("/:id/reply", validateBody(replyTicketSchema), (req, res, next) => {
  ticketController.addReply(req, res).catch(next);
});

router.patch(
  "/:id/assign",
  requireRole(Role.ADMIN, Role.AGENT),
  validateBody(assignAgentSchema),
  (req, res, next) => {
    ticketController.assignAgent(req, res).catch(next);
  },
);

router.patch(
  "/:id/status",
  requireRole(Role.ADMIN, Role.AGENT),
  validateBody(updateTicketStatusSchema),
  (req, res, next) => {
    ticketController.updateStatus(req, res).catch(next);
  },
);

export default router;
