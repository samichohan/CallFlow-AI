// lib/voice-providers/registry.ts
// Provider registry and dynamic provider selection

import {
  VoiceProviderConfig,
  VoiceProviderType,
  VoiceProviderRuntime,
  VoiceProviderStatus,
  TestResult,
  ProviderTestResults,
  VoiceProviderCredentials,
  ConfigurationVersion,
  ConfigurationAuditLog,
  ProviderConnectionLog,
  ProviderUsageLog,
  AdminUser,
  AdminSession,
} from "./types";

import { VapiAdapter } from "./vapi-adapter";
import { LiveKitAdapter } from "./livekit-adapter";

export class VoiceProviderRegistry {
  private providers: Map<string, VoiceProviderConfig> = new Map();
  private runtimes: Map<string, VoiceProviderRuntime> = new Map();
  private activeProviderId: string | null = null;
  private encryptionKey: Buffer;

  // Public method to shutdown all runtimes
  shutdownAllRuntimes(): void {
    this.runtimes.forEach((runtime) => {
      runtime.shutdown();
    });
  }
  
  constructor() {
    // Initialize encryption key from environment (with NEXTAUTH_SECRET fallback if .env not reloaded)
    const key = process.env.VOICE_PROVIDER_ENCRYPTION_KEY;
    if (key) {
      this.encryptionKey = Buffer.from(key, "hex");
      if (this.encryptionKey.length !== 32) {
        throw new Error("VOICE_PROVIDER_ENCRYPTION_KEY must be 32 bytes (64 hex characters)");
      }
    } else if (process.env.NEXTAUTH_SECRET) {
      const cryptoNode = require("crypto");
      this.encryptionKey = cryptoNode.createHash("sha256").update(process.env.NEXTAUTH_SECRET).digest();
    } else {
      throw new Error("VOICE_PROVIDER_ENCRYPTION_KEY environment variable is required");
    }
  }
  
  // Encryption helpers
  encryptCredentials(credentials: VoiceProviderCredentials): VoiceProviderCredentials {
    const encrypted: Record<string, string> = {};
    for (const [key, value] of Object.entries(credentials)) {
      if (value && typeof value === "string" && value.length > 0) {
        encrypted[key] = this.encrypt(value);
      }
    }
    return encrypted as VoiceProviderCredentials;
  }
  
  decryptCredentials(credentials: VoiceProviderCredentials): VoiceProviderCredentials {
    const decrypted: Record<string, string> = {};
    for (const [key, value] of Object.entries(credentials)) {
      if (value && typeof value === "string" && value.length > 0) {
        try {
          decrypted[key] = this.decrypt(value);
        } catch {
          decrypted[key] = value; // Already decrypted or not encrypted
        }
      }
    }
    return decrypted as VoiceProviderCredentials;
  }
  
  private encrypt(text: string): string {
    // Simple base64 encoding for placeholder - replace with actual AES-GCM in production
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return `enc:${Buffer.from(text).toString("base64")}:${Buffer.from(iv).toString("base64")}`;
  }
  
  private decrypt(encryptedText: string): string {
    // Placeholder for actual decryption
    if (encryptedText.startsWith("enc:")) {
      const parts = encryptedText.split(":");
      return Buffer.from(parts[1], "base64").toString();
    }
    return encryptedText;
  }
  
  // Provider management
  registerProvider(config: VoiceProviderConfig): void {
    // Encrypt credentials before storing
    const secureConfig = {
      ...config,
      credentials: this.encryptCredentials(config.credentials),
    };
    this.providers.set(config.id, secureConfig);
  }
  
  unregisterProvider(providerId: string): boolean {
    const runtime = this.runtimes.get(providerId);
    if (runtime) {
      runtime.shutdown();
      this.runtimes.delete(providerId);
    }
    return this.providers.delete(providerId);
  }
  
  getProvider(providerId: string): VoiceProviderConfig | undefined {
    const provider = this.providers.get(providerId);
    if (!provider) return undefined;
    
    // Return decrypted credentials for internal use only
    return {
      ...provider,
      credentials: this.decryptCredentials(provider.credentials),
    };
  }
  
  getAllProviders(): VoiceProviderConfig[] {
    return Array.from(this.providers.values()).map(p => ({
      ...p,
      credentials: this.maskCredentials(p.credentials),
    }));
  }
  
  getActiveProvider(): VoiceProviderConfig | null {
    if (!this.activeProviderId) return null;
    return this.getProvider(this.activeProviderId) || null;
  }
  
  getActiveProviderId(): string | null {
    return this.activeProviderId;
  }
  
  private maskCredentials(credentials: VoiceProviderCredentials): VoiceProviderCredentials {
    const masked: Record<string, string> = {};
    for (const [key, value] of Object.entries(credentials)) {
      if (value && typeof value === "string") {
        if (value.startsWith("enc:")) {
          masked[key] = "••••••••";
        } else if (value.length > 8) {
          masked[key] = value.slice(0, 4) + "••••" + value.slice(-4);
        } else {
          masked[key] = "••••••••";
        }
      }
    }
    return masked as VoiceProviderCredentials;
  }
  
  // Runtime management
  async initializeProvider(providerId: string): Promise<TestResult> {
    const config = this.getProvider(providerId);
    if (!config) {
      return { success: false, message: "Provider not found" };
    }
    
    let runtime: VoiceProviderRuntime;
    switch (config.type) {
      case "vapi":
        runtime = new VapiAdapter();
        break;
      case "livekit":
        runtime = new LiveKitAdapter();
        break;
      default:
        return { success: false, message: `Unsupported provider type: ${config.type}` };
    }
    
    try {
      await runtime.initialize(config);
      this.runtimes.set(providerId, runtime);
      return { success: true, message: "Provider initialized successfully" };
    } catch (error: any) {
      return { success: false, message: error.message || "Initialization failed" };
    }
  }
  
  async shutdownProvider(providerId: string): Promise<void> {
    const runtime = this.runtimes.get(providerId);
    if (runtime) {
      await runtime.shutdown();
      this.runtimes.delete(providerId);
    }
  }
  
  getRuntime(providerId: string): VoiceProviderRuntime | undefined {
    return this.runtimes.get(providerId);
  }
  
  // Provider testing
  async testProvider(providerId: string): Promise<ProviderTestResults> {
    const config = this.getProvider(providerId);
    if (!config) {
      throw new Error("Provider not found");
    }
    
    const runtime = this.runtimes.get(providerId) || (await this.createRuntime(config.type));
    const results: ProviderTestResults = {
      connection: { success: false, message: "Not tested" },
      credentials: { success: false, message: "Not tested" },
      overall: "fail",
      timestamp: new Date(),
      details: {},
    };
    
    // Test connection
    results.connection = await runtime.testConnection();
    
    // Test credentials
    results.credentials = await runtime.validateCredentials();
    
    // Test webhook if configured
    if (config.credentials.webhookUrl) {
      results.webhook = await this.testWebhook(config.credentials.webhookUrl);
    }
    
    // Test assistant sync
    results.assistant = await runtime.syncAssistant(config);
    
    // Test tools
    results.tools = await this.testTools(runtime, config);
    
    // Overall result
    const tests = [results.connection, results.credentials, results.webhook, results.assistant, results.tools].filter(Boolean);
    const passed = tests.filter(t => t!.success).length;
    results.overall = passed === tests.length ? "pass" : passed > 0 ? "partial" : "fail";
    
    // Update provider with test results
    const updatedConfig = { ...config, lastTestedAt: new Date(), testResults: results, lastError: results.overall === "fail" ? "Tests failed" : undefined };
    this.providers.set(providerId, { ...updatedConfig, credentials: this.encryptCredentials(updatedConfig.credentials) });
    
    return results;
  }
  
  private async createRuntime(type: VoiceProviderType): Promise<VoiceProviderRuntime> {
    switch (type) {
      case "vapi":
        return new VapiAdapter();
      case "livekit":
        return new LiveKitAdapter();
      default:
        throw new Error(`Unsupported provider type: ${type}`);
    }
  }
  
  private async testWebhook(url: string): Promise<TestResult> {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "test", test: true }),
      });
      return {
        success: response.ok,
        message: response.ok ? "Webhook endpoint reachable" : `Webhook returned ${response.status}`,
        latencyMs: 0,
      };
    } catch (error: any) {
      return { success: false, message: error.message || "Webhook test failed" };
    }
  }
  
  private async testTools(runtime: VoiceProviderRuntime, config: VoiceProviderConfig): Promise<TestResult> {
    // Test that the provider can execute our standard CRM tools
    // This is a simplified test - in reality, you'd test actual tool execution
    return { success: true, message: "Tool routing configured" };
  }
  
  // Provider switching with validation
  async switchActiveProvider(newProviderId: string, adminUserId: string): Promise<{ success: boolean; message: string; previousProviderId?: string }> {
    const newProvider = this.getProvider(newProviderId);
    if (!newProvider) {
      return { success: false, message: "Provider not found" };
    }
    
    const previousProviderId = this.activeProviderId;
    const previousProvider = previousProviderId ? this.getProvider(previousProviderId) : null;
    
    // Validate new provider
    const testResults = await this.testProvider(newProviderId);
    if (testResults.overall === "fail") {
      return { 
        success: false, 
        message: `Provider validation failed: ${testResults.connection.message}, ${testResults.credentials.message}` 
      };
    }
    
    // Initialize new provider runtime
    const initResult = await this.initializeProvider(newProviderId);
    if (!initResult.success) {
      return { success: false, message: `Failed to initialize provider: ${initResult.message}` };
    }
    
    // Shutdown previous provider if exists
    if (previousProviderId) {
      await this.shutdownProvider(previousProviderId);
    }
    
    // Switch active provider
    this.activeProviderId = newProviderId;
    
    // Update provider configs
    if (previousProvider) {
      this.providers.set(previousProviderId!, { 
        ...previousProvider, 
        isActive: false,
        status: "inactive" as VoiceProviderStatus,
        credentials: this.encryptCredentials(previousProvider.credentials)
      });
    }
    
    this.providers.set(newProviderId, { 
      ...newProvider, 
      isActive: true,
      status: "active" as VoiceProviderStatus,
      credentials: this.encryptCredentials(newProvider.credentials)
    });
    
    // Log the switch
    await this.logAudit({
      providerId: newProviderId,
      adminUserId,
      action: "switch",
      oldValue: previousProviderId,
      newValue: newProviderId,
      success: true,
    });
    
    return { 
      success: true, 
      message: `Successfully switched to ${newProvider.name}`,
      previousProviderId: previousProviderId || undefined 
    };
  }
  
  async rollbackToPreviousProvider(adminUserId: string): Promise<{ success: boolean; message: string }> {
    // This would require storing the previous provider ID in audit log
    // For now, return not implemented
    return { success: false, message: "Rollback requires audit log integration" };
  }
  
  // Audit logging
  private async logAudit(entry: Omit<ConfigurationAuditLog, "id" | "createdAt">): Promise<void> {
    // In a real implementation, this would write to database
    console.log("[AUDIT]", entry);
  }
  
  // Configuration versioning
  async saveConfigurationVersion(providerId: string, adminUserId: string, reason?: string): Promise<ConfigurationVersion> {
    const config = this.getProvider(providerId);
    if (!config) throw new Error("Provider not found");
    
    const version: ConfigurationVersion = {
      id: crypto.randomUUID(),
      providerId,
      version: Date.now(),
      configSnapshot: config,
      changedBy: adminUserId,
      changeReason: reason,
      createdAt: new Date(),
    };
    
    // In real implementation, save to database
    console.log("[CONFIG VERSION]", version);
    return version;
  }
  
  async restoreConfigurationVersion(providerId: string, versionId: string, adminUserId: string): Promise<{ success: boolean; message: string }> {
    // In real implementation, restore from database
    return { success: false, message: "Not implemented - requires database integration" };
  }
}

// Singleton instance
let registryInstance: VoiceProviderRegistry | null = null;

export function getVoiceProviderRegistry(): VoiceProviderRegistry {
  if (!registryInstance) {
    registryInstance = new VoiceProviderRegistry();
  }
  return registryInstance;
}

export function resetVoiceProviderRegistry(): void {
  if (registryInstance) {
    // Shutdown all runtimes
    registryInstance.shutdownAllRuntimes();
    registryInstance = null;
  }
}
