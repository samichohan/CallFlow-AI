// lib/voice-providers/types.ts
// Common interface for all voice providers

export type VoiceProviderType = "vapi" | "livekit" | "retell";

export type VoiceProviderStatus = "inactive" | "configuring" | "testing" | "active" | "error" | "deprecated";

export interface VoiceProviderCredentials {
  // Vapi
  vapiPrivateKey?: string;
  vapiPublicKey?: string;
  vapiAssistantId?: string;
  vapiPhoneNumberId?: string;
  
  // LiveKit
  livekitUrl?: string;
  livekitApiKey?: string;
  livekitApiSecret?: string;
  livekitAgentName?: string;
  
  // Retell
  retellApiKey?: string;
  retellAgentId?: string;
  
  // Common
  webhookUrl?: string;
  groqApiKey?: string;
}

export interface VoiceProviderConfig {
  id: string;
  organizationId: string;
  name: string;
  type: VoiceProviderType;
  status: VoiceProviderStatus;
  isActive: boolean;
  credentials: VoiceProviderCredentials;
  capabilities: VoiceProviderCapabilities;
  aiModels: AIModelConfig;
  assistantConfig: AssistantConfig;
  webhooks: WebhookConfig[];
  createdAt: Date;
  updatedAt: Date;
  lastTestedAt?: Date;
  lastError?: string;
  testResults?: ProviderTestResults;
}

export interface VoiceProviderCapabilities {
  // Call capabilities
  inboundCalls: boolean;
  outboundCalls: boolean;
  browserCalls: boolean;
  phoneCalls: boolean;
  sipTrunking: boolean;
  
  // AI capabilities
  stt: boolean;
  llm: boolean;
  tts: boolean;
  vad: boolean;
  turnDetection: boolean;
  interruptionHandling: boolean;
  
  // Features
  transcriptions: boolean;
  recordings: boolean;
  summaries: boolean;
  analytics: boolean;
  handoff: boolean;
  multiLanguage: boolean;
  
  // Integration
  webhooks: boolean;
  crmTools: boolean;
  customTools: boolean;
  functions: boolean;
}

export interface AIModelConfig {
  stt: ModelConfig;
  llm: ModelConfig;
  tts: ModelConfig;
  vad?: ModelConfig;
}

export interface ModelConfig {
  provider: string;
  model: string;
  language?: string;
  voiceId?: string;
  parameters?: Record<string, any>;
}

export interface AssistantConfig {
  name: string;
  systemPrompt: string;
  firstMessage: string;
  voice: VoiceConfig;
  language: string;
  tools: ToolConfig[];
  callSettings: CallSettings;
}

export interface VoiceConfig {
  provider: string;
  voiceId: string;
  stability?: number;
  similarityBoost?: number;
  style?: number;
  useSpeakerBoost?: boolean;
}

export interface ToolConfig {
  name: string;
  description: string;
  parameters: Record<string, any>;
  required: string[];
}

export interface CallSettings {
  maxDurationSeconds: number;
  silenceTimeoutSeconds: number;
  recordingEnabled: boolean;
  transcriptionEnabled: boolean;
  endCallMessage?: string;
}

export interface WebhookConfig {
  id: string;
  url: string;
  events: string[];
  secret?: string;
  isActive: boolean;
  headers?: Record<string, string>;
}

export interface ProviderTestResults {
  connection: TestResult;
  credentials: TestResult;
  webhook?: TestResult;
  assistant?: TestResult;
  tools?: TestResult;
  overall: "pass" | "fail" | "partial";
  timestamp: Date;
  details: Record<string, any>;
}

export interface TestResult {
  success: boolean;
  message: string;
  latencyMs?: number;
  details?: any;
}

export interface ConfigurationVersion {
  id: string;
  providerId: string;
  version: number;
  configSnapshot: VoiceProviderConfig;
  changedBy: string;
  changeReason?: string;
  createdAt: Date;
}

export interface ConfigurationAuditLog {
  id: string;
  providerId: string;
  adminUserId: string;
  action: "create" | "update" | "delete" | "activate" | "deactivate" | "test" | "switch" | "rollback";
  field?: string;
  oldValue?: any;
  newValue?: any;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  error?: string;
  createdAt: Date;
}

export interface ProviderConnectionLog {
  id: string;
  providerId: string;
  eventType: "connect" | "disconnect" | "error" | "test" | "call_start" | "call_end";
  status: "success" | "failure";
  message?: string;
  metadata?: Record<string, any>;
  durationMs?: number;
  createdAt: Date;
}

export interface ProviderUsageLog {
  id: string;
  providerId: string;
  callId?: string;
  direction: "inbound" | "outbound";
  durationSeconds: number;
  cost?: number;
  tokensUsed?: {
    input: number;
    output: number;
  };
  status: "completed" | "failed" | "busy" | "no-answer";
  createdAt: Date;
}

export interface AdminUser {
  id: string;
  email: string;
  passwordHash: string;
  role: "admin" | "super_admin";
  name: string;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminSession {
  id: string;
  adminUserId: string;
  token: string;
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export interface EncryptedCredential {
  encryptedData: string;
  iv: string;
  authTag: string;
}

// Provider-specific runtime interfaces
export interface VoiceProviderRuntime {
  initialize(config: VoiceProviderConfig): Promise<void>;
  shutdown(): Promise<void>;
  testConnection(): Promise<TestResult>;
  validateCredentials(): Promise<TestResult>;
  syncAssistant(config: VoiceProviderConfig): Promise<TestResult>;
  getActiveCalls(): Promise<any[]>;
  getUsageStats(startDate: Date, endDate: Date): Promise<ProviderUsageLog[]>;
}

export interface CallSession {
  id: string;
  providerId: string;
  callId: string;
  customerPhone?: string;
  customerId?: string;
  direction: "inbound" | "outbound";
  status: "initiated" | "ringing" | "in-progress" | "ended" | "failed" | "missed";
  startTime: Date;
  endTime?: Date;
  duration?: number;
  transcript?: string;
  summary?: string;
  recordingUrl?: string;
}

export interface ToolExecutionContext {
  providerId: string;
  callId: string;
  customerId?: string;
  customerPhone?: string;
  metadata: Record<string, any>;
}
