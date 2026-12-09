import { describe, it, expect } from "vitest";
import { registerSchema } from "../src/validators/auth.validator.js";
import { sendMessageSchema } from "../src/validators/chat.validator.js";
import { chunkText } from "@ai-support/config/knowledge";
import { asksForHuman, asksForManager } from "../src/utils/handoff.js";
describe("input boundaries", () => {
  it("strips role escalation from public registration", () => {
    const value = registerSchema.parse({
      email: "OWNER@EXAMPLE.COM",
      password: "long-password",
      firstName: "A",
      lastName: "B",
      organizationName: "Company",
      role: "SUPER_ADMIN",
    });
    expect(value).not.toHaveProperty("role");
    expect(value.email).toBe("owner@example.com");
  });
  it("rejects malformed chat IDs", () => {
    expect(sendMessageSchema.safeParse({ chatId: "other-tenant", message: "hello" }).success).toBe(
      false,
    );
  });
  it("chunks real text with overlap without trailing duplicates", () => {
    expect(chunkText("abcdefghij", 5, 2)).toEqual(["abcde", "defgh", "ghij"]);
    expect(chunkText(" ")).toEqual([]);
    expect(() => chunkText("text", 5, 5)).toThrow();
  });
  it("hands off on a request for a person, not on any mention of an agent", () => {
    for (const message of [
      "Please connect me to a human",
      "I still need an agent",
      "Can I speak with a real person?",
      "I want to talk to your representative",
      "Agent, please!",
    ])
      expect(asksForHuman(message), message).toBe(true);
    for (const message of [
      "How do I add an agent?",
      "What is a user agent?",
      "I want to add a human agent",
      "How are agents assigned?",
      "I need human resources policies",
    ])
      expect(asksForHuman(message), message).toBe(false);
  });
  it("hands off when the customer asks for a manager", () => {
    expect(asksForManager("I want to speak to your manager")).toBe(true);
    expect(asksForManager("Get me a supervisor")).toBe(true);
    expect(asksForManager("How do I reset my password?")).toBe(false);
  });
});
