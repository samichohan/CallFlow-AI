// lib/voice-providers/vapi-adapter.ts
// Vapi adapter with existing CRM tools

import {
  VoiceProviderRuntime,
  VoiceProviderConfig,
  TestResult,
  VoiceProviderCredentials,
  CallSession,
  ToolExecutionContext,
} from "./types";
import { executeTool } from "@/lib/tools";

export class VapiAdapter implements VoiceProviderRuntime {
  private config: VoiceProviderConfig | null = null;
  private privateKey: string = "";
  private assistantId: string = "";
  private webhookUrl: string = "";
  
  async initialize(config: VoiceProviderConfig): Promise<void> {
    this.config = config;
    this.privateKey = config.credentials.vapiPrivateKey || "";
    this.assistantId = config.credentials.vapiAssistantId || "";
    this.webhookUrl = config.credentials.webhookUrl || "";
    
    if (!this.privateKey) {
      throw new Error("VAPI_PRIVATE_API_KEY is required");
    }
    if (!this.assistantId) {
      throw new Error("VAPI_ASSISTANT_ID is required");
    }
  }
  
  async shutdown(): Promise<void> {
    this.config = null;
    this.privateKey = "";
    this.assistantId = "";
  }
  
  async testConnection(): Promise<TestResult> {
    if (!this.privateKey) {
      return { success: false, message: "Private key not configured" };
    }
    
    try {
      const start = Date.now();
      const response = await fetch("https://api.vapi.ai/assistant", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.privateKey}`,
          "Content-Type": "application/json",
        },
      });
      const latencyMs = Date.now() - start;
      
      if (!response.ok) {
        return { 
          success: false, 
          message: `Vapi API returned ${response.status}: ${response.statusText}`,
          latencyMs 
        };
      }
      
      return { 
        success: true, 
        message: "Vapi API connection successful",
        latencyMs 
      };
    } catch (error: any) {
      return { success: false, message: error.message || "Connection failed" };
    }
  }
  
  async validateCredentials(): Promise<TestResult> {
    if (!this.privateKey || !this.assistantId) {
      return { success: false, message: "Missing required credentials" };
    }
    
    try {
      const response = await fetch(`https://api.vapi.ai/assistant/${this.assistantId}`, {
        headers: {
          Authorization: `Bearer ${this.privateKey}`,
          "Content-Type": "application/json",
        },
      });
      
      if (!response.ok) {
        return { 
          success: false, 
          message: `Assistant not found or inaccessible: ${response.status}` 
        };
      }
      
      const assistant = await response.json();
      return { 
        success: true, 
        message: `Assistant '${assistant.name}' validated`,
        details: { assistantId: assistant.id, name: assistant.name }
      };
    } catch (error: any) {
      return { success: false, message: error.message || "Credential validation failed" };
    }
  }
  
  async syncAssistant(config: VoiceProviderConfig): Promise<TestResult> {
    if (!this.privateKey || !this.assistantId) {
      return { success: false, message: "Missing required credentials" };
    }
    
    try {
      // Build the assistant definition from config
      const assistantDefinition = this.buildAssistantDefinition(config);
      
      const response = await fetch(`https://api.vapi.ai/assistant/${this.assistantId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${this.privateKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(assistantDefinition),
      });
      
      if (!response.ok) {
        const err = await response.text();
        return { success: false, message: `Sync failed: ${err}` };
      }
      
      const updated = await response.json();
      return { 
        success: true, 
        message: `Assistant '${updated.name}' synchronized`,
        details: { 
          toolsCount: updated.model?.tools?.length || 0,
          serverUrl: updated.serverUrl 
        }
      };
    } catch (error: any) {
      return { success: false, message: error.message || "Assistant sync failed" };
    }
  }
  
  private isPublicWebhook(): boolean {
    return Boolean(
      this.webhookUrl &&
      !this.webhookUrl.includes("localhost") &&
      !this.webhookUrl.includes("127.0.0.1")
    );
  }

  private buildAssistantDefinition(config: VoiceProviderConfig): any {
    const tools = this.buildToolDefinitions(config);
    const def: Record<string, any> = {
      model: {
        provider: config.aiModels.llm.provider,
        model: config.aiModels.llm.model,
        messages: [
          {
            role: "system",
            content: config.assistantConfig.systemPrompt,
          },
        ],
        tools: tools,
        temperature: config.aiModels.llm.parameters?.temperature ?? 0.7,
        maxTokens: config.aiModels.llm.parameters?.maxTokens ?? 1000,
      },
      voice: {
        provider: config.assistantConfig.voice.provider,
        voiceId: config.assistantConfig.voice.voiceId,
        stability: config.assistantConfig.voice.stability,
        similarityBoost: config.assistantConfig.voice.similarityBoost,
        style: config.assistantConfig.voice.style,
        useSpeakerBoost: config.assistantConfig.voice.useSpeakerBoost,
      },
      transcriber: {
        provider: config.aiModels.stt.provider,
        model: config.aiModels.stt.model,
        language: config.aiModels.stt.language || "en-US",
      },
      firstMessage: config.assistantConfig.firstMessage,
      maxDurationSeconds: config.assistantConfig.callSettings.maxDurationSeconds,
      silenceTimeoutSeconds: config.assistantConfig.callSettings.silenceTimeoutSeconds,
      recordingEnabled: config.assistantConfig.callSettings.recordingEnabled,
    };

    if (this.isPublicWebhook()) {
      def.serverUrl = this.webhookUrl;
    }

    return def;
  }
  
  private buildToolDefinitions(config: VoiceProviderConfig): any[] {
    // Use the shared business tool router - these are the 11 CRM tools
    // Attach server.url only when a public webhook (ngrok/prod) is configured;
    // on localhost, Vapi Web SDK executes tools via /api/tools/execute.
    return config.assistantConfig.tools.map(tool => {
      const def: Record<string, any> = {
        type: "function",
        function: {
          name: tool.name,
          description: tool.description,
          parameters: {
            type: "object",
            properties: tool.parameters,
            required: tool.required,
          },
        },
      };
      if (this.isPublicWebhook()) {
        def.server = { url: this.webhookUrl };
      }
      return def;
    });
  }
  
  async getActiveCalls(): Promise<any[]> {
    if (!this.privateKey) return [];
    
    try {
      const response = await fetch("https://api.vapi.ai/call", {
        headers: {
          Authorization: `Bearer ${this.privateKey}`,
          "Content-Type": "application/json",
        },
      });
      
      if (!response.ok) return [];
      const data = await response.json();
      return data.calls || data || [];
    } catch {
      return [];
    }
  }
  
  async getUsageStats(startDate: Date, endDate: Date): Promise<any[]> {
    // Vapi doesn't have a direct usage stats endpoint in the public API
    // This would need to be computed from call logs
    return [];
  }
  
  // Execute a CRM tool (used by webhook handler)
  async executeTool(name: string, args: Record<string, any>, context?: ToolExecutionContext): Promise<any> {
    // Use the shared business tool router
    return executeTool(name, args);
  }
  
  // Webhook verification
  verifyWebhookSignature(payload: string, signature: string): boolean {
    // Vapi uses a simple secret verification
    // In production, implement proper HMAC verification
    const secret = this.config?.webhooks.find(w => w.isActive)?.secret;
    if (!secret) return true; // No secret configured, skip verification
    
    // Implement actual HMAC verification here
    return true;
  }
}
