// lib/workflow-engine.ts
// Core workflow step evaluation, retry, timeout, and execution helpers

import { prisma } from "@/lib/prisma";
import { executeTool } from "@/lib/tools";

export interface RetryPolicy {
  maxRetries?: number;
  backoffMs?: number;
}

export function evaluateCondition(
  context: Record<string, any>,
  config: { field?: string; operator?: string; value?: any }
): boolean {
  const fieldValue = config.field ? context[config.field] : undefined;
  const value = config.value;
  switch (config.operator) {
    case "equals":
      return fieldValue === value;
    case "not_equals":
      return fieldValue !== value;
    case "greater_than":
      return Number(fieldValue) > Number(value);
    case "less_than":
      return Number(fieldValue) < Number(value);
    case "contains":
      return String(fieldValue ?? "").includes(String(value ?? ""));
    case "exists":
      return fieldValue !== undefined && fieldValue !== null && fieldValue !== "";
    default:
      return false;
  }
}

export async function withTimeout<T>(promise: Promise<T>, timeoutMs?: number | null): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) return promise;
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Step timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timer!);
  }
}

export async function executeStepWithRetry<T>(
  fn: () => Promise<T>,
  policy?: RetryPolicy | null,
  onRetry?: (attempt: number, error: Error) => Promise<void> | void
): Promise<{ result: T; retriesUsed: number }> {
  const maxRetries = Math.max(0, Math.min(5, policy?.maxRetries ?? 0));
  const backoffMs = Math.max(0, Math.min(10000, policy?.backoffMs ?? 250));
  let attempt = 0;

  while (true) {
    try {
      const result = await fn();
      return { result, retriesUsed: attempt };
    } catch (err: any) {
      if (attempt >= maxRetries) {
        throw err;
      }
      attempt += 1;
      if (onRetry) await onRetry(attempt, err);
      if (backoffMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs * attempt));
      }
    }
  }
}

async function executeSingleStep(
  step: any,
  context: Record<string, any>,
  organizationId: string
): Promise<Record<string, any>> {
  const cfg = (step.config || {}) as Record<string, any>;
  switch (step.type) {
    case "tool": {
      const toolName = cfg.tool;
      if (!toolName) throw new Error("Tool step missing 'tool' name");
      const safeArgs = {
        ...(cfg.args || {}),
        ...context,
        organizationId,
        organization_id: organizationId,
      };
      const toolResult = await executeTool(toolName, safeArgs);
      if (!toolResult.success) {
        throw new Error(toolResult.message || `Tool '${toolName}' failed`);
      }
      return toolResult;
    }
    case "condition": {
      const conditionMet = evaluateCondition(context, cfg);
      return { conditionMet };
    }
    case "delay": {
      const delayMs = Math.min(30000, Math.max(0, Number(cfg.ms || 1000)));
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return { delayed: true, delayMs };
    }
    case "transform": {
      if (cfg.transform === "extract" && cfg.field) {
        return { extracted: context[cfg.field] };
      }
      if (cfg.transform === "map" && cfg.mapping && typeof cfg.mapping === "object") {
        const mapped: Record<string, any> = {};
        for (const [k, sourceKey] of Object.entries(cfg.mapping)) {
          mapped[k] = context[String(sourceKey)];
        }
        return mapped;
      }
      return { transformed: true };
    }
    case "agent": {
      return {
        agentExecuted: true,
        agentId: cfg.agentId || null,
        prompt: cfg.prompt || null,
      };
    }
    default:
      throw new Error(`Unsupported workflow step type: ${step.type}`);
  }
}

export async function runWorkflowSteps(
  runId: string,
  steps: any[],
  initialContext: Record<string, any>,
  organizationId: string,
  startIndex: number = 0
) {
  let context = { ...initialContext };

  try {
    for (let i = startIndex; i < steps.length; i++) {
      const step = steps[i];
      const stepNumber = i + 1;

      await prisma.workflowRun.update({
        where: { id: runId },
        data: { currentStep: stepNumber },
      });

      const stepRun = await prisma.workflowStepRun.upsert({
        where: { workflowRunId_stepId: { workflowRunId: runId, stepId: step.id } },
        update: {
          status: "running",
          input: context as any,
          error: null,
          startedAt: new Date(),
        },
        create: {
          workflowRunId: runId,
          stepId: step.id,
          status: "running",
          input: context as any,
          startedAt: new Date(),
        },
      });

      if (step.type === "approval") {
        await prisma.workflowStepRun.update({
          where: { id: stepRun.id },
          data: { status: "waiting_approval" },
        });
        await prisma.workflowRun.update({
          where: { id: runId },
          data: {
            status: "paused",
            output: context as any,
            currentStep: stepNumber,
          },
        });
        return;
      }

      try {
        const retryPolicy = (step.retryPolicy as RetryPolicy | null) || null;

        const { result: stepOutput, retriesUsed } = await executeStepWithRetry(
          () => withTimeout(executeSingleStep(step, context, organizationId), step.timeoutMs),
          retryPolicy,
          async (attempt) => {
            await prisma.workflowStepRun.update({
              where: { id: stepRun.id },
              data: { retryCount: attempt },
            });
          }
        );

        await prisma.workflowStepRun.update({
          where: { id: stepRun.id },
          data: {
            status: "completed",
            output: stepOutput as any,
            retryCount: retriesUsed,
            completedAt: new Date(),
          },
        });

        if (stepOutput && typeof stepOutput === "object") {
          context = { ...context, ...stepOutput };
        }
      } catch (stepError: any) {
        await prisma.workflowStepRun.update({
          where: { id: stepRun.id },
          data: {
            status: "failed",
            error: stepError?.message || "Step execution failed",
            completedAt: new Date(),
          },
        });
        throw stepError;
      }
    }

    await prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: "completed",
        output: context as any,
        currentStep: steps.length,
        completedAt: new Date(),
      },
    });
  } catch (error: any) {
    await prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: "failed",
        error: error?.message || "Workflow execution failed",
        completedAt: new Date(),
      },
    });
  }
}
