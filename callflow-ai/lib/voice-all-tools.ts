// lib/voice-all-tools.ts
// Complete tool schemas for the Built-in Voice Agent across CRM, Leads, Deals, HCM, Workflows, and Knowledge Base

import { CRM_TOOLS } from "@/lib/vapi";

export const EXTENDED_VOICE_TOOLS = [
  ...CRM_TOOLS,

  // ── Leads & Sales Pipeline ───────────────────────────────────────
  {
    type: "function",
    function: {
      name: "create_lead",
      description: "Creates a new CRM sales lead with name, email, phone, company, source, and status.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Lead full name" },
          email: { type: "string", description: "Lead email address" },
          phone: { type: "string", description: "Lead phone number" },
          company: { type: "string", description: "Lead company name" },
          source: { type: "string", description: "Lead source e.g. voice, website, referral" },
          notes: { type: "string", description: "Additional notes" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_lead",
      description: "Finds a lead by lead_id, email, phone, or name/query.",
      parameters: {
        type: "object",
        properties: {
          lead_id: { type: "string", description: "Lead ID" },
          phone: { type: "string", description: "Lead phone number" },
          email: { type: "string", description: "Lead email address" },
          query: { type: "string", description: "Search text for lead name or company" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_lead",
      description: "Updates an existing lead's status, score, or notes.",
      parameters: {
        type: "object",
        properties: {
          lead_id: { type: "string", description: "Lead ID to update" },
          status: { type: "string", enum: ["new", "contacted", "qualified", "unqualified", "converted"] },
          score: { type: "number", description: "Lead score 0-100" },
          notes: { type: "string", description: "Updated notes" },
        },
        required: ["lead_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "convert_lead",
      description: "Converts a qualified lead into a CRM customer (and optional deal).",
      parameters: {
        type: "object",
        properties: {
          lead_id: { type: "string", description: "Lead ID to convert" },
          create_deal: { type: "boolean", description: "Whether to also create a deal" },
          deal_title: { type: "string", description: "Optional deal title" },
          deal_value: { type: "number", description: "Optional deal value" },
        },
        required: ["lead_id"],
      },
    },
  },

  // ── Deals, Pipelines & Activities ────────────────────────────────
  {
    type: "function",
    function: {
      name: "lookup_pipeline",
      description: "Lists sales pipelines and their stages for the organization.",
      parameters: {
        type: "object",
        properties: {
          pipeline_id: { type: "string", description: "Optional specific pipeline ID" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_deal",
      description: "Creates a new sales deal in a pipeline.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Deal title" },
          value: { type: "number", description: "Deal monetary value" },
          pipeline_id: { type: "string", description: "Pipeline ID" },
          stage_id: { type: "string", description: "Stage ID" },
          customer_id: { type: "string", description: "Linked customer ID" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_deal",
      description: "Looks up deals by deal_id, status, or search query.",
      parameters: {
        type: "object",
        properties: {
          deal_id: { type: "string", description: "Deal ID" },
          query: { type: "string", description: "Search deal title" },
          status: { type: "string", enum: ["open", "won", "lost"] },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_deal",
      description: "Updates a deal's status, stage_id, or value.",
      parameters: {
        type: "object",
        properties: {
          deal_id: { type: "string", description: "Deal ID" },
          status: { type: "string", enum: ["open", "won", "lost"] },
          stage_id: { type: "string", description: "New stage ID" },
          value: { type: "number", description: "Updated deal value" },
        },
        required: ["deal_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_activity",
      description: "Logs a CRM activity (call, email, meeting, note, task) for a customer, lead, or deal.",
      parameters: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["call", "email", "meeting", "note", "task"], description: "Activity type" },
          subject: { type: "string", description: "Activity subject" },
          description: { type: "string", description: "Activity details" },
          customer_id: { type: "string" },
          lead_id: { type: "string" },
          deal_id: { type: "string" },
        },
        required: ["type", "subject"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_activity",
      description: "Retrieves recent CRM activities for a customer, lead, or deal.",
      parameters: {
        type: "object",
        properties: {
          customer_id: { type: "string" },
          lead_id: { type: "string" },
          deal_id: { type: "string" },
        },
        required: [],
      },
    },
  },

  // ── HCM (Human Capital Management) ───────────────────────────────
  {
    type: "function",
    function: {
      name: "get_hcm_summary",
      description: "Gets an organization-wide HR summary: active employees, departments, open jobs, and pending leave requests.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_employee",
      description: "Looks up an employee by employee_id, employee_code, email, or name/query.",
      parameters: {
        type: "object",
        properties: {
          employee_id: { type: "string" },
          employee_code: { type: "string" },
          email: { type: "string" },
          query: { type: "string", description: "Employee name or search keyword" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_leave_balance",
      description: "Gets leave balances for a specific employee by employee_id.",
      parameters: {
        type: "object",
        properties: {
          employee_id: { type: "string", description: "Employee database ID" },
        },
        required: ["employee_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_leave_request",
      description: "Submits a leave request for an employee.",
      parameters: {
        type: "object",
        properties: {
          employee_id: { type: "string", description: "Employee database ID" },
          leave_type_id: { type: "string", description: "LeaveType database ID" },
          start_date: { type: "string", description: "Start date (YYYY-MM-DD)" },
          end_date: { type: "string", description: "End date (YYYY-MM-DD)" },
          days: { type: "number", description: "Number of leave days" },
          reason: { type: "string", description: "Reason for leave" },
        },
        required: ["employee_id", "leave_type_id", "start_date", "end_date", "days"],
      },
    },
  },

  // ── Automation / Workflows ───────────────────────────────────────
  {
    type: "function",
    function: {
      name: "list_workflows",
      description: "Lists available automation workflows in the organization.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "trigger_workflow",
      description: "Triggers/executes an active automation workflow by workflow_id or name.",
      parameters: {
        type: "object",
        properties: {
          workflow_id: { type: "string", description: "Workflow ID" },
          name: { type: "string", description: "Workflow name if ID is not known" },
          input: { type: "object", description: "Optional input payload for the workflow" },
        },
        required: [],
      },
    },
  },

  // ── Knowledge Base ───────────────────────────────────────────────
  {
    type: "function",
    function: {
      name: "search_knowledge_base",
      description: "Searches uploaded company documents and knowledge base articles to answer policy, FAQ, or product questions.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Question or search keywords" },
        },
        required: ["query"],
      },
    },
  },

  // ── Finance & Accounting ─────────────────────────────────────────
  {
    type: "function",
    function: {
      name: "get_finance_summary",
      description: "Gets live financial summary: revenue, expenses, net income, AR outstanding, AP outstanding, and bank balance.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_ar_invoices",
      description: "Lists customer AR invoices and their payment status.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["draft", "sent", "partially_paid", "paid", "overdue"] },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "record_expense",
      description: "Submits a business expense record for approval.",
      parameters: {
        type: "object",
        properties: {
          description: { type: "string", description: "What the expense was for" },
          amount: { type: "number", description: "Amount in dollars (e.g. 49.50)" },
        },
        required: ["description", "amount"],
      },
    },
  },
];
