import { z } from "zod";

export const sendMessageSchema = z.object({
  chatId: z.string().uuid("Invalid chat session ID").optional(),
  message: z.string().trim().max(4000).min(1, "Message content cannot be empty"),
});
