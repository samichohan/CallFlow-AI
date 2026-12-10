// lib/queue.ts
// BullMQ background job foundation for CallFlow AI
// Provides job queues for async processing

import { Queue, Worker, Job } from "bullmq";
import { Redis } from "ioredis";
import { logger } from "./logger";

// Redis connection configuration
const redisConfig = {
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379"),
  ...(process.env.REDIS_PASSWORD ? { password: process.env.REDIS_PASSWORD } : {}),
  maxRetriesPerRequest: 3,
  enableReadyCheck: false,
  lazyConnect: true,
};

// Queue names
export const QUEUE_NAMES = {
  VOICE_WEBHOOKS: "voice-webhooks",
  TOOL_EXECUTION: "tool-execution",
  EMAIL: "email",
  DOCUMENT_PROCESSING: "document-processing",
  BILLING: "billing",
  ANALYTICS: "analytics",
  AUDIT: "audit",
  NOTIFICATIONS: "notifications",
} as const;

// Queue options
const queueOptions = {
  connection: redisConfig,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 50,
  },
};

// Create queue instances
export const queues: Record<string, Queue> = {};

export function initializeQueues(): void {
  for (const [name, queueName] of Object.entries(QUEUE_NAMES)) {
    queues[name] = new Queue(queueName, queueOptions);
  }
}

/**
 * Get a queue by name
 */
export function getQueue(name: keyof typeof QUEUE_NAMES): Queue {
  return queues[name];
}

/**
 * Add a job to a queue
 */
export async function addJob(
  queueName: keyof typeof QUEUE_NAMES,
  jobName: string,
  data: any,
  options?: { delay?: number; attempts?: number; priority?: number }
): Promise<Job> {
  const queue = queues[queueName];
  if (!queue) {
    throw new Error(`Queue "${queueName}" not initialized`);
  }
  return queue.add(jobName, data, options);
}

/**
 * Create a worker for a queue
 */
export function createWorker(
  queueName: keyof typeof QUEUE_NAMES,
  processor: (job: Job) => Promise<void>,
  options?: { concurrency?: number }
) {
  const queue = queues[queueName];
  if (!queue) {
    throw new Error(`Queue "${queueName}" not initialized`);
  }

  return new Worker(queueName, processor, {
    ...queueOptions,
    concurrency: options?.concurrency || 5,
    connection: redisConfig,
  });
}

/**
 * Close all queues and workers
 */
export async function closeQueues(): Promise<void> {
  for (const queue of Object.values(queues)) {
    await queue.close();
  }
}

// Job types
export interface VoiceWebhookJobData {
  providerId: string;
  eventType: string;
  payload: string;
  organizationId: string;
}

export interface ToolExecutionJobData {
  toolName: string;
  args: Record<string, any>;
  organizationId: string;
  callId?: string;
}

export interface DocumentProcessingJobData {
  documentId: string;
  organizationId: string;
  s3Key: string;
  mimeType: string;
}

export interface EmailJobData {
  to: string;
  subject: string;
  body: string;
  organizationId: string;
}

export interface BillingJobData {
  organizationId: string;
  invoiceId: string;
  action: "generate" | "send" | "collect";
}