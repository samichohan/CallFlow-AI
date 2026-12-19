// app/api/voice/local-agent/route.ts
// Built-in Free Voice Agent powered by Groq LLM + direct CRM tool execution (no Vapi credits required)

import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { executeTool } from "@/lib/tools";
import { ASSISTANT_SYSTEM_PROMPT } from "@/lib/vapi";
import { EXTENDED_VOICE_TOOLS } from "@/lib/voice-all-tools";

export const dynamic = "force-dynamic";

interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: any[];
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const moduleCheck = await enforceModuleAccess(tenantContext, "voice");
    if (!moduleCheck.allowed) {
      return NextResponse.json(
        { error: "MODULE_NOT_ENABLED", message: moduleCheck.reason || "Voice module is not enabled" },
        { status: 403 }
      );
    }

    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
      return NextResponse.json(
        { error: "CONFIG_ERROR", message: "GROQ_API_KEY is not configured in .env" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const history: Array<{ role: string; content: string }> = Array.isArray(body?.messages) ? body.messages : [];
    const callerContext = body?.callerContext || {};
    const hasUrduTtsVoice = Boolean(body?.hasUrduTtsVoice);
    const preferredLang = typeof body?.speechLang === "string" ? body.speechLang : "en-US";

    const callerInfo = [
      callerContext.customerName ? `Caller Name: ${callerContext.customerName}` : null,
      callerContext.customerPhone ? `Caller Phone: ${callerContext.customerPhone}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const multiModuleCapabilityPrompt = `
# Multi-Module Capabilities (Phases 1-4)
You also have real backend tools for:
- **Leads & Sales Pipeline:** create_lead, lookup_lead, update_lead, convert_lead, lookup_pipeline, create_deal, lookup_deal, update_deal, create_activity, lookup_activity.
- **HCM (HR):** get_hcm_summary, lookup_employee, get_leave_balance, create_leave_request.
- **Automation / Workflows:** list_workflows, trigger_workflow.
- **Knowledge Base:** search_knowledge_base (use this when asked about company policies, documents, or FAQs).
- **Finance & Accounting:** get_finance_summary, lookup_ar_invoices, record_expense (live double-entry accounting & expense tracking).
- **Language & Speech Output:** ${
  hasUrduTtsVoice
    ? "The user's browser supports Urdu TTS. If the user speaks Urdu, you may reply in natural Urdu or Roman Urdu."
    : "IMPORTANT: The user's browser does NOT have an Urdu-script TTS voice installed. If the user speaks Urdu or Roman Urdu (or preferredLang is ur-PK), ALWAYS reply in clear, natural Roman Urdu using Latin/English letters (e.g. 'Assalam o Alaikum, aap ka order ship ho chuka hai') — NEVER use Arabic/Urdu script (ا ب پ) so the voice synthesizer can speak it out loud!"
} (Preferred input language: ${preferredLang})
`;

    const systemContent = callerInfo
      ? `${ASSISTANT_SYSTEM_PROMPT}\n${multiModuleCapabilityPrompt}\n# Current Caller Context\n${callerInfo}`
      : `${ASSISTANT_SYSTEM_PROMPT}\n${multiModuleCapabilityPrompt}`;

    const groqMessages: ChatMessage[] = [
      { role: "system", content: systemContent },
      ...history
        .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
        .slice(-16)
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    ];

    const model = process.env.GROQ_LOCAL_MODEL || "openai/gpt-oss-120b";
    const toolEvents: Array<{ toolName: string; args: Record<string, any>; result: any }> = [];

    for (let round = 0; round < 4; round++) {
      const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: groqMessages,
          tools: EXTENDED_VOICE_TOOLS,
          tool_choice: "auto",
          temperature: 0.3,
          max_tokens: 350,
        }),
      });

      if (!groqRes.ok) {
        const errBody = await groqRes.text();
        return NextResponse.json(
          { error: "GROQ_ERROR", message: `Groq API error (${groqRes.status}): ${errBody}` },
          { status: groqRes.status === 429 ? 429 : 502 }
        );
      }

      const data = await groqRes.json();
      const choice = data?.choices?.[0]?.message;
      if (!choice) {
        return NextResponse.json({ error: "GROQ_EMPTY", message: "Empty response from Groq" }, { status: 502 });
      }

      const toolCalls = choice.tool_calls;
      if (!Array.isArray(toolCalls) || toolCalls.length === 0) {
        return NextResponse.json({
          reply: (choice.content || "").trim() || "I'm sorry, could you please repeat that?",
          toolEvents,
          model,
        });
      }

      groqMessages.push({
        role: "assistant",
        content: choice.content ?? null,
        tool_calls: toolCalls,
      });

      for (const tc of toolCalls) {
        const toolName = tc.function?.name || "unknown_tool";
        let parsedArgs: Record<string, any> = {};
        try {
          parsedArgs =
            typeof tc.function?.arguments === "string"
              ? JSON.parse(tc.function.arguments)
              : tc.function?.arguments || {};
        } catch {
          parsedArgs = {};
        }

        const safeArgs = {
          ...parsedArgs,
          organizationId: tenantContext.organizationId,
          organization_id: tenantContext.organizationId,
        };

        const result = await executeTool(toolName, safeArgs);
        toolEvents.push({ toolName, args: parsedArgs, result });

        groqMessages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      }
    }

    return NextResponse.json({
      reply: "I've checked your request. How else can I help you today?",
      toolEvents,
      model,
    });
  } catch (err: any) {
    console.error("Local voice agent error:", err);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: err?.message || "Failed to process voice turn" },
      { status: 500 }
    );
  }
}
