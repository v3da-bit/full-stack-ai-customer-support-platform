import winston from "winston";

const isDev = process.env.NODE_ENV !== "production";

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL ?? "info",
  format: isDev
    ? winston.format.combine(
        winston.format.timestamp({ format: "HH:mm:ss" }),
        winston.format.colorize({ all: true }),
        winston.format.printf(
          ({ timestamp, level, message, ...meta }) =>
            `[worker][${String(timestamp)}] ${level}: ${String(message)} ${Object.keys(meta).length > 0 ? JSON.stringify(meta) : ""}`,
        ),
      )
    : winston.format.combine(winston.format.timestamp(), winston.format.json()),
  defaultMeta: { service: "ai-support-worker" },
  transports: [new winston.transports.Console({ silent: process.env.NODE_ENV === "test" })],
});
