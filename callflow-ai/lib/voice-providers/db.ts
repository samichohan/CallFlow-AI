// lib/voice-providers/db.ts
// Database operations for voice provider management

import { prisma } from "@/lib/prisma";
import { encryptObject, decryptObject, maskCredential } from "@/lib/crypto";
import {
  VoiceProviderConfig,
  VoiceProviderType,
  VoiceProviderStatus,
  VoiceProviderCredentials,
  ConfigurationVersion,
  ConfigurationAuditLog,
  ProviderConnectionLog,
  ProviderUsageLog,
} from "./types";

export class VoiceProviderDB {
  // ─────────────────────────────────────────────
  // PROVIDER CRUD
  // ─────────────────────────────────────────────
  
  static async createProvider(
    config: Omit<VoiceProviderConfig, "id" | "createdAt" | "updatedAt">,
    adminUserId: string
  ): Promise<VoiceProviderConfig> {
    const encryptedCredentials = await encryptObject(config.credentials);
    
    const provider = await prisma.voiceProvider.create({
      data: {
        name: config.name,
        type: config.type,
        status: config.status,
        isActive: config.isActive,
        organizationId: config.organizationId,
        credentials: JSON.stringify(encryptedCredentials),
        capabilities: JSON.stringify(config.capabilities),
        aiModels: JSON.stringify(config.aiModels),
        assistantConfig: JSON.stringify(config.assistantConfig),
        webhooks: JSON.stringify(config.webhooks),
        lastTestedAt: config.lastTestedAt,
        lastError: config.lastError,
        testResults: config.testResults ? JSON.stringify(config.testResults) : null,
      },
    });
    
    // Log audit
    await this.logAudit({
      providerId: provider.id,
      adminUserId,
      action: "create",
      newValue: JSON.stringify({ name: config.name, type: config.type }),
      success: true,
    });
    
    // Create initial version
    await this.saveVersion(provider.id, config as VoiceProviderConfig, adminUserId, "Initial configuration");
    
    return this.mapToConfig(provider);
  }
  
  static async getProvider(providerId: string, decryptCreds: boolean = false): Promise<VoiceProviderConfig | null> {
    const provider = await prisma.voiceProvider.findUnique({
      where: { id: providerId },
    });
    
    if (!provider) return null;
    const config = this.mapToConfig(provider);
    if (decryptCreds) {
      config.credentials = await this.decryptStoredCredentials(provider.credentials);
    }
    return config;
  }

  static async decryptStoredCredentials(rawCredentials: string): Promise<VoiceProviderCredentials> {
    try {
      const parsed = JSON.parse(rawCredentials);
      if (parsed && parsed.encryptedData && parsed.iv && parsed.authTag) {
        return await decryptObject<VoiceProviderCredentials>(parsed);
      }
      return parsed as VoiceProviderCredentials;
    } catch {
      return {};
    }
  }
  
  static async getMaskedCredentials(rawCredentials: string): Promise<VoiceProviderCredentials> {
    const decrypted = await this.decryptStoredCredentials(rawCredentials);
    const masked: Record<string, string> = {};
    for (const [k, v] of Object.entries(decrypted)) {
      if (v && typeof v === "string") {
        masked[k] = maskCredential(v);
      }
    }
    return masked as VoiceProviderCredentials;
  }

  static async getAllProviders(maskCreds: boolean = true): Promise<VoiceProviderConfig[]> {
    const providers = await prisma.voiceProvider.findMany({
      orderBy: { createdAt: "desc" },
    });

    return Promise.all(
      providers.map(async (p) => {
        const mapped = this.mapToConfig(p);
        if (maskCreds) {
          mapped.credentials = await this.getMaskedCredentials(p.credentials);
        }
        return mapped;
      })
    );
  }
  
  static async getActiveProvider(decryptCreds: boolean = false): Promise<VoiceProviderConfig | null> {
    const provider = await prisma.voiceProvider.findFirst({
      where: { isActive: true },
    });
    
    if (!provider) return null;
    const config = this.mapToConfig(provider);
    if (decryptCreds) {
      config.credentials = await this.decryptStoredCredentials(provider.credentials);
    }
    return config;
  }

  /**
   * Returns active Vapi credentials from DB if configured, falling back to .env
   */
  static async getActiveVapiCredentials(): Promise<{
    publicKey: string;
    privateKey: string;
    assistantId: string;
    phoneNumberId: string;
    webhookUrl: string;
    groqModel: string;
    systemPrompt?: string;
    firstMessage?: string;
    source: "database" | "env";
  }> {
    try {
      const active = await prisma.voiceProvider.findFirst({
        where: { isActive: true, type: "vapi" },
      });
      if (active) {
        const creds = await this.decryptStoredCredentials(active.credentials);
        const cfg = this.mapToConfig(active);
        return {
          publicKey: creds.vapiPublicKey || process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY || "",
          privateKey: creds.vapiPrivateKey || process.env.VAPI_PRIVATE_API_KEY || "",
          assistantId: creds.vapiAssistantId || process.env.VAPI_ASSISTANT_ID || "",
          phoneNumberId: creds.vapiPhoneNumberId || process.env.VAPI_PHONE_NUMBER_ID || "",
          webhookUrl: creds.webhookUrl || process.env.VAPI_WEBHOOK_URL || "/api/webhooks/vapi",
          groqModel: cfg.aiModels?.llm?.model || process.env.GROQ_MODEL || "openai/gpt-oss-20b",
          systemPrompt: cfg.assistantConfig?.systemPrompt,
          firstMessage: cfg.assistantConfig?.firstMessage,
          source: "database",
        };
      }
    } catch {
      // Fallback to .env if DB isn't migrated yet
    }
    return {
      publicKey: process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY || "",
      privateKey: process.env.VAPI_PRIVATE_API_KEY || "",
      assistantId: process.env.VAPI_ASSISTANT_ID || process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID || "",
      phoneNumberId: process.env.VAPI_PHONE_NUMBER_ID || "",
      webhookUrl: process.env.VAPI_WEBHOOK_URL || "/api/webhooks/vapi",
      groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
      source: "env",
    };
  }
  
  static async updateProvider(
    providerId: string,
    updates: Partial<VoiceProviderConfig>,
    adminUserId: string
  ): Promise<VoiceProviderConfig> {
    const existing = await prisma.voiceProvider.findUnique({ where: { id: providerId } });
    if (!existing) throw new Error("Provider not found");
    
    const updateData: any = { ...updates };
    
    if (updates.credentials) {
      const existingCreds = await this.decryptStoredCredentials(existing.credentials);
      const merged: Record<string, any> = { ...existingCreds };
      for (const [k, v] of Object.entries(updates.credentials)) {
        if (typeof v === "string" && v.includes("••••")) {
          // Keep existing secret if UI sent back a masked placeholder
          continue;
        }
        if (v === "" || v === null || v === undefined) {
          delete merged[k];
        } else {
          merged[k] = v;
        }
      }
      updateData.credentials = JSON.stringify(await encryptObject(merged));
    }
    if (updates.capabilities) {
      updateData.capabilities = JSON.stringify(updates.capabilities);
    }
    if (updates.aiModels) {
      updateData.aiModels = JSON.stringify(updates.aiModels);
    }
    if (updates.assistantConfig) {
      updateData.assistantConfig = JSON.stringify(updates.assistantConfig);
    }
    if (updates.webhooks) {
      updateData.webhooks = JSON.stringify(updates.webhooks);
    }
    if (updates.testResults) {
      updateData.testResults = JSON.stringify(updates.testResults);
    }
    
    // Remove fields that shouldn't be directly updated
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    
    const provider = await prisma.voiceProvider.update({
      where: { id: providerId },
      data: updateData,
    });
    
    // Log audit for each changed field
    for (const [key, value] of Object.entries(updates)) {
      if (key !== "id" && key !== "createdAt" && key !== "updatedAt") {
        await this.logAudit({
          providerId,
          adminUserId,
          action: "update",
          field: key,
          oldValue: JSON.stringify((existing as any)[key]),
          newValue: JSON.stringify(value),
          success: true,
        });
      }
    }
    
    // Save new version
    const updatedConfig = this.mapToConfig(provider);
    await this.saveVersion(providerId, updatedConfig, adminUserId, `Updated ${Object.keys(updates).join(", ")}`);
    
    return updatedConfig;
  }
  
  static async deleteProvider(providerId: string, adminUserId: string): Promise<void> {
    const existing = await prisma.voiceProvider.findUnique({ where: { id: providerId } });
    if (!existing) throw new Error("Provider not found");
    
    // Cannot delete active provider
    if (existing.isActive) {
      throw new Error("Cannot delete active provider. Deactivate first.");
    }
    
    await prisma.voiceProvider.delete({ where: { id: providerId } });
    
    await this.logAudit({
      providerId,
      adminUserId,
      action: "delete",
      oldValue: JSON.stringify({ name: existing.name, type: existing.type }),
      success: true,
    });
  }
  
  static async setActiveProvider(providerId: string, adminUserId: string): Promise<VoiceProviderConfig> {
    // Deactivate all providers
    await prisma.voiceProvider.updateMany({
      where: { isActive: true },
      data: { isActive: false, status: "inactive" },
    });
    
    // Activate the selected provider
    const provider = await prisma.voiceProvider.update({
      where: { id: providerId },
      data: { isActive: true, status: "active" },
    });
    
    await this.logAudit({
      providerId,
      adminUserId,
      action: "activate",
      newValue: JSON.stringify({ isActive: true }),
      success: true,
    });
    
    return this.mapToConfig(provider);
  }
  
  static async deactivateProvider(providerId: string, adminUserId: string): Promise<VoiceProviderConfig> {
    const provider = await prisma.voiceProvider.update({
      where: { id: providerId },
      data: { isActive: false, status: "inactive" },
    });
    
    await this.logAudit({
      providerId,
      adminUserId,
      action: "deactivate",
      newValue: JSON.stringify({ isActive: false }),
      success: true,
    });
    
    return this.mapToConfig(provider);
  }
  
  // ─────────────────────────────────────────────
  // CONFIGURATION VERSIONING
  // ─────────────────────────────────────────────
  
  static async saveVersion(
    providerId: string,
    config: VoiceProviderConfig,
    adminUserId: string,
    reason?: string
  ): Promise<ConfigurationVersion> {
    // Get latest version number
    const latest = await prisma.configurationVersion.findFirst({
      where: { providerId },
      orderBy: { version: "desc" },
    });
    
    const version = await prisma.configurationVersion.create({
      data: {
        providerId,
        version: (latest?.version || 0) + 1,
        configSnapshot: JSON.stringify(config),
        changedBy: adminUserId,
        changeReason: reason,
      },
    });
    
    return {
      id: version.id,
      providerId: version.providerId,
      version: version.version,
      configSnapshot: config,
      changedBy: version.changedBy,
      changeReason: version.changeReason || undefined,
      createdAt: version.createdAt,
    };
  }
  
  static async getVersions(providerId: string): Promise<ConfigurationVersion[]> {
    const versions = await prisma.configurationVersion.findMany({
      where: { providerId },
      orderBy: { version: "desc" },
    });
    
    return versions.map(v => ({
      id: v.id,
      providerId: v.providerId,
      version: v.version,
      configSnapshot: JSON.parse(v.configSnapshot),
      changedBy: v.changedBy,
      changeReason: v.changeReason || undefined,
      createdAt: v.createdAt,
    }));
  }
  
  static async restoreVersion(
    providerId: string,
    versionId: string,
    adminUserId: string
  ): Promise<VoiceProviderConfig> {
    const version = await prisma.configurationVersion.findUnique({
      where: { id: versionId },
    });
    
    if (!version || version.providerId !== providerId) {
      throw new Error("Version not found");
    }
    
    const configSnapshot = JSON.parse(version.configSnapshot);
    
    // Update provider with restored config
    const encryptedCredentials = await encryptObject(configSnapshot.credentials);
    
    const provider = await prisma.voiceProvider.update({
      where: { id: providerId },
      data: {
        name: configSnapshot.name,
        type: configSnapshot.type,
        status: configSnapshot.status,
        isActive: configSnapshot.isActive,
        credentials: JSON.stringify(encryptedCredentials),
        capabilities: JSON.stringify(configSnapshot.capabilities),
        aiModels: JSON.stringify(configSnapshot.aiModels),
        assistantConfig: JSON.stringify(configSnapshot.assistantConfig),
        webhooks: JSON.stringify(configSnapshot.webhooks),
      },
    });
    
    await this.logAudit({
      providerId,
      adminUserId,
      action: "rollback",
      field: "full_config",
      newValue: JSON.stringify({ restoredFromVersion: version.version }),
      success: true,
    });
    
    // Save new version
    await this.saveVersion(providerId, configSnapshot, adminUserId, `Restored from version ${version.version}`);
    
    return this.mapToConfig(provider);
  }
  
  // ─────────────────────────────────────────────
  // AUDIT LOGGING
  // ─────────────────────────────────────────────
  
  static async logAudit(entry: Omit<ConfigurationAuditLog, "id" | "createdAt">): Promise<void> {
    await prisma.configurationAuditLog.create({
      data: {
        providerId: entry.providerId,
        adminUserId: entry.adminUserId,
        action: entry.action,
        field: entry.field,
        oldValue: entry.oldValue,
        newValue: entry.newValue,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
        success: entry.success,
        error: entry.error,
      },
    });
  }
  
  static async getAuditLogs(providerId: string, limit: number = 100): Promise<ConfigurationAuditLog[]> {
    const logs = await prisma.configurationAuditLog.findMany({
      where: { providerId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    
    return logs.map(l => ({
      id: l.id,
      providerId: l.providerId,
      adminUserId: l.adminUserId,
      action: l.action as any,
      field: l.field || undefined,
      oldValue: l.oldValue || undefined,
      newValue: l.newValue || undefined,
      ipAddress: l.ipAddress || undefined,
      userAgent: l.userAgent || undefined,
      success: l.success,
      error: l.error || undefined,
      createdAt: l.createdAt,
    }));
  }
  
  // ─────────────────────────────────────────────
  // CONNECTION LOGS
  // ─────────────────────────────────────────────
  
  static async logConnection(entry: Omit<ProviderConnectionLog, "id" | "createdAt">): Promise<void> {
    await prisma.providerConnectionLog.create({
      data: {
        providerId: entry.providerId,
        eventType: entry.eventType,
        status: entry.status,
        message: entry.message,
        metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
        durationMs: entry.durationMs,
      },
    });
  }
  
  static async getConnectionLogs(providerId: string, limit: number = 100): Promise<ProviderConnectionLog[]> {
    const logs = await prisma.providerConnectionLog.findMany({
      where: { providerId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    
    return logs.map(l => ({
      id: l.id,
      providerId: l.providerId,
      eventType: l.eventType as any,
      status: l.status as any,
      message: l.message || undefined,
      metadata: l.metadata ? JSON.parse(l.metadata) : undefined,
      durationMs: l.durationMs || undefined,
      createdAt: l.createdAt,
    }));
  }
  
  // ─────────────────────────────────────────────
  // USAGE LOGS
  // ─────────────────────────────────────────────
  
  static async logUsage(entry: Omit<ProviderUsageLog, "id" | "createdAt">): Promise<void> {
    await prisma.providerUsageLog.create({
      data: {
        providerId: entry.providerId,
        callId: entry.callId,
        direction: entry.direction,
        durationSeconds: entry.durationSeconds,
        cost: entry.cost,
        inputTokens: entry.tokensUsed?.input,
        outputTokens: entry.tokensUsed?.output,
        status: entry.status,
      },
    });
  }
  
  static async getUsageLogs(
    providerId: string,
    startDate?: Date,
    endDate?: Date,
    limit: number = 100
  ): Promise<ProviderUsageLog[]> {
    const where: any = { providerId };
    
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = startDate;
      if (endDate) where.createdAt.lte = endDate;
    }
    
    const logs = await prisma.providerUsageLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    
    return logs.map(l => ({
      id: l.id,
      providerId: l.providerId,
      callId: l.callId || undefined,
      direction: l.direction as any,
      durationSeconds: l.durationSeconds,
      cost: l.cost || undefined,
      tokensUsed: l.inputTokens || l.outputTokens ? {
        input: l.inputTokens || 0,
        output: l.outputTokens || 0,
      } : undefined,
      status: l.status as any,
      createdAt: l.createdAt,
    }));
  }
  
  // ─────────────────────────────────────────────
  // HELPER: Map Prisma model to config object
  // ─────────────────────────────────────────────
  
  private static mapToConfig(provider: any): VoiceProviderConfig {
    let credentials: VoiceProviderCredentials = {};
    
    try {
      const encrypted = JSON.parse(provider.credentials);
      // Note: We don't decrypt here for security - decryption happens in registry
      credentials = encrypted as VoiceProviderCredentials;
    } catch {
      credentials = {};
    }
    
    return {
      id: provider.id,
      organizationId: provider.organizationId,
      name: provider.name,
      type: provider.type as VoiceProviderType,
      status: provider.status as VoiceProviderStatus,
      isActive: provider.isActive,
      credentials,
      capabilities: JSON.parse(provider.capabilities),
      aiModels: JSON.parse(provider.aiModels),
      assistantConfig: JSON.parse(provider.assistantConfig),
      webhooks: JSON.parse(provider.webhooks),
      createdAt: provider.createdAt,
      updatedAt: provider.updatedAt,
      lastTestedAt: provider.lastTestedAt || undefined,
      lastError: provider.lastError || undefined,
      testResults: provider.testResults ? JSON.parse(provider.testResults) : undefined,
    };
  }
}
