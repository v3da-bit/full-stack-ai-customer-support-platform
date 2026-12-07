import nodemailer from "nodemailer";
import type { EmailJob } from "@ai-support/types";
export async function sendEmail(job: EmailJob): Promise<void> {
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "localhost",
    port: Number(process.env.SMTP_PORT ?? 1025),
    secure: process.env.SMTP_SECURE === "true",
    ...(process.env.SMTP_USER
      ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } }
      : {}),
  });
  await transport.sendMail({
    from: process.env.EMAIL_FROM,
    to: job.to,
    subject: job.subject,
    text: [
      job.subject,
      ...Object.entries(job.context).map(([key, value]) => `${key}: ${String(value)}`),
    ].join("\n\n"),
  });
}
