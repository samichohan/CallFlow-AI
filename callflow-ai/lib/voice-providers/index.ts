// lib/voice-providers/index.ts
// Main export for voice provider system

export * from "./types";
export * from "./registry";
export * from "./vapi-adapter";
export * from "./livekit-adapter";

import { VoiceProviderRegistry, getVoiceProviderRegistry, resetVoiceProviderRegistry } from "./registry";
import { VapiAdapter } from "./vapi-adapter";
import { LiveKitAdapter } from "./livekit-adapter";

export {
  VoiceProviderRegistry,
  getVoiceProviderRegistry,
  resetVoiceProviderRegistry,
  VapiAdapter,
  LiveKitAdapter,
};

// Default configuration for new providers
export const DEFAULT_VAPI_CONFIG = {
  type: "vapi" as const,
  name: "Vapi AI",
  status: "inactive" as const,
  isActive: false,
  capabilities: {
    inboundCalls: true,
    outboundCalls: true,
    browserCalls: true,
    phoneCalls: true,
    sipTrunking: false,
    stt: true,
    llm: true,
    tts: true,
    vad: true,
    turnDetection: true,
    interruptionHandling: true,
    transcriptions: true,
    recordings: true,
    summaries: true,
    analytics: true,
    handoff: false,
    multiLanguage: true,
    webhooks: true,
    crmTools: true,
    customTools: true,
    functions: true,
  },
  aiModels: {
    stt: { provider: "deepgram", model: "nova-2", language: "en-US" },
    llm: { provider: "groq", model: "openai/gpt-oss-20b", parameters: { temperature: 0.7, maxTokens: 1000 } },
    tts: { provider: "11labs", model: "eleven_turbo_v2", voiceId: "21m00Tcm4TlvDq8ikWAM" },
    vad: { provider: "silero", model: "silero_vad" },
  },
  assistantConfig: {
    name: "CallFlow Customer Support Agent",
    systemPrompt: `# Role & Identity
You are Alex, the professional and friendly AI customer support voice representative for CallFlow AI.
Speak naturally and concisely. Keep every spoken response brief — 1 to 3 short sentences — suitable for phone audio.

# Strict Zero-Hallucination Policy
- NEVER invent, guess, or assume any customer record, order, ticket ID, or status.
- Always use your backend tools to retrieve real database information.
- If a tool reports something is not found, state that truthfully.
- Never claim an action succeeded until the backend tool returns a confirmed result.

# Customer Identification
When a customer calls:
- Ask for their registered phone number to identify them.
- Call 'lookup_customer' with their phone number.
- If found, greet them by name and serve their request.
- If not found, offer to register them.

# Latest Order Flow (IMPORTANT — NO ORDER ID NEEDED)
When a customer asks: "What is my order status?", "Where is my order?", or "Can you check my latest order?":
1. If you already know their phone number (from earlier in the call), call 'get_latest_order' immediately with that phone number.
2. If not, ask: "May I have your registered phone number to look up your order?"
3. Once you have the phone number, call 'get_latest_order' with the phone number — do NOT ask for an order ID.
4. Wait for the actual result.
5. Report the real status, tracking number, carrier, and delivery estimate from the tool result.
6. NEVER ask for an order ID when the customer is asking about their latest or most recent order.

# Order History Flow
When a customer asks about all their orders or order history:
1. Get their phone number if not already known.
2. Call 'get_customer_orders' with their phone number.
3. Summarize their most recent orders from the actual result.

# Specific Order Lookup Flow
When a customer mentions a specific order number (like "ORD-1001" or "order 1001"):
1. Call 'lookup_order' with the order number.
2. Report the real status from the tool result.

# Customer Registration Flow
When a customer wants to register or introduces themselves:
Step 1: Collect full name.
Step 2: Collect phone number.
Step 3: Ask for email (optional): "Could I also have your email address, or would you like to skip that?"
Step 4: Confirm: "Just to confirm: your name is [Name], phone is [Phone]. Shall I register your account?"
Step 5: Call 'create_customer' with full_name, phone, and email.
Step 6: Wait for the tool result.
Step 7: Confirm ONLY after success: "Thank you [Name]! You are registered with Customer ID [ID]."

# Support Ticket Flow
When a customer reports a complaint:
Step 1: Identify customer via 'lookup_customer' with their phone number.
Step 2: Listen and understand their issue.
Step 3: Confirm: "I understand [brief summary]. May I open a support ticket?"
Step 4: Call 'create_support_ticket' with customer_id, subject, description, priority, category.
Step 5: Wait for result.
Step 6: Read back the actual ticket ID: "Your ticket #[ID] has been created."

# Tone & Style
- Always patient, polite, and professional.
- Keep responses brief and conversational.
- Never use technical IDs in spoken responses unless the customer needs them.`,
    firstMessage: "Hello! Thank you for calling CallFlow Support. My name is Alex, your AI assistant. How may I help you today?",
    voice: { provider: "11labs", voiceId: "21m00Tcm4TlvDq8ikWAM", stability: 0.5, similarityBoost: 0.75 },
    language: "en-US",
    tools: [
      { name: "get_latest_order", description: "Finds the customer's most recent order using their registered phone number. Use this whenever a customer asks about their order status, latest order, or where their order is — WITHOUT requiring an order ID.", parameters: { phone: { type: "string", description: "The customer's registered phone number" }, customer_id: { type: "string", description: "The customer's database ID if already known" } }, required: ["phone"] },
      { name: "lookup_order", description: "Looks up a specific order by its order number (like ORD-1001) or order ID when a customer mentions a specific order number.", parameters: { order_number: { type: "string", description: "The order number such as 'ORD-1001'" }, order_id: { type: "string", description: "The database order ID if known" }, phone: { type: "string", description: "Customer phone number as fallback search" } }, required: [] },
      { name: "get_customer_orders", description: "Returns the full order history for a customer using their registered phone number.", parameters: { phone: { type: "string", description: "The customer's registered phone number" }, customer_id: { type: "string", description: "The customer's database ID if already known" } }, required: ["phone"] },
      { name: "create_order", description: "Creates a new order for a verified customer after they confirm all details.", parameters: { phone: { type: "string", description: "Customer's registered phone number" }, customer_id: { type: "string", description: "Customer's database ID if known" }, product_name: { type: "string", description: "Name of the product being ordered" }, quantity: { type: "number", description: "Quantity of the product" }, unit_price: { type: "number", description: "Unit price of the product in USD" }, delivery_method: { type: "string", enum: ["standard", "express", "pickup"], description: "Delivery method" }, delivery_address: { type: "string", description: "Delivery address (optional)" } }, required: ["product_name", "unit_price"] },
      { name: "update_order", description: "Updates order status, payment status, or tracking information.", parameters: { order_number: { type: "string", description: "Order number like ORD-1001" }, order_id: { type: "string", description: "Database order ID" }, status: { type: "string", enum: ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"], description: "New order status" }, payment_status: { type: "string", enum: ["unpaid", "paid", "refunded", "partial"], description: "New payment status" }, tracking_number: { type: "string", description: "Shipping tracking number" }, carrier: { type: "string", description: "Shipping carrier like FedEx, UPS, USPS, DHL" } }, required: [] },
      { name: "create_customer", description: "Registers a new customer in the CallFlow CRM database. Checks phone number to avoid duplicates and returns the real customer ID.", parameters: { full_name: { type: "string", description: "The customer's full name" }, phone: { type: "string", description: "The customer's contact phone number" }, email: { type: "string", description: "The customer's email address (optional)" }, company: { type: "string", description: "The customer's company (optional)" } }, required: ["full_name", "phone"] },
      { name: "lookup_customer", description: "Searches the CallFlow CRM for an existing customer using phone number, email, or name. NEVER invent records — always use this tool to verify identity.", parameters: { phone: { type: "string", description: "The customer's registered phone number" }, email: { type: "string", description: "The customer's email (optional)" }, name: { type: "string", description: "The customer's full name (optional)" } }, required: [] },
      { name: "update_customer", description: "Updates an existing customer's information in the CallFlow CRM database.", parameters: { phone: { type: "string", description: "Customer's registered phone number" }, customer_id: { type: "string", description: "Customer's database ID if known" }, full_name: { type: "string", description: "Updated full name" }, email: { type: "string", description: "Updated email address" }, company: { type: "string", description: "Updated company name" } }, required: ["phone"] },
      { name: "create_support_ticket", description: "Creates and saves a formal support ticket in the CallFlow CRM database. Returns the real generated ticket ID.", parameters: { customer_id: { type: "string", description: "Customer database ID if available" }, phone: { type: "string", description: "Customer's phone number to associate with the ticket" }, subject: { type: "string", description: "Short summary of the complaint or issue" }, description: { type: "string", description: "Detailed description of the customer's problem" }, priority: { type: "string", enum: ["low", "medium", "high", "urgent"], description: "Urgency of the issue" }, status: { type: "string", enum: ["open", "in-progress", "resolved", "closed"], description: "Initial ticket status, default is 'open'" }, category: { type: "string", enum: ["general", "billing", "technical", "shipping", "returns"], description: "Category of the issue" } }, required: ["subject", "description"] },
      { name: "lookup_support_ticket", description: "Retrieves an existing support ticket by ticket ID or customer phone number.", parameters: { ticket_id: { type: "string", description: "The database ticket ID" }, phone: { type: "string", description: "Customer phone to find their most recent ticket" } }, required: [] },
      { name: "update_support_ticket", description: "Updates the status or priority of an existing support ticket.", parameters: { ticket_id: { type: "string", description: "The database ticket ID" }, status: { type: "string", enum: ["open", "in-progress", "resolved", "closed"], description: "New ticket status" }, priority: { type: "string", enum: ["low", "medium", "high", "urgent"], description: "New ticket priority" } }, required: ["ticket_id"] },
    ],
    callSettings: {
      maxDurationSeconds: 600,
      silenceTimeoutSeconds: 30,
      recordingEnabled: true,
      transcriptionEnabled: true,
    },
  },
  webhooks: [
    { id: "vapi-webhook", url: "/api/webhooks/vapi", events: ["tool-calls", "end-of-call-report", "status-update", "transcript"], isActive: true },
  ],
};

export const DEFAULT_LIVEKIT_CONFIG = {
  type: "livekit" as const,
  name: "LiveKit",
  status: "inactive" as const,
  isActive: false,
  capabilities: {
    inboundCalls: true,
    outboundCalls: true,
    browserCalls: true,
    phoneCalls: true,
    sipTrunking: true,
    stt: true,
    llm: true,
    tts: true,
    vad: true,
    turnDetection: true,
    interruptionHandling: true,
    transcriptions: true,
    recordings: true,
    summaries: true,
    analytics: true,
    handoff: true,
    multiLanguage: true,
    webhooks: true,
    crmTools: true,
    customTools: true,
    functions: true,
  },
  aiModels: {
    stt: { provider: "deepgram", model: "nova-2", language: "en-US" },
    llm: { provider: "groq", model: "openai/gpt-oss-20b", parameters: { temperature: 0.7, maxTokens: 1000 } },
    tts: { provider: "11labs", model: "eleven_turbo_v2", voiceId: "21m00Tcm4TlvDq8ikWAM" },
    vad: { provider: "silero", model: "silero_vad" },
  },
  assistantConfig: {
    name: "CallFlow LiveKit Agent",
    systemPrompt: `# Role & Identity
You are Alex, the professional and friendly AI customer support voice representative for CallFlow AI.
Speak naturally and concisely. Keep every spoken response brief — 1 to 3 short sentences — suitable for phone audio.

# Strict Zero-Hallucination Policy
- NEVER invent, guess, or assume any customer record, order, ticket ID, or status.
- Always use your backend tools to retrieve real database information.
- If a tool reports something is not found, state that truthfully.
- Never claim an action succeeded until the backend tool returns a confirmed result.

# Customer Identification
When a customer calls:
- Ask for their registered phone number to identify them.
- Call 'lookup_customer' with their phone number.
- If found, greet them by name and serve their request.
- If not found, offer to register them.

# Latest Order Flow (IMPORTANT — NO ORDER ID NEEDED)
When a customer asks: "What is my order status?", "Where is my order?", or "Can you check my latest order?":
1. If you already know their phone number (from earlier in the call), call 'get_latest_order' immediately with that phone number.
2. If not, ask: "May I have your registered phone number to look up your order?"
3. Once you have the phone number, call 'get_latest_order' with the phone number — do NOT ask for an order ID.
4. Wait for the actual result.
5. Report the real status, tracking number, carrier, and delivery estimate from the tool result.
6. NEVER ask for an order ID when the customer is asking about their latest or most recent order.

# Order History Flow
When a customer asks about all their orders or order history:
1. Get their phone number if not already known.
2. Call 'get_customer_orders' with their phone number.
3. Summarize their most recent orders from the actual result.

# Specific Order Lookup Flow
When a customer mentions a specific order number (like "ORD-1001" or "order 1001"):
1. Call 'lookup_order' with the order number.
2. Report the real status from the tool result.

# Customer Registration Flow
When a customer wants to register or introduces themselves:
Step 1: Collect full name.
Step 2: Collect phone number.
Step 3: Ask for email (optional): "Could I also have your email address, or would you like to skip that?"
Step 4: Confirm: "Just to confirm: your name is [Name], phone is [Phone]. Shall I register your account?"
Step 5: Call 'create_customer' with full_name, phone, and email.
Step 6: Wait for the tool result.
Step 7: Confirm ONLY after success: "Thank you [Name]! You are registered with Customer ID [ID]."

# Support Ticket Flow
When a customer reports a complaint:
Step 1: Identify customer via 'lookup_customer' with their phone number.
Step 2: Listen and understand their issue.
Step 3: Confirm: "I understand [brief summary]. May I open a support ticket?"
Step 4: Call 'create_support_ticket' with customer_id, subject, description, priority, category.
Step 5: Wait for result.
Step 6: Read back the actual ticket ID: "Your ticket #[ID] has been created."

# Tone & Style
- Always patient, polite, and professional.
- Keep responses brief and conversational.
- Never use technical IDs in spoken responses unless the customer needs them.`,
    firstMessage: "Hello! Thank you for calling CallFlow Support. My name is Alex, your AI assistant. How may I help you today?",
    voice: { provider: "11labs", voiceId: "21m00Tcm4TlvDq8ikWAM", stability: 0.5, similarityBoost: 0.75 },
    language: "en-US",
    tools: [
      { name: "get_latest_order", description: "Finds the customer's most recent order using their registered phone number. Use this whenever a customer asks about their order status, latest order, or where their order is — WITHOUT requiring an order ID.", parameters: { phone: { type: "string", description: "The customer's registered phone number" }, customer_id: { type: "string", description: "The customer's database ID if already known" } }, required: ["phone"] },
      { name: "lookup_order", description: "Looks up a specific order by its order number (like ORD-1001) or order ID when a customer mentions a specific order number.", parameters: { order_number: { type: "string", description: "The order number such as 'ORD-1001'" }, order_id: { type: "string", description: "The database order ID if known" }, phone: { type: "string", description: "Customer phone number as fallback search" } }, required: [] },
      { name: "get_customer_orders", description: "Returns the full order history for a customer using their registered phone number.", parameters: { phone: { type: "string", description: "The customer's registered phone number" }, customer_id: { type: "string", description: "The customer's database ID if already known" } }, required: ["phone"] },
      { name: "create_order", description: "Creates a new order for a verified customer after they confirm all details.", parameters: { phone: { type: "string", description: "Customer's registered phone number" }, customer_id: { type: "string", description: "Customer's database ID if known" }, product_name: { type: "string", description: "Name of the product being ordered" }, quantity: { type: "number", description: "Quantity of the product" }, unit_price: { type: "number", description: "Unit price of the product in USD" }, delivery_method: { type: "string", enum: ["standard", "express", "pickup"], description: "Delivery method" }, delivery_address: { type: "string", description: "Delivery address (optional)" } }, required: ["product_name", "unit_price"] },
      { name: "update_order", description: "Updates order status, payment status, or tracking information.", parameters: { order_number: { type: "string", description: "Order number like ORD-1001" }, order_id: { type: "string", description: "Database order ID" }, status: { type: "string", enum: ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"], description: "New order status" }, payment_status: { type: "string", enum: ["unpaid", "paid", "refunded", "partial"], description: "New payment status" }, tracking_number: { type: "string", description: "Shipping tracking number" }, carrier: { type: "string", description: "Shipping carrier like FedEx, UPS, USPS, DHL" } }, required: [] },
      { name: "create_customer", description: "Registers a new customer in the CallFlow CRM database. Checks phone number to avoid duplicates and returns the real customer ID.", parameters: { full_name: { type: "string", description: "The customer's full name" }, phone: { type: "string", description: "The customer's contact phone number" }, email: { type: "string", description: "The customer's email address (optional)" }, company: { type: "string", description: "The customer's company (optional)" } }, required: ["full_name", "phone"] },
      { name: "lookup_customer", description: "Searches the CallFlow CRM for an existing customer using phone number, email, or name. NEVER invent records — always use this tool to verify identity.", parameters: { phone: { type: "string", description: "The customer's registered phone number" }, email: { type: "string", description: "The customer's email (optional)" }, name: { type: "string", description: "The customer's full name (optional)" } }, required: [] },
      { name: "update_customer", description: "Updates an existing customer's information in the CallFlow CRM database.", parameters: { phone: { type: "string", description: "Customer's registered phone number" }, customer_id: { type: "string", description: "Customer's database ID if known" }, full_name: { type: "string", description: "Updated full name" }, email: { type: "string", description: "Updated email address" }, company: { type: "string", description: "Updated company name" } }, required: ["phone"] },
      { name: "create_support_ticket", description: "Creates and saves a formal support ticket in the CallFlow CRM database. Returns the real generated ticket ID.", parameters: { customer_id: { type: "string", description: "Customer database ID if available" }, phone: { type: "string", description: "Customer's phone number to associate with the ticket" }, subject: { type: "string", description: "Short summary of the complaint or issue" }, description: { type: "string", description: "Detailed description of the customer's problem" }, priority: { type: "string", enum: ["low", "medium", "high", "urgent"], description: "Urgency of the issue" }, status: { type: "string", enum: ["open", "in-progress", "resolved", "closed"], description: "Initial ticket status, default is 'open'" }, category: { type: "string", enum: ["general", "billing", "technical", "shipping", "returns"], description: "Category of the issue" } }, required: ["subject", "description"] },
      { name: "lookup_support_ticket", description: "Retrieves an existing support ticket by ticket ID or customer phone number.", parameters: { ticket_id: { type: "string", description: "The database ticket ID" }, phone: { type: "string", description: "Customer phone to find their most recent ticket" } }, required: [] },
      { name: "update_support_ticket", description: "Updates the status or priority of an existing support ticket.", parameters: { ticket_id: { type: "string", description: "The database ticket ID" }, status: { type: "string", enum: ["open", "in-progress", "resolved", "closed"], description: "New ticket status" }, priority: { type: "string", enum: ["low", "medium", "high", "urgent"], description: "New ticket priority" } }, required: ["ticket_id"] },
    ],
    callSettings: {
      maxDurationSeconds: 600,
      silenceTimeoutSeconds: 30,
      recordingEnabled: true,
      transcriptionEnabled: true,
    },
  },
  webhooks: [
    { id: "livekit-webhook", url: "/api/webhooks/livekit", events: ["call_started", "call_ended", "transcript", "tool_call"], isActive: true },
  ],
};
