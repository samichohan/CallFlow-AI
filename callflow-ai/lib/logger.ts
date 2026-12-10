// lib/logger.ts
// Structured logging for CallFlow AI
// Provides consistent logging across the application

import { createLogger, transports, format } from "winston";

const { combine, timestamp, json, errors, printf } = format;

// Custom log format
const logFormat = printf((info: any) => {
  const { level, message, timestamp, stack, ...meta } = info;
  const log = {
    timestamp,
    level,
    message,
    ...(stack && { stack }),
    ...meta,
  };
  return JSON.stringify(log);
});

const logger = createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: combine(
    timestamp(),
    errors({ stack: true }),
    logFormat
  ),
  transports: [
    new transports.Console({
      format: combine(
        timestamp(),
        format.colorize(),
        logFormat
      ),
    }),
  ],
});

// Exit on error handling
logger.on("error", (error) => {
  console.error("Logger error:", error);
});

export { logger };

/**
 * Log an info message
 */
export function logInfo(message: string, meta?: Record<string, any>) {
  logger.info(message, meta);
}

/**
 * Log a warning message
 */
export function logWarn(message: string, meta?: Record<string, any>) {
  logger.warn(message, meta);
}

/**
 * Log an error message
 */
export function logError(message: string, error?: Error, meta?: Record<string, any>) {
  logger.error(message, { error: error?.message, stack: error?.stack, ...meta });
}

/**
 * Log a debug message
 */
export function logDebug(message: string, meta?: Record<string, any>) {
  logger.debug(message, meta);
}

/**
 * Log an audit event
 */
export function logAudit(
  action: string,
  userId: string,
  organizationId: string | null,
  resource: string,
  resourceId: string | null,
  metadata?: Record<string, any>
) {
  logger.info("audit_log", {
    action,
    userId,
    organizationId,
    resource,
    resourceId,
    timestamp: new Date().toISOString(),
    ...metadata,
  });
}