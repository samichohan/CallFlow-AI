--
-- PostgreSQL database dump
--

\restrict r804u7uFRhQILSMvCeQWV7MsYgEPKKySe36sfDiOM7aa5s5VvJmUVqeCdI9jhfE

-- Dumped from database version 16.16
-- Dumped by pg_dump version 16.16

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: AIAgent; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."AIAgent" (
    id text DEFAULT gen_random_uuid() NOT NULL,
    "organizationId" text NOT NULL,
    name text NOT NULL,
    description text,
    instructions text NOT NULL,
    "modelId" text NOT NULL,
    tools text[] DEFAULT ARRAY[]::text[] NOT NULL,
    "voiceConfig" jsonb,
    "isActive" boolean DEFAULT true NOT NULL,
    "isDefault" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."AIAgent" OWNER TO callflow;

--
-- Name: AIModel; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."AIModel" (
    id text DEFAULT gen_random_uuid() NOT NULL,
    "organizationId" text NOT NULL,
    name text NOT NULL,
    provider text NOT NULL,
    "modelId" text NOT NULL,
    "apiKey" text,
    "apiBaseUrl" text,
    parameters jsonb,
    "isDefault" boolean DEFAULT false NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."AIModel" OWNER TO callflow;

--
-- Name: Activity; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Activity" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    type text NOT NULL,
    subject text NOT NULL,
    description text,
    "entityType" text NOT NULL,
    "entityId" text NOT NULL,
    "userId" text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "customerId" text,
    "leadId" text,
    "dealId" text,
    "ticketId" text,
    "orderId" text
);


ALTER TABLE public."Activity" OWNER TO callflow;

--
-- Name: AdminSession; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."AdminSession" (
    id text NOT NULL,
    "adminUserId" text NOT NULL,
    token text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."AdminSession" OWNER TO callflow;

--
-- Name: AdminUser; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."AdminUser" (
    id text NOT NULL,
    email text NOT NULL,
    "passwordHash" text NOT NULL,
    role text DEFAULT 'admin'::text NOT NULL,
    name text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "lastLoginAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."AdminUser" OWNER TO callflow;

--
-- Name: AuditLog; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."AuditLog" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "userId" text,
    action text NOT NULL,
    resource text NOT NULL,
    "resourceId" text,
    "oldData" jsonb,
    "newData" jsonb,
    "ipAddress" text,
    "userAgent" text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."AuditLog" OWNER TO callflow;

--
-- Name: BillingCustomer; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."BillingCustomer" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "stripeCustomerId" text NOT NULL,
    email text NOT NULL,
    name text,
    phone text,
    address jsonb,
    "taxId" text,
    currency text DEFAULT 'USD'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."BillingCustomer" OWNER TO callflow;

--
-- Name: Call; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Call" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "vapiCallId" text,
    "customerId" text,
    "phoneNumber" text,
    "callType" text DEFAULT 'inbound'::text NOT NULL,
    status text DEFAULT 'initiated'::text NOT NULL,
    duration integer,
    transcript text,
    summary text,
    "recordingUrl" text,
    outcome text,
    "providerId" text,
    "startedAt" timestamp(3) without time zone,
    "endedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."Call" OWNER TO callflow;

--
-- Name: ConfigurationAuditLog; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."ConfigurationAuditLog" (
    id text NOT NULL,
    "providerId" text NOT NULL,
    "adminUserId" text NOT NULL,
    action text NOT NULL,
    field text,
    "oldValue" text,
    "newValue" text,
    "ipAddress" text,
    "userAgent" text,
    success boolean DEFAULT true NOT NULL,
    error text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."ConfigurationAuditLog" OWNER TO callflow;

--
-- Name: ConfigurationVersion; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."ConfigurationVersion" (
    id text NOT NULL,
    "providerId" text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    "configSnapshot" text NOT NULL,
    "changedBy" text NOT NULL,
    "changeReason" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."ConfigurationVersion" OWNER TO callflow;

--
-- Name: Customer; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Customer" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "fullName" text NOT NULL,
    phone text NOT NULL,
    email text,
    company text,
    status text DEFAULT 'active'::text NOT NULL,
    source text,
    "assignedToId" text,
    tags text[] DEFAULT ARRAY[]::text[],
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Customer" OWNER TO callflow;

--
-- Name: Deal; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Deal" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "pipelineId" text NOT NULL,
    "stageId" text NOT NULL,
    "customerId" text,
    "leadId" text,
    name text NOT NULL,
    value double precision DEFAULT 0 NOT NULL,
    probability integer DEFAULT 0 NOT NULL,
    "expectedCloseDate" timestamp(3) without time zone,
    "actualCloseDate" timestamp(3) without time zone,
    "assignedToId" text,
    "lostReason" text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Deal" OWNER TO callflow;

--
-- Name: Document; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Document" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    title text NOT NULL,
    description text,
    "fileName" text NOT NULL,
    "fileSize" integer NOT NULL,
    "mimeType" text NOT NULL,
    "s3Key" text NOT NULL,
    "s3Bucket" text NOT NULL,
    status text DEFAULT 'uploaded'::text NOT NULL,
    "processingError" text,
    "chunkCount" integer DEFAULT 0 NOT NULL,
    metadata jsonb,
    "uploadedById" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Document" OWNER TO callflow;

--
-- Name: Invitation; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Invitation" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    email text NOT NULL,
    "roleId" text NOT NULL,
    token text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    "invitedById" text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "acceptedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."Invitation" OWNER TO callflow;

--
-- Name: Invoice; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Invoice" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "billingCustomerId" text,
    "stripeInvoiceId" text,
    number text NOT NULL,
    status text NOT NULL,
    "subtotalCents" integer NOT NULL,
    "taxCents" integer DEFAULT 0 NOT NULL,
    "totalCents" integer NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    "periodStart" timestamp(3) without time zone NOT NULL,
    "periodEnd" timestamp(3) without time zone NOT NULL,
    "dueDate" timestamp(3) without time zone,
    "paidAt" timestamp(3) without time zone,
    "pdfUrl" text,
    "hostedInvoiceUrl" text,
    metadata jsonb,
    "createdById" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Invoice" OWNER TO callflow;

--
-- Name: InvoiceItem; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."InvoiceItem" (
    id text NOT NULL,
    "invoiceId" text NOT NULL,
    description text NOT NULL,
    quantity integer NOT NULL,
    "unitPriceCents" integer NOT NULL,
    "totalPriceCents" integer NOT NULL,
    metadata jsonb,
    "sortOrder" integer DEFAULT 0 NOT NULL
);


ALTER TABLE public."InvoiceItem" OWNER TO callflow;

--
-- Name: KnowledgeBase; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."KnowledgeBase" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    category text DEFAULT 'general'::text NOT NULL,
    tags text[] DEFAULT ARRAY[]::text[],
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."KnowledgeBase" OWNER TO callflow;

--
-- Name: Lead; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Lead" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "fullName" text NOT NULL,
    phone text NOT NULL,
    email text,
    company text,
    source text,
    status text DEFAULT 'new'::text NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    "assignedToId" text,
    notes text,
    metadata jsonb,
    "convertedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "customerId" text
);


ALTER TABLE public."Lead" OWNER TO callflow;

--
-- Name: Module; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Module" (
    id text NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    description text,
    "isCore" boolean DEFAULT false NOT NULL,
    "defaultEnabled" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Module" OWNER TO callflow;

--
-- Name: Order; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Order" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "customerId" text NOT NULL,
    "orderNumber" text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    "paymentStatus" text DEFAULT 'unpaid'::text NOT NULL,
    "totalAmount" double precision DEFAULT 0 NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    "deliveryAddress" text,
    "deliveryMethod" text DEFAULT 'standard'::text,
    "trackingNumber" text,
    carrier text,
    "estimatedDelivery" timestamp(3) without time zone,
    "deliveredAt" timestamp(3) without time zone,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Order" OWNER TO callflow;

--
-- Name: OrderItem; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."OrderItem" (
    id text NOT NULL,
    "orderId" text NOT NULL,
    "productName" text NOT NULL,
    sku text,
    quantity integer DEFAULT 1 NOT NULL,
    "unitPrice" double precision NOT NULL,
    "totalPrice" double precision NOT NULL
);


ALTER TABLE public."OrderItem" OWNER TO callflow;

--
-- Name: Organization; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Organization" (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    "logoUrl" text,
    timezone text DEFAULT 'UTC'::text NOT NULL,
    locale text DEFAULT 'en-US'::text NOT NULL,
    settings jsonb,
    status text DEFAULT 'active'::text NOT NULL,
    "trialEndsAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Organization" OWNER TO callflow;

--
-- Name: OrganizationMember; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."OrganizationMember" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "userId" text NOT NULL,
    "roleId" text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    "joinedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "invitedById" text,
    "invitedAt" timestamp(3) without time zone
);


ALTER TABLE public."OrganizationMember" OWNER TO callflow;

--
-- Name: Payment; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Payment" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "billingCustomerId" text,
    "stripePaymentIntentId" text,
    "stripeChargeId" text,
    "amountCents" integer NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    status text NOT NULL,
    type text NOT NULL,
    description text,
    metadata jsonb,
    "receiptUrl" text,
    "failureReason" text,
    "processedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."Payment" OWNER TO callflow;

--
-- Name: Permission; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Permission" (
    id text NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    description text,
    resource text NOT NULL,
    action text NOT NULL,
    scope text DEFAULT 'organization'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."Permission" OWNER TO callflow;

--
-- Name: Pipeline; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Pipeline" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    name text NOT NULL,
    "isDefault" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Pipeline" OWNER TO callflow;

--
-- Name: PipelineStage; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."PipelineStage" (
    id text NOT NULL,
    "pipelineId" text NOT NULL,
    name text NOT NULL,
    "order" integer NOT NULL,
    probability integer DEFAULT 0 NOT NULL,
    "isClosed" boolean DEFAULT false NOT NULL,
    "isWon" boolean DEFAULT false NOT NULL,
    color text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."PipelineStage" OWNER TO callflow;

--
-- Name: Plan; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Plan" (
    id text NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    description text,
    "monthlyPriceCents" integer NOT NULL,
    "yearlyPriceCents" integer NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "isPopular" boolean DEFAULT false NOT NULL,
    "sortOrder" integer DEFAULT 0 NOT NULL,
    features jsonb NOT NULL,
    limits jsonb NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Plan" OWNER TO callflow;

--
-- Name: PlanModule; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."PlanModule" (
    id text NOT NULL,
    "planId" text NOT NULL,
    "moduleId" text NOT NULL,
    included boolean DEFAULT true NOT NULL,
    "limit" integer
);


ALTER TABLE public."PlanModule" OWNER TO callflow;

--
-- Name: ProviderConnectionLog; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."ProviderConnectionLog" (
    id text NOT NULL,
    "providerId" text NOT NULL,
    "eventType" text NOT NULL,
    status text NOT NULL,
    message text,
    metadata text,
    "durationMs" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."ProviderConnectionLog" OWNER TO callflow;

--
-- Name: ProviderUsageLog; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."ProviderUsageLog" (
    id text NOT NULL,
    "providerId" text NOT NULL,
    "callId" text,
    direction text NOT NULL,
    "durationSeconds" integer NOT NULL,
    cost double precision,
    "inputTokens" integer,
    "outputTokens" integer,
    status text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."ProviderUsageLog" OWNER TO callflow;

--
-- Name: Role; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Role" (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    "isSystem" boolean DEFAULT false NOT NULL,
    "organizationId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Role" OWNER TO callflow;

--
-- Name: RolePermission; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."RolePermission" (
    id text NOT NULL,
    "roleId" text NOT NULL,
    "permissionId" text NOT NULL
);


ALTER TABLE public."RolePermission" OWNER TO callflow;

--
-- Name: Subscription; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Subscription" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "planId" text NOT NULL,
    "stripeCustomerId" text,
    "stripeSubscriptionId" text,
    status text DEFAULT 'trialing'::text NOT NULL,
    "currentPeriodStart" timestamp(3) without time zone NOT NULL,
    "currentPeriodEnd" timestamp(3) without time zone NOT NULL,
    "trialStart" timestamp(3) without time zone,
    "trialEnd" timestamp(3) without time zone,
    "cancelAtPeriodEnd" boolean DEFAULT false NOT NULL,
    "canceledAt" timestamp(3) without time zone,
    "endedAt" timestamp(3) without time zone,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Subscription" OWNER TO callflow;

--
-- Name: SubscriptionItem; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."SubscriptionItem" (
    id text NOT NULL,
    "subscriptionId" text NOT NULL,
    "moduleId" text NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    "priceOverride" integer
);


ALTER TABLE public."SubscriptionItem" OWNER TO callflow;

--
-- Name: SupportTicket; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."SupportTicket" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "customerId" text,
    subject text NOT NULL,
    description text NOT NULL,
    priority text DEFAULT 'medium'::text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    category text DEFAULT 'general'::text NOT NULL,
    "assignedToId" text,
    "slaDueAt" timestamp(3) without time zone,
    "resolvedAt" timestamp(3) without time zone,
    "closedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."SupportTicket" OWNER TO callflow;

--
-- Name: UsageLimit; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."UsageLimit" (
    id text NOT NULL,
    "subscriptionItemId" text NOT NULL,
    metric text NOT NULL,
    "limit" integer NOT NULL,
    action text DEFAULT 'block'::text NOT NULL,
    "overagePriceCents" integer
);


ALTER TABLE public."UsageLimit" OWNER TO callflow;

--
-- Name: UsageRecord; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."UsageRecord" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "subscriptionId" text,
    metric text NOT NULL,
    quantity integer NOT NULL,
    "periodStart" timestamp(3) without time zone NOT NULL,
    "periodEnd" timestamp(3) without time zone NOT NULL,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."UsageRecord" OWNER TO callflow;

--
-- Name: User; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."User" (
    id text NOT NULL,
    email text NOT NULL,
    "passwordHash" text NOT NULL,
    name text NOT NULL,
    "avatarUrl" text,
    phone text,
    timezone text DEFAULT 'UTC'::text NOT NULL,
    locale text DEFAULT 'en-US'::text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "emailVerified" boolean DEFAULT false NOT NULL,
    "lastLoginAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."User" OWNER TO callflow;

--
-- Name: VoiceProvider; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."VoiceProvider" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    status text DEFAULT 'inactive'::text NOT NULL,
    "isActive" boolean DEFAULT false NOT NULL,
    credentials text NOT NULL,
    capabilities text NOT NULL,
    "aiModels" text NOT NULL,
    "assistantConfig" text NOT NULL,
    webhooks text NOT NULL,
    "lastTestedAt" timestamp(3) without time zone,
    "lastError" text,
    "testResults" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."VoiceProvider" OWNER TO callflow;

--
-- Name: WebhookEvent; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."WebhookEvent" (
    id text NOT NULL,
    "organizationId" text,
    "vapiCallId" text,
    "eventType" text NOT NULL,
    payload text NOT NULL,
    processed boolean DEFAULT false NOT NULL,
    error text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."WebhookEvent" OWNER TO callflow;

--
-- Name: Workflow; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."Workflow" (
    id text DEFAULT gen_random_uuid() NOT NULL,
    "organizationId" text NOT NULL,
    name text NOT NULL,
    description text,
    "triggerType" text NOT NULL,
    "triggerConfig" jsonb NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."Workflow" OWNER TO callflow;

--
-- Name: WorkflowRun; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."WorkflowRun" (
    id text DEFAULT gen_random_uuid() NOT NULL,
    "workflowId" text NOT NULL,
    "organizationId" text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    input jsonb NOT NULL,
    output jsonb,
    error text,
    "currentStep" integer DEFAULT 0 NOT NULL,
    "startedAt" timestamp(3) without time zone,
    "completedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."WorkflowRun" OWNER TO callflow;

--
-- Name: WorkflowStep; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."WorkflowStep" (
    id text DEFAULT gen_random_uuid() NOT NULL,
    "workflowId" text NOT NULL,
    "order" integer NOT NULL,
    type text NOT NULL,
    name text NOT NULL,
    config jsonb NOT NULL,
    "retryPolicy" jsonb,
    "timeoutMs" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."WorkflowStep" OWNER TO callflow;

--
-- Name: WorkflowStepRun; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."WorkflowStepRun" (
    id text DEFAULT gen_random_uuid() NOT NULL,
    "workflowRunId" text NOT NULL,
    "stepId" text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    input jsonb,
    output jsonb,
    error text,
    "retryCount" integer DEFAULT 0 NOT NULL,
    "startedAt" timestamp(3) without time zone,
    "completedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."WorkflowStepRun" OWNER TO callflow;

--
-- Name: _OwnedOrgs; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."_OwnedOrgs" (
    "A" text NOT NULL,
    "B" text NOT NULL
);


ALTER TABLE public."_OwnedOrgs" OWNER TO callflow;

--
-- Data for Name: AIAgent; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."AIAgent" (id, "organizationId", name, description, instructions, "modelId", tools, "voiceConfig", "isActive", "isDefault", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: AIModel; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."AIModel" (id, "organizationId", name, provider, "modelId", "apiKey", "apiBaseUrl", parameters, "isDefault", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Activity; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Activity" (id, "organizationId", type, subject, description, "entityType", "entityId", "userId", metadata, "createdAt", "customerId", "leadId", "dealId", "ticketId", "orderId") FROM stdin;
\.


--
-- Data for Name: AdminSession; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."AdminSession" (id, "adminUserId", token, "expiresAt", "ipAddress", "userAgent", "createdAt") FROM stdin;
cmxebvqa6001dsray0abc123	cmxebvqa6000csray0abc123	session_token_abc123	2025-05-08 11:40:00	127.0.0.1	Mozilla/5.0	2025-04-08 11:40:00
\.


--
-- Data for Name: AdminUser; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."AdminUser" (id, email, "passwordHash", role, name, "isActive", "lastLoginAt", "createdAt", "updatedAt") FROM stdin;
cmxebvqa6000csray0abc123	superadmin@callflow.ai	$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/RK.PZvO.S	super_admin	Super Admin	t	\N	2025-04-08 11:40:00	2025-04-08 11:40:00
\.


--
-- Data for Name: AuditLog; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."AuditLog" (id, "organizationId", "userId", action, resource, "resourceId", "oldData", "newData", "ipAddress", "userAgent", metadata, "createdAt") FROM stdin;
\.


--
-- Data for Name: BillingCustomer; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."BillingCustomer" (id, "organizationId", "stripeCustomerId", email, name, phone, address, "taxId", currency, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Call; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Call" (id, "organizationId", "vapiCallId", "customerId", "phoneNumber", "callType", status, duration, transcript, summary, "recordingUrl", outcome, "providerId", "startedAt", "endedAt", "createdAt") FROM stdin;
cmwoo56ay000ztcru61ln6o3a	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	inbound	ended	245	\N	Customer asked about order status. Issue resolved.	\N	resolved	\N	2025-03-19 20:59:45	2025-03-19 21:03:50	2025-03-20 20:59:45
cmwoo56b30011tcru0f8pc05k	org_default_001	\N	cmwoo569f0001tcrud0f3ln9k	+12025550102	inbound	ended	183	\N	Billing dispute escalated to human agent.	\N	escalated	\N	2025-03-18 20:59:45	2025-03-18 21:02:48	2025-03-20 20:59:45
cmwoo56b80013tcruyf65evr6	org_default_001	\N	cmwoo569f0002tcrubuq6mko3	+12025550103	outbound	ended	95	\N	Follow-up call. Customer satisfied with resolution.	\N	resolved	\N	2025-03-18 20:59:45	2025-03-18 21:01:20	2025-03-20 20:59:45
cmwoo56be0015tcruanduq7d1	org_default_001	\N	cmwoo569f0003tcruzyjr7d64	+12025550104	inbound	missed	0	\N	\N	\N	no-answer	\N	2025-03-17 20:59:45	\N	2025-03-20 20:59:45
cmwoo56bj0017tcrugn0cfmfh	org_default_001	\N	cmwoo569f0004tcruvjhmcpt2	+12025550105	demo	ended	60	\N	Demo call completed successfully.	\N	resolved	\N	2025-03-17 20:59:45	2025-03-17 21:00:45	2025-03-20 20:59:45
cmwoo56bo0019tcruen8ykka2	org_default_001	\N	cmwoo569f0005tcruojqlj3f9	+12025550106	inbound	ended	310	\N	Technical support for account login issue.	\N	resolved	\N	2025-03-16 20:59:45	2025-03-16 21:05:05	2025-03-20 20:59:45
cmwoo56bu001btcrubwtz1pay	org_default_001	\N	cmwoo569f0006tcrutbva6h69	+12025550107	inbound	missed	0	\N	\N	\N	voicemail	\N	2025-03-15 20:59:45	\N	2025-03-20 20:59:45
cmwoo56bz001dtcruswd02cp4	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	inbound	ended	128	\N	Return request processed.	\N	resolved	\N	2025-03-14 20:59:45	2025-03-14 21:01:53	2025-03-20 20:59:45
cmwoon8r70001wualwr7gbl4r	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	demo	ended	450	\N	Demo call	\N	resolved	\N	2025-04-06 15:30:00	2025-04-06 15:37:30	2025-04-06 15:30:00
cmwoovzka0003wualxvo4uggm	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	demo	ended	174	\N	Demo call	\N	resolved	\N	2025-04-06 15:31:00	2025-04-06 15:33:54	2025-04-06 15:31:00
cmxcyddrg000aorkc8euyi5z2	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	demo	ended	267	\N	Demo call	\N	resolved	\N	2025-04-06 15:32:00	2025-04-06 15:36:27	2025-04-06 15:32:00
cmxebvqa6001tsrayz99s1b4p	org_default_001	\N	\N	\N	demo	ended	158	\N	Demo call	\N	resolved	\N	2025-04-08 11:50:00	2025-04-08 11:52:38	2025-04-08 11:50:00
cmxec23du001vsrayncr6c9jr	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	demo	ended	78	\N	Demo call	\N	resolved	\N	2025-04-08 11:51:00	2025-04-08 11:52:18	2025-04-08 11:51:00
cmxec630e0001lvpiap97imiw	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	demo	ended	131	\N	Demo call	\N	resolved	\N	2025-04-08 11:52:00	2025-04-08 11:54:11	2025-04-08 11:52:00
cmxecke300001xm6x96nafeb3	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	demo	ended	136	\N	Demo call	\N	resolved	\N	2025-04-08 11:53:00	2025-04-08 11:55:16	2025-04-08 11:53:00
cmxecum8m000axm6xw0im3b4j	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	demo	ended	428	\N	Demo call	\N	resolved	\N	2025-04-08 11:54:00	2025-04-08 11:59:48	2025-04-08 11:54:00
cmxecz8m6000cxm6xwgdeebz5	org_default_001	\N	cmwoo569f0000tcru91xoqft7	+12025550101	demo	ended	111	\N	Demo call	\N	resolved	\N	2025-04-08 11:55:00	2025-04-08 11:56:51	2025-04-08 11:55:00
\.


--
-- Data for Name: ConfigurationAuditLog; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."ConfigurationAuditLog" (id, "providerId", "adminUserId", action, field, "oldValue", "newValue", "ipAddress", "userAgent", success, error, "createdAt") FROM stdin;
cmxeahzop0017sray1abc123	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	create	\N	\N	{}	\N	\N	t	\N	2025-04-08 11:45:00
cmxeahzop0018sray2def456	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	update	credentials	{}	{"vapiPrivateKey":"***"}	\N	\N	t	\N	2025-04-08 11:46:00
cmxeahzop0019sray2def456	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	update	aiModels	{}	{"llm":"groq"}	\N	\N	t	\N	2025-04-08 11:47:00
cmxeahzop0020sray3ghi789	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	update	assistantConfig	{}	{"systemPrompt":"..."}	\N	\N	t	\N	2025-04-08 11:48:00
cmxeahzop0021sray4jkl012	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	test	\N	\N	{"connection":true}	\N	\N	t	\N	2025-04-08 11:50:00
cmxeahzop0022sray5mno345	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	activate	isActive	false	true	\N	\N	t	\N	2025-04-08 11:51:00
cmxeahzop0023sray6pqr678	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	update	credentials	{"vapiPrivateKey":"***"}	{"vapiPrivateKey":"***"}	\N	\N	t	\N	2025-04-08 11:52:00
cmxeahzop0024sray7stu901	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	update	assistantConfig	{"systemPrompt":"..."}	{"systemPrompt":"..."}	\N	\N	t	\N	2025-04-08 11:54:00
cmxeahzop0025sray1efg123	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	test	\N	\N	{"connection":true,"credentials":true}	\N	\N	t	\N	2025-04-08 11:55:00
cmxeahzop0026sray2hij456	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	rollback	version	11	10	\N	\N	t	\N	2025-04-08 11:56:00
cmxeahzop0027sray2hij456	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	update	credentials	{"vapiPrivateKey":"***"}	{"vapiPrivateKey":"***"}	\N	\N	t	\N	2025-04-08 11:57:00
cmxeahzop0028sray3klm789	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	update	aiModels	{"llm":"groq","model":"new"}	{"llm":"groq","model":"newer"}	\N	\N	t	\N	2025-04-08 11:58:00
cmxeahzop0029sray3klm789	cmxeahzop0004sray0gjw5gme	cmxebvqa6000csray0abc123	update	assistantConfig	{"systemPrompt":"..."}	{"systemPrompt":"..."}	\N	\N	t	\N	2025-04-08 11:59:00
\.


--
-- Data for Name: ConfigurationVersion; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."ConfigurationVersion" (id, "providerId", version, "configSnapshot", "changedBy", "changeReason", "createdAt") FROM stdin;
cmxeahzop0005sray1abc123	cmxeahzop0004sray0gjw5gme	1	{}	system	Initial configuration	2025-04-08 11:45:00
cmxeahzop0006sray2def456	cmxeahzop0004sray0gjw5gme	2	{}	system	Updated credentials	2025-04-08 11:46:00
cmxeahzop0007sray3ghi789	cmxeahzop0004sray0gjw5gme	3	{}	system	Updated AI models	2025-04-08 11:47:00
cmxeahzop0008sray4jkl012	cmxeahzop0004sray0gjw5gme	4	{}	system	Updated assistant config	2025-04-08 11:48:00
cmxeahzop0009sray5mno345	cmxeahzop0004sray0gjw5gme	5	{}	system	Updated webhooks	2025-04-08 11:49:00
cmxeahzop0010sray6pqr678	cmxeahzop0004sray0gjw5gme	6	{}	system	Test configuration	2025-04-08 11:50:00
cmxeahzop0011sray7stu901	cmxeahzop0004sray0gjw5gme	7	{}	system	Activated provider	2025-04-08 11:51:00
cmxeahzop0012sray8vwx234	cmxeahzop0004sray0gjw5gme	8	{}	system	Updated credentials	2025-04-08 11:52:00
cmxeahzop0013sray9yza567	cmxeahzop0004sray0gjw5gme	9	{}	system	Updated AI models	2025-04-08 11:53:00
cmxeahzop0013sray0bcd890	cmxeahzop0004sray0gjw5gme	10	{}	system	Updated assistant config	2025-04-08 11:54:00
cmxeahzop0014sray1efg123	cmxeahzop0004sray0gjw5gme	11	{}	system	Test connection	2025-04-08 11:55:00
cmxeahzop0015sray2hij456	cmxeahzop0004sray0gjw5gme	12	{}	system	Rollback to v10	2025-04-08 11:56:00
cmxeahzop0016sray3klm789	cmxeahzop0004sray0gjw5gme	13	{}	system	Re-applied v11	2025-04-08 11:57:00
\.


--
-- Data for Name: Customer; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Customer" (id, "organizationId", "fullName", phone, email, company, status, source, "assignedToId", tags, notes, "createdAt", "updatedAt") FROM stdin;
cmwoo569f0000tcru91xoqft7	org_default_001	Alice Johnson	+12025550101	alice@example.com	Acme Corp	vip	\N	\N	{}	\N	2025-03-20 20:59:45.267	2025-03-20 20:59:45.267
cmwoo569f0001tcrud0f3ln9k	org_default_001	Bob Martinez	+12025550102	bob@example.com	TechStart	active	\N	\N	{}	\N	2025-03-20 20:59:45.267	2025-03-20 20:59:45.267
cmwoo569f0002tcrubuq6mko3	org_default_001	Carol Williams	+12025550103	carol@example.com	Bright Ideas	active	\N	\N	{}	\N	2025-03-20 20:59:45.267	2025-03-20 20:59:45.267
cmwoo569f0003tcruzyjr7d64	org_default_001	David Kim	+12025550104	david@example.com	DevShop	inactive	\N	\N	{}	\N	2025-03-20 20:59:45.267	2025-03-20 20:59:45.267
cmwoo569f0004tcruvjhmcpt2	org_default_001	Emma Davis	+12025550105	emma@example.com	Creative Co	active	\N	\N	{}	\N	2025-03-20 20:59:45.267	2025-03-20 20:59:45.267
cmwoo569f0005tcruojqlj3f9	org_default_001	Frank Brown	+12025550106	frank@example.com	FastShip	vip	\N	\N	{}	\N	2025-03-20 20:59:45.267	2025-03-20 20:59:45.267
cmwoo569f0006tcrutbva6h69	org_default_001	Grace Lee	+12025550107	grace@example.com	NextLevel	active	\N	\N	{}	\N	2025-03-20 20:59:45.267	2025-03-20 20:59:45.267
cmwoo569f0007tcruotzuhj5r	org_default_001	Henry Wilson	+12025550108	henry@example.com	Solo Inc	active	\N	\N	{}	\N	2025-03-20 20:59:45.267	2025-03-20 20:59:45.267
cmxcy8taa0000orkcdym3l3tq	org_default_001	Abdul Karim	032-833-84038	\N	\N	active	\N	\N	{}	\N	2025-04-06 15:28:59.458	2025-04-06 15:29:08.162
cmxecn8zl0003xm6xotabf1pz	org_default_001	Christian Bell	03283381031	kristanbell123@gmail.com	\N	active	\N	\N	{}	\N	2025-04-08 11:53:13.793	2025-04-08 11:55:00.731
cmximb4t70001ywakm474kc9c	org_test_a	Customer A	+1000000001	a@test.com	\N	active	\N	\N	{}	\N	2026-12-11 06:41:29.369	2026-12-11 06:41:29.369
cmximb4tj0003ywaky8urp1hk	org_test_b	Customer B	+1000000002	b@test.com	\N	active	\N	\N	{}	\N	2026-12-11 06:41:29.384	2026-12-11 06:41:29.384
cmximb4yy000wywaksfof0tuc	org_crm_test	Advanced Lead	+17777777777	lead@adv.com	Adv Co	active	\N	\N	{}	\N	2026-12-11 06:41:29.579	2026-12-11 06:41:29.579
\.


--
-- Data for Name: Deal; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Deal" (id, "organizationId", "pipelineId", "stageId", "customerId", "leadId", name, value, probability, "expectedCloseDate", "actualCloseDate", "assignedToId", "lostReason", metadata, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Document; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Document" (id, "organizationId", title, description, "fileName", "fileSize", "mimeType", "s3Key", "s3Bucket", status, "processingError", "chunkCount", metadata, "uploadedById", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Invitation; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Invitation" (id, "organizationId", email, "roleId", token, status, "invitedById", "expiresAt", "acceptedAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: Invoice; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Invoice" (id, "organizationId", "billingCustomerId", "stripeInvoiceId", number, status, "subtotalCents", "taxCents", "totalCents", currency, "periodStart", "periodEnd", "dueDate", "paidAt", "pdfUrl", "hostedInvoiceUrl", metadata, "createdById", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: InvoiceItem; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."InvoiceItem" (id, "invoiceId", description, quantity, "unitPriceCents", "totalPriceCents", metadata, "sortOrder") FROM stdin;
\.


--
-- Data for Name: KnowledgeBase; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."KnowledgeBase" (id, "organizationId", title, content, category, tags, "isActive", "createdAt", "updatedAt") FROM stdin;
cmwoo56ca001ltcru7vsqy1nu	org_default_001	Return Policy	Customers can return any product within 30 days of purchase for a full refund. Items must be unused and in original packaging. To initiate a return, contact support with your order number.	policy	{returns,refund,policy}	t	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56ca001mtcrumzbisqtu	org_default_001	Shipping Information	Standard shipping takes 3-5 business days. Express shipping takes 1-2 business days. Free shipping on orders over $50. International shipping available to 50+ countries.	policy	{shipping,delivery,tracking}	t	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56ca001ntcru5x3spkuo	org_default_001	How to reset your password	Go to the login page and click 'Forgot Password'. Enter your email address and check your inbox for a reset link. The link expires in 24 hours. If you don't receive the email, check your spam folder.	faq	{password,login,account}	t	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56ca001otcrukolrt7u3	org_default_001	Billing & Payment Methods	We accept Visa, MasterCard, American Express, PayPal, and bank transfers. All transactions are secured with SSL encryption. Billing cycles are monthly or annual.	policy	{billing,payment,invoice}	t	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56ca001ptcru1uiete30	org_default_001	How to track an order	Once your order ships, you'll receive a tracking number via email. You can also track your order by logging into your account and visiting 'Order History'.	faq	{order,tracking,shipping}	t	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56ca001qtcruxi9xqv1x	org_default_001	Cancellation Policy	Subscriptions can be cancelled at any time before the next billing date. No cancellation fees apply. Access continues until the end of the paid period.	policy	{cancel,subscription,refund}	t	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56ca001rtcruvapxx4t5	org_default_001	Account Setup Guide	Create an account by clicking 'Sign Up', entering your name, email, and password. Verify your email address. Complete your profile by adding company and phone number.	instruction	{account,setup,registration}	t	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56ca001stcrutlscidb1	org_default_001	Contacting Human Support	For complex issues, the AI will escalate to a human agent. Human support is available Monday-Friday 9AM-6PM EST. You can also email support@callflowai.com or use the live chat.	faq	{support,human,contact,escalate}	t	2025-03-20 21:02:46	2025-03-20 21:02:46
\.


--
-- Data for Name: Lead; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Lead" (id, "organizationId", "fullName", phone, email, company, source, status, score, "assignedToId", notes, metadata, "convertedAt", "createdAt", "updatedAt", "customerId") FROM stdin;
\.


--
-- Data for Name: Module; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Module" (id, key, name, description, "isCore", "defaultEnabled", "createdAt", "updatedAt") FROM stdin;
mod_crm	crm	CRM	Customer Relationship Management	t	t	2026-12-09 06:53:52.49	2026-12-09 06:53:52.49
mod_voice	voice	Voice AI	AI Voice Calling & Conversation Intelligence	t	t	2026-12-09 06:53:52.49	2026-12-09 06:53:52.49
mod_knowledge	knowledge	Knowledge Base	Document Management & RAG	f	t	2026-12-09 06:53:52.49	2026-12-09 06:53:52.49
mod_automation	automation	Automation	AI Agents & Workflow Automation	f	f	2026-12-09 06:53:52.49	2026-12-09 06:53:52.49
mod_hcm	hcm	Human Capital Management	Employee Management & HR	f	f	2026-12-09 06:53:52.49	2026-12-09 06:53:52.49
mod_finance	finance	Finance & Accounting	Invoicing, Expenses & Financial Reports	f	f	2026-12-09 06:53:52.49	2026-12-09 06:53:52.49
\.


--
-- Data for Name: Order; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Order" (id, "organizationId", "customerId", "orderNumber", status, "paymentStatus", "totalAmount", currency, "deliveryAddress", "deliveryMethod", "trackingNumber", carrier, "estimatedDelivery", "deliveredAt", notes, "createdAt", "updatedAt") FROM stdin;
cmwoo569r0009tcrui7pdney9	org_default_001	cmwoo569f0000tcru91xoqft7	ORD-1001	shipped	paid	149.99	USD	\N	express	FX-987654321	FedEx	2025-03-23 20:59:45.277	\N	\N	2025-03-17 20:59:45.277	2025-03-20 20:59:45.279
cmwoo569x000dtcrunla3bow0	org_default_001	cmwoo569f0001tcrud0f3ln9k	ORD-1002	processing	paid	299	USD	\N	standard	\N	UPS	2025-03-25 20:59:45.277	\N	\N	2025-03-19 20:59:45.277	2025-03-20 20:59:45.285
cmwoo56a3000htcrutgrhy93r	org_default_001	cmwoo569f0002tcrubuq6mko3	ORD-1003	delivered	paid	59.99	USD	\N	standard	US-123456789	USPS	\N	2025-03-19 20:59:45.277	\N	2025-03-13 20:59:45.277	2025-03-20 20:59:45.291
cmwoo56aa000ltcrun4hiqvvy	org_default_001	cmwoo569f0000tcru91xoqft7	ORD-1004	delivered	paid	89.99	USD	\N	standard	FX-111222333	FedEx	\N	2025-03-10 20:59:45.277	\N	2025-03-06 20:59:45.277	2025-03-20 20:59:45.298
cmwoo56ag000otcrurk30xj4j	org_default_001	cmwoo569f0003tcruzyjr7d64	ORD-1005	cancelled	refunded	199	USD	\N	standard	\N	\N	\N	\N	\N	2025-03-15 20:59:45.277	2025-03-20 20:59:45.305
cmwoo56an000rtcru9w08ra4a	org_default_001	cmwoo569f0004tcruvjhmcpt2	ORD-1006	pending	unpaid	349.99	USD	\N	express	\N	\N	\N	\N	\N	2025-03-19 20:59:45.277	2025-03-20 20:59:45.311
cmwoo56at000vtcrus1qetk9a	org_default_001	cmwoo569f0005tcruojqlj3f9	ORD-1007	confirmed	paid	125.5	USD	\N	standard	\N	DHL	2025-03-24 20:59:45.277	\N	\N	2025-03-18 20:59:45.277	2025-03-20 20:59:45.317
cmxcyaukb0002orkch1lfh745	org_default_001	cmxcy8taa0000orkcdym3l3tq	ORD-2008	pending	unpaid	4000	USD	\N	standard	\N	\N	\N	\N	\N	2025-04-06 15:30:34.427	2025-04-06 15:30:34.427
cmxcycphn0007orkcnpq2hml9	org_default_001	cmxcy8taa0000orkcdym3l3tq	ORD-2009	confirmed	paid	70000	USD	\N	standard	\N	\N	\N	\N	\N	2025-04-06 15:32:01.164	2025-04-06 15:32:18.381
cmxecqll70005xm6xqk8g65ar	org_default_001	cmxecn8zl0003xm6xotabf1pz	ORD-2010	confirmed	paid	1000	USD	\N	standard	\N	\N	\N	\N	\N	2025-04-08 11:54:25.192	2025-04-08 11:54:25.192
cmximb4u60009ywakf7k6zj8o	org_test_a	cmximb4t70001ywakm474kc9c	ORD-A-001	pending	unpaid	100	USD	\N	standard	\N	\N	\N	\N	\N	2026-12-11 06:41:29.407	2026-12-11 06:41:29.407
cmximb4ub000bywakgqp82hgn	org_test_b	cmximb4tj0003ywaky8urp1hk	ORD-B-001	pending	unpaid	200	USD	\N	standard	\N	\N	\N	\N	\N	2026-12-11 06:41:29.411	2026-12-11 06:41:29.411
\.


--
-- Data for Name: OrderItem; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."OrderItem" (id, "orderId", "productName", sku, quantity, "unitPrice", "totalPrice") FROM stdin;
cmwoo569r000atcruix1abc123	cmwoo569r0009tcrui7pdney9	Wireless Headphones Pro	WHP-001	1	99.99	99.99
cmwoo569r000btcrbj2def456	cmwoo569r0009tcrui7pdney9	USB-C Charging Cable	UCC-005	2	25	50
cmwoo569x000etcrun3ghi789	cmwoo569x000dtcrunla3bow0	Mechanical Keyboard	MKB-200	1	199	199
cmwoo569x000ftcrjk4lmn012	cmwoo569x000dtcrunla3bow0	Mouse Pad XL	MPX-010	1	100	100
cmwoo56a3000itcrutp5qrs345	cmwoo56a3000htcrutgrhy93r	Smart Phone Case	SPC-100	1	29.99	29.99
cmwoo56a3000jtcrvx6tuv678	cmwoo56a3000htcrutgrhy93r	Screen Protector	SPR-005	2	15	30
cmwoo56aa000mtcrwb7xyz890	cmwoo56aa000ltcrun4hiqvvy	Bluetooth Speaker	BTS-300	1	89.99	89.99
cmwoo56ag000ntcrqc8rst123	cmwoo56ag000otcrurk30xj4j	Gaming Controller	GCT-401	1	199	199
cmxcyaukb0003orkcd1uvw234	cmxcyaukb0002orkch1lfh745	Smart Watch Series 5	SW-505	1	299.99	299.99
cmxcyaukb0004orkce5opq567	cmxcyaukb0002orkch1lfh745	Watch Band Leather	WBL-010	1	50	50
cmxcycphn0008orkcf9rst890	cmxcycphn0007orkcnpq2hml9	Laptop Stand	LST-200	1	75.5	75.5
cmxcycphn0009orkcg3hij012	cmxcycphn0007orkcnpq2hml9	HDMI Cable 2m	HDC-002	2	25	50
cmxecqll70006xm6xqk8ghi345	cmxecqll70005xm6xqk8g65ar	Smart Watch Series 5	SW-505	1	299.99	299.99
cmxecqll70007xm6xqk8jkl567	cmxecqll70005xm6xqk8g65ar	Watch Band Leather	WBL-010	1	50	50
\.


--
-- Data for Name: Organization; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Organization" (id, name, slug, "logoUrl", timezone, locale, settings, status, "trialEndsAt", "createdAt", "updatedAt") FROM stdin;
org_default_001	Default Organization	default-org	\N	UTC	en-US	\N	active	\N	2026-12-09 06:26:47.012	2026-12-09 06:26:47.012
org_test_a	Test Org A	test-org-a	\N	UTC	en-US	\N	active	\N	2026-12-10 04:35:42.695	2026-12-10 04:35:42.695
org_test_b	Test Org B	test-org-b	\N	UTC	en-US	\N	active	\N	2026-12-10 04:35:42.695	2026-12-10 04:35:42.695
org_crm_test	CRM Test Org	crm-test	\N	UTC	en-US	\N	active	\N	2026-12-10 04:46:16.994	2026-12-10 04:46:16.994
org_other_test	Other Test Org	other-test	\N	UTC	en-US	\N	active	\N	2026-12-10 04:46:16.994	2026-12-10 04:46:16.994
\.


--
-- Data for Name: OrganizationMember; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."OrganizationMember" (id, "organizationId", "userId", "roleId", status, "joinedAt", "invitedById", "invitedAt") FROM stdin;
om_default_owner	org_default_001	user_default_owner	role_org_owner	active	2026-12-09 06:54:34.595	\N	\N
mem_test_a	org_test_a	user_test_a	role_test_agent	active	2026-12-10 04:36:40.023	\N	\N
mem_test_b	org_test_b	user_test_b	role_test_agent	active	2026-12-10 04:36:40.023	\N	\N
\.


--
-- Data for Name: Payment; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Payment" (id, "organizationId", "billingCustomerId", "stripePaymentIntentId", "stripeChargeId", "amountCents", currency, status, type, description, metadata, "receiptUrl", "failureReason", "processedAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: Permission; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Permission" (id, key, name, description, resource, action, scope, "createdAt") FROM stdin;
perm_crm_customers_create	crm:customers:create	Create Customers	Create customer records	crm	create	organization	2026-12-09 06:53:52.468
perm_crm_customers_read	crm:customers:read	Read Customers	Read customer records	crm	read	organization	2026-12-09 06:53:52.468
perm_crm_customers_update	crm:customers:update	Update Customers	Update customer records	crm	update	organization	2026-12-09 06:53:52.468
perm_crm_customers_delete	crm:customers:delete	Delete Customers	Delete customer records	crm	delete	organization	2026-12-09 06:53:52.468
perm_crm_leads_create	crm:leads:create	Create Leads	Create lead records	crm	create	organization	2026-12-09 06:53:52.468
perm_crm_leads_read	crm:leads:read	Read Leads	Read lead records	crm	read	organization	2026-12-09 06:53:52.468
perm_crm_leads_update	crm:leads:update	Update Leads	Update lead records	crm	update	organization	2026-12-09 06:53:52.468
perm_crm_leads_delete	crm:leads:delete	Delete Leads	Delete lead records	crm	delete	organization	2026-12-09 06:53:52.468
perm_crm_deals_create	crm:deals:create	Create Deals	Create deal records	crm	create	organization	2026-12-09 06:53:52.468
perm_crm_deals_read	crm:deals:read	Read Deals	Read deal records	crm	read	organization	2026-12-09 06:53:52.468
perm_crm_deals_update	crm:deals:update	Update Deals	Update deal records	crm	update	organization	2026-12-09 06:53:52.468
perm_crm_deals_delete	crm:deals:delete	Delete Deals	Delete deal records	crm	delete	organization	2026-12-09 06:53:52.468
perm_crm_pipelines_manage	crm:pipelines:manage	Manage Pipelines	Manage sales pipelines	crm	manage	organization	2026-12-09 06:53:52.468
perm_crm_orders_create	crm:orders:create	Create Orders	Create order records	crm	create	organization	2026-12-09 06:53:52.468
perm_crm_orders_read	crm:orders:read	Read Orders	Read order records	crm	read	organization	2026-12-09 06:53:52.468
perm_crm_orders_update	crm:orders:update	Update Orders	Update order records	crm	update	organization	2026-12-09 06:53:52.468
perm_crm_tickets_create	crm:tickets:create	Create Tickets	Create support tickets	crm	create	organization	2026-12-09 06:53:52.468
perm_crm_tickets_read	crm:tickets:read	Read Tickets	Read support tickets	crm	read	organization	2026-12-09 06:53:52.468
perm_crm_tickets_update	crm:tickets:update	Update Tickets	Update support tickets	crm	update	organization	2026-12-09 06:53:52.468
perm_crm_activities_read	crm:activities:read	Read Activities	Read activity timeline	crm	read	organization	2026-12-09 06:53:52.468
perm_voice_providers_manage	voice:providers:manage	Manage Voice Providers	Manage voice provider configurations	voice	manage	organization	2026-12-09 06:53:52.468
perm_voice_assistants_manage	voice:assistants:manage	Manage Assistants	Manage AI assistant configurations	voice	manage	organization	2026-12-09 06:53:52.468
perm_voice_calls_read	voice:calls:read	Read Call History	Read voice call history	voice	read	organization	2026-12-09 06:53:52.468
perm_voice_calls_execute	voice:calls:execute	Execute Calls	Execute voice calls	voice	execute	organization	2026-12-09 06:53:52.468
perm_voice_analytics_read	voice:analytics:read	Read Voice Analytics	Read voice analytics	voice	read	organization	2026-12-09 06:53:52.468
perm_knowledge_documents_create	knowledge:documents:create	Upload Documents	Upload knowledge documents	knowledge	create	organization	2026-12-09 06:53:52.468
perm_knowledge_documents_read	knowledge:documents:read	Read Documents	Read knowledge documents	knowledge	read	organization	2026-12-09 06:53:52.468
perm_knowledge_documents_delete	knowledge:documents:delete	Delete Documents	Delete knowledge documents	knowledge	delete	organization	2026-12-09 06:53:52.468
perm_knowledge_search_execute	knowledge:search:execute	Search Knowledge Base	Search knowledge base	knowledge	execute	organization	2026-12-09 06:53:52.468
perm_settings_org_manage	settings:organization:manage	Manage Organization Settings	Manage organization settings	settings	manage	organization	2026-12-09 06:53:52.468
perm_settings_members_manage	settings:members:manage	Manage Team Members	Manage organization members	settings	manage	organization	2026-12-09 06:53:52.468
perm_settings_roles_manage	settings:roles:manage	Manage Roles	Manage organization roles	settings	manage	organization	2026-12-09 06:53:52.468
perm_settings_billing_manage	settings:billing:manage	Manage Billing	Manage organization billing	settings	manage	organization	2026-12-09 06:53:52.468
perm_platform_orgs_manage	platform:organizations:manage	Manage All Organizations	Manage all organizations	platform	manage	platform	2026-12-09 06:53:52.468
perm_platform_plans_manage	platform:plans:manage	Manage Plans	Manage subscription plans	platform	manage	platform	2026-12-09 06:53:52.468
perm_platform_users_manage	platform:users:manage	Manage Platform Users	Manage platform users	platform	manage	platform	2026-12-09 06:53:52.468
perm_platform_audit_read	platform:audit:read	Read Platform Audit Logs	Read platform audit logs	platform	read	platform	2026-12-09 06:53:52.468
\.


--
-- Data for Name: Pipeline; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Pipeline" (id, "organizationId", name, "isDefault", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: PipelineStage; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."PipelineStage" (id, "pipelineId", name, "order", probability, "isClosed", "isWon", color, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Plan; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Plan" (id, key, name, description, "monthlyPriceCents", "yearlyPriceCents", "isActive", "isPopular", "sortOrder", features, limits, "createdAt", "updatedAt") FROM stdin;
plan_starter	starter	Starter	Perfect for small teams getting started	4900	49000	t	f	1	["Up to 5 team members", "CRM with 10,000 contacts", "Voice AI (500 min/month)", "Knowledge Base (100 docs)", "Basic analytics", "Email support"]	{"agents": 1, "contacts": 10000, "documents": 100, "workflows": 5, "teamMembers": 5, "voiceMinutes": 500}	2026-12-09 06:53:52.494	2026-12-09 06:53:52.494
plan_professional	professional	Professional	For growing businesses that need more power	14900	149000	t	t	2	["Up to 25 team members", "CRM with 100,000 contacts", "Voice AI (2,500 min/month)", "Knowledge Base (1,000 docs)", "Advanced analytics & reports", "Workflow automation (50/month)", "Priority email & chat support", "Custom roles & permissions"]	{"agents": 5, "contacts": 100000, "documents": 1000, "workflows": 50, "teamMembers": 25, "voiceMinutes": 2500}	2026-12-09 06:53:52.494	2026-12-09 06:53:52.494
plan_enterprise	enterprise	Enterprise	For large organizations with advanced needs	49900	499000	t	f	3	["Unlimited team members", "Unlimited contacts", "Voice AI (10,000+ min/month)", "Unlimited Knowledge Base", "Custom analytics & dashboards", "Unlimited workflow automation", "24/7 phone & Slack support", "SSO & advanced security", "Dedicated success manager", "Custom SLA", "On-premise deployment option"]	{"agents": -1, "contacts": -1, "documents": -1, "workflows": -1, "teamMembers": -1, "voiceMinutes": 10000}	2026-12-09 06:53:52.494	2026-12-09 06:53:52.494
\.


--
-- Data for Name: PlanModule; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."PlanModule" (id, "planId", "moduleId", included, "limit") FROM stdin;
64756348-a7fd-4a7f-a8fc-648c8cc345e6	plan_starter	mod_crm	t	\N
50eb44f1-f560-4c41-b8b1-1357931076ae	plan_professional	mod_crm	t	\N
77889945-e0cb-4dc2-84a2-bb6816020993	plan_enterprise	mod_crm	t	\N
181438fd-b424-466e-b9ba-9c3a91c4430c	plan_starter	mod_voice	t	\N
f25f9e40-6014-4984-8d0c-4b7a275baffc	plan_professional	mod_voice	t	\N
ec53750f-73a6-478c-bc8f-44ae1c2aafb7	plan_enterprise	mod_voice	t	\N
12004fa1-57a9-40fa-894a-5af92136f2fd	plan_starter	mod_knowledge	t	\N
10a0aca7-ebae-4c52-90ab-4e3f621b069b	plan_professional	mod_knowledge	t	\N
b58fad25-1d74-4f82-8e05-89222d0bb832	plan_enterprise	mod_knowledge	t	\N
a9dd0a94-a7ab-497e-969e-4f52dabea6b3	plan_professional	mod_automation	t	\N
b82ffd73-2829-48c6-baf8-d7ed3c3c2238	plan_enterprise	mod_automation	t	\N
d1013472-910d-4d23-aae0-9658bd6aba3b	plan_enterprise	mod_hcm	t	\N
9d20935e-d92e-4ff0-bbc7-fb5b5696f9d4	plan_enterprise	mod_finance	t	\N
\.


--
-- Data for Name: ProviderConnectionLog; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."ProviderConnectionLog" (id, "providerId", "eventType", status, message, metadata, "durationMs", "createdAt") FROM stdin;
\.


--
-- Data for Name: ProviderUsageLog; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."ProviderUsageLog" (id, "providerId", "callId", direction, "durationSeconds", cost, "inputTokens", "outputTokens", status, "createdAt") FROM stdin;
\.


--
-- Data for Name: Role; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Role" (id, name, description, "isSystem", "organizationId", "createdAt", "updatedAt") FROM stdin;
role_super_admin	super_admin	Platform super administrator with full access	t	\N	2026-12-09 06:53:52.478	2026-12-09 06:53:52.478
role_platform_admin	admin	Platform administrator	t	\N	2026-12-09 06:53:52.478	2026-12-09 06:53:52.478
role_org_owner	owner	Organization owner with full access	t	\N	2026-12-09 06:53:52.478	2026-12-09 06:53:52.478
role_org_admin	admin	Organization administrator	t	\N	2026-12-09 06:53:52.478	2026-12-09 06:53:52.478
role_org_manager	manager	Team manager with limited admin access	t	\N	2026-12-09 06:53:52.478	2026-12-09 06:53:52.478
role_org_agent	agent	Support/sales agent with CRM access	t	\N	2026-12-09 06:53:52.478	2026-12-09 06:53:52.478
role_org_employee	employee	Regular employee with limited access	t	\N	2026-12-09 06:53:52.478	2026-12-09 06:53:52.478
role_test_agent	agent	Test agent role	f	\N	2026-12-10 04:36:19.806	2026-12-10 04:36:19.806
\.


--
-- Data for Name: RolePermission; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."RolePermission" (id, "roleId", "permissionId") FROM stdin;
e9794b62-c4ac-435e-83fa-f8c35328ef41	role_super_admin	perm_crm_customers_create
06baf1ce-89ed-4b15-b312-81131e9607c4	role_super_admin	perm_crm_customers_read
7c3f667c-eb3b-48aa-b903-faf442609b90	role_super_admin	perm_crm_customers_update
bfbf4112-cfe6-44b2-86fe-ec88c0fd5e93	role_super_admin	perm_crm_customers_delete
40180d25-9e3b-4e6d-ae65-997dd31e3f2c	role_super_admin	perm_crm_leads_create
8c47c59c-f215-420d-957c-359295e2a577	role_super_admin	perm_crm_leads_read
bf08ecc7-a4af-4edc-ad41-43e84abf7211	role_super_admin	perm_crm_leads_update
bddc6586-f59c-45be-b43b-8e26a655a006	role_super_admin	perm_crm_leads_delete
e6070c8c-34e9-4ae8-bdef-2524cb89f35b	role_super_admin	perm_crm_deals_create
17034c26-0795-41fc-9715-092f0475bc6a	role_super_admin	perm_crm_deals_read
53067333-1ada-47ae-aeb1-3b4b7272be18	role_super_admin	perm_crm_deals_update
a1c340ee-8c93-4f8e-b45f-03330c8404b8	role_super_admin	perm_crm_deals_delete
61e95379-7cb9-4977-a4b4-581bb4827d86	role_super_admin	perm_crm_pipelines_manage
85429c84-06a9-458c-a96a-2b0023c86be1	role_super_admin	perm_crm_orders_create
a5627940-f9df-464c-b538-57fb1e0b218a	role_super_admin	perm_crm_orders_read
6c3ef245-d254-4c94-9eed-a38cdc3de0b2	role_super_admin	perm_crm_orders_update
374f77d7-ad09-4b30-8fd1-8c36e91431a8	role_super_admin	perm_crm_tickets_create
5b1d5d30-da33-46bc-bd9e-56f5601179da	role_super_admin	perm_crm_tickets_read
a2b29034-adfd-43f2-bc97-e86feec62439	role_super_admin	perm_crm_tickets_update
8c09533f-a9ca-4646-8904-58466baec228	role_super_admin	perm_crm_activities_read
d05c64ff-d8d4-4a7d-87cc-343e5091ac14	role_super_admin	perm_voice_providers_manage
8b1f86b7-789b-449f-a711-23e4fb74a0fe	role_super_admin	perm_voice_assistants_manage
142bc191-d354-4caf-924e-73f0444b57da	role_super_admin	perm_voice_calls_read
bf576014-105c-47a9-89da-c8a84ef179d0	role_super_admin	perm_voice_calls_execute
f1866e06-efe7-4a9c-8cc9-f855550889c4	role_super_admin	perm_voice_analytics_read
27629744-b880-453c-ba77-7ede1ec978d5	role_super_admin	perm_knowledge_documents_create
59d508df-f275-4b8b-a182-3d3d53d91a17	role_super_admin	perm_knowledge_documents_read
358efd05-4466-4a4b-ba98-744d26f97de2	role_super_admin	perm_knowledge_documents_delete
d56de510-f04c-4b25-b5d3-b85305eb0f39	role_super_admin	perm_knowledge_search_execute
1792b038-6e54-4e4d-9010-3c5e0cfd03b8	role_super_admin	perm_settings_org_manage
122cef08-11df-4d77-8d06-60eb131ef10c	role_super_admin	perm_settings_members_manage
9481f1f3-bbe6-49b4-8684-c8d1aa52fb8a	role_super_admin	perm_settings_roles_manage
aa09f573-5fa4-42e9-8684-95ffd9749801	role_super_admin	perm_settings_billing_manage
0146a90e-c073-42a9-a1f9-89dd51e91a1c	role_super_admin	perm_platform_orgs_manage
6677f5d4-8dc7-48ee-9092-9d4890aa27ba	role_super_admin	perm_platform_plans_manage
cd608db1-6bd5-4095-9e8f-88c1e84b9960	role_super_admin	perm_platform_users_manage
1eff9b63-e743-4f3a-84e2-de7aa02fb4c2	role_super_admin	perm_platform_audit_read
63f2f5d7-bc7c-4852-a3a2-168b82582357	role_platform_admin	perm_crm_customers_create
8bcc1d82-96f4-422b-aa39-2283e7473216	role_platform_admin	perm_crm_customers_read
35a6165a-a23c-4567-9e12-93ef6b4cd71c	role_platform_admin	perm_crm_customers_update
2bf54eb3-fedc-4a35-8572-e454948f5c1b	role_platform_admin	perm_crm_customers_delete
4b5ad2d9-dc78-4c35-9baa-f985bf87de0f	role_platform_admin	perm_crm_leads_create
99160a64-c06c-41ad-a2f3-f9137c0dd71b	role_platform_admin	perm_crm_leads_read
9e90ccbc-6804-4b78-a474-4a62b9700bbc	role_platform_admin	perm_crm_leads_update
4c9afab6-c26a-4300-9338-14673c5abebb	role_platform_admin	perm_crm_leads_delete
4867c95d-881c-4177-9baa-e60edcb5550d	role_platform_admin	perm_crm_deals_create
2ef7606d-8c52-408f-a8bf-632a50e5b5ef	role_platform_admin	perm_crm_deals_read
cfab799b-e338-438a-bb82-8eb19a8282d2	role_platform_admin	perm_crm_deals_update
303fd21e-c089-45f2-bdad-fad881e131c8	role_platform_admin	perm_crm_deals_delete
05d58360-d2f4-4016-ab28-8a411df9150f	role_platform_admin	perm_crm_pipelines_manage
4e35ad7e-3f46-4143-bb60-6a52fd7a10a0	role_platform_admin	perm_crm_orders_create
8847b12a-837d-4571-9b22-f6387da5546e	role_platform_admin	perm_crm_orders_read
619c9654-5c3e-445a-8e75-744e9ec1d119	role_platform_admin	perm_crm_orders_update
59afdc9a-deba-4713-b1b5-d44fa0ab5a3f	role_platform_admin	perm_crm_tickets_create
277cf1d8-497e-4648-a7ff-d2a085cc1188	role_platform_admin	perm_crm_tickets_read
52a8eea5-efbf-4bb8-b4c9-915d16b0ffab	role_platform_admin	perm_crm_tickets_update
10aa66e2-04a9-416b-b4ab-5b4e3305762a	role_platform_admin	perm_crm_activities_read
427132d2-983e-4764-a12b-301113dc8cbf	role_platform_admin	perm_voice_providers_manage
38d6b462-1017-4612-8075-a4b3a88dbef4	role_platform_admin	perm_voice_assistants_manage
9f2e8c71-46e4-4d18-8b8c-771a6bbeb885	role_platform_admin	perm_voice_calls_read
3a9da943-f532-4817-afa4-03f4b4bebae6	role_platform_admin	perm_voice_calls_execute
938a26ba-5569-477b-803b-ceadbd2e55b7	role_platform_admin	perm_voice_analytics_read
6515ec50-e02f-46ff-abda-80896ae8175a	role_platform_admin	perm_knowledge_documents_create
dac11d0e-b4f9-4754-bd2d-3b5b3ec13485	role_platform_admin	perm_knowledge_documents_read
84f9f135-39dc-4866-9cfe-9ea20015522c	role_platform_admin	perm_knowledge_documents_delete
b90acf21-9707-4746-83ed-271cf8dc9aa7	role_platform_admin	perm_knowledge_search_execute
df1051c1-186d-49ee-9e90-8addb6467559	role_platform_admin	perm_settings_org_manage
aed21706-5405-4437-b9a9-d2d388dd4e8f	role_platform_admin	perm_settings_members_manage
72c61f36-af31-4c68-95e7-0eafdcf8783d	role_platform_admin	perm_settings_roles_manage
082f8ad8-ddad-4db7-bd56-c5e4c72c64a6	role_platform_admin	perm_settings_billing_manage
a0817bfc-00e1-4c68-acdf-0cf93420af13	role_platform_admin	perm_platform_orgs_manage
8d255613-c1cd-46c7-a20b-65bc6e5d2b32	role_platform_admin	perm_platform_plans_manage
2a481008-1da0-4695-ae87-8c83d388cff3	role_platform_admin	perm_platform_users_manage
2057eeb3-c13c-4d31-9cd8-dd916c482a02	role_platform_admin	perm_platform_audit_read
0d5d73ea-0bfe-49eb-b011-3b84388c082b	role_org_owner	perm_crm_customers_create
b6ef7aff-4b14-419b-bace-12cd0a86ec49	role_org_owner	perm_crm_customers_read
e7531195-1043-4b92-bd9d-a4ea3bcd3279	role_org_owner	perm_crm_customers_update
4a185f07-423b-42d4-b281-f87cd3ec5b4c	role_org_owner	perm_crm_customers_delete
4168196c-56fd-4fcb-9fe3-db2867674252	role_org_owner	perm_crm_leads_create
8a6db1e8-ee12-4eef-a5b6-23c149e69b6a	role_org_owner	perm_crm_leads_read
f33848b8-8352-4ade-8e6f-987e292bedff	role_org_owner	perm_crm_leads_update
9ebadacd-3524-4ae0-823e-e6cce0bd7140	role_org_owner	perm_crm_leads_delete
63b65977-440a-4fcc-a952-c7cce187eb3d	role_org_owner	perm_crm_deals_create
c6e25fd9-b2a3-41ff-9c68-214fbbf9bc06	role_org_owner	perm_crm_deals_read
7f020ef1-de0f-44a2-a3a0-17441d927101	role_org_owner	perm_crm_deals_update
fd662966-11a9-4fa4-b9fa-9895aaaef022	role_org_owner	perm_crm_deals_delete
e5c75218-e99e-4a40-879a-ee7d0c2841be	role_org_owner	perm_crm_pipelines_manage
bbab64f7-2038-43b0-80f2-3a00ef9fcdaa	role_org_owner	perm_crm_orders_create
064fec92-df18-449d-8c94-b73a829b19f4	role_org_owner	perm_crm_orders_read
b99acc82-cdb1-4d3b-953a-985b077fdbc9	role_org_owner	perm_crm_orders_update
4fb51e9e-b381-4854-bccd-39cb7c74ca07	role_org_owner	perm_crm_tickets_create
955a402a-80f5-4dc8-a138-c7b6ce31e75c	role_org_owner	perm_crm_tickets_read
8676faf4-91c3-4b03-a29e-90accf9e7a48	role_org_owner	perm_crm_tickets_update
0937bc0b-3b4a-464d-866b-cf9293526dce	role_org_owner	perm_crm_activities_read
e38ee60f-24c6-44dd-b5ea-3c0977e25937	role_org_owner	perm_voice_providers_manage
0e09c425-2233-4905-b242-3a01d2b7654d	role_org_owner	perm_voice_assistants_manage
e658cd7b-3631-4e15-b595-3b2b5770633b	role_org_owner	perm_voice_calls_read
7f2f5a0e-0d1d-4036-ab23-efcc80e572e2	role_org_owner	perm_voice_calls_execute
e0b1d7ae-4f1a-48c1-b067-da9d91b78305	role_org_owner	perm_voice_analytics_read
3c451a05-56fb-40ee-a101-e66f183936a0	role_org_owner	perm_knowledge_documents_create
9f08afa2-86ed-4ad7-9708-e01b80700e4a	role_org_owner	perm_knowledge_documents_read
74297876-7915-4448-a547-70e368a3c476	role_org_owner	perm_knowledge_documents_delete
1fbe63a6-8a40-49df-b0b9-de3267d445f4	role_org_owner	perm_knowledge_search_execute
20994477-9de3-4f13-b6ac-f207f9290a38	role_org_owner	perm_settings_org_manage
3e7d925e-ed3a-40fe-8312-e6fc2e41bc65	role_org_owner	perm_settings_members_manage
2806ea77-133e-475c-9711-fd7eeb040649	role_org_owner	perm_settings_roles_manage
d44770b0-2ac5-45f6-9959-6c5b504d5577	role_org_owner	perm_settings_billing_manage
7179214c-a4fe-4f7b-8702-7f0a25d2157d	role_org_admin	perm_crm_customers_create
6dc3a925-2258-445e-87f4-d74139400439	role_org_admin	perm_crm_customers_read
bcc9d16c-c18c-4654-a89f-882d21dc1fc6	role_org_admin	perm_crm_customers_update
ea65bf6d-3b6c-4d08-8130-7c778149ea80	role_org_admin	perm_crm_customers_delete
3fbbb49c-3508-4d0b-b66e-aab5ceacdaf0	role_org_admin	perm_crm_leads_create
f5049828-65ce-4a4d-9937-f2aa8c7aee65	role_org_admin	perm_crm_leads_read
bd80fdd6-5f7e-451a-9ccf-f273764b2f48	role_org_admin	perm_crm_leads_update
3c4dedf1-4c8a-49e4-bc3c-5ec4b2204f0d	role_org_admin	perm_crm_leads_delete
cc2aa340-1f8d-4053-84ac-1437e9b32e70	role_org_admin	perm_crm_deals_create
3350dd7a-01d5-47a3-8dd7-cdadb3018869	role_org_admin	perm_crm_deals_read
32d82158-3be2-4422-9e8c-3ba88358fc50	role_org_admin	perm_crm_deals_update
08f38b16-3ff0-4fd8-998f-1294f4fab3d5	role_org_admin	perm_crm_deals_delete
eb70f7f4-9a59-4278-a948-378930122ef1	role_org_admin	perm_crm_pipelines_manage
32b492ca-b2c4-4ef3-ae11-9478a25aa29f	role_org_admin	perm_crm_orders_create
a6842364-64b5-4746-8e01-9d45ca536ad7	role_org_admin	perm_crm_orders_read
94f992f1-9a6a-4ad7-bd6f-58cb38003caf	role_org_admin	perm_crm_orders_update
e76b8391-34d9-4b4f-9a80-58b80487ab90	role_org_admin	perm_crm_tickets_create
42375f3d-fc18-4013-b8d7-eaf552308408	role_org_admin	perm_crm_tickets_read
2e083d02-f5e3-4f94-91ce-32336f19a7a9	role_org_admin	perm_crm_tickets_update
489dcffc-625b-4dd8-be4d-7d4a110e1353	role_org_admin	perm_crm_activities_read
c98bc8d4-e713-4b93-a069-6d79e8fdd5cf	role_org_admin	perm_voice_providers_manage
5d2d1328-301f-4bbd-8e52-650ff0eb1e0a	role_org_admin	perm_voice_assistants_manage
1e57e681-f500-4ebf-bf9c-e748466837f9	role_org_admin	perm_voice_calls_read
c14571f7-d2ee-4d14-b854-4c8ca3b2094a	role_org_admin	perm_voice_calls_execute
9c93004f-d9d9-4053-ba76-041388c4b030	role_org_admin	perm_voice_analytics_read
4999908c-19ac-4d5e-8d69-a75fcc1db1c6	role_org_admin	perm_knowledge_documents_create
85dd48c7-9c04-4444-9d65-bab0502c3a35	role_org_admin	perm_knowledge_documents_read
58d7f0d0-23d9-4736-a1fc-e993a15fe0c5	role_org_admin	perm_knowledge_documents_delete
3d23157f-ee4b-4ba7-993a-ebdb03ead7fb	role_org_admin	perm_knowledge_search_execute
09705fba-dcf6-406b-ad70-ccf5d40690f0	role_org_admin	perm_settings_org_manage
068a1917-d29a-4bab-a9e9-1febb5c4c6ad	role_org_admin	perm_settings_members_manage
b10e92c7-1b45-4c3e-9ff5-79b154e2a5b1	role_org_admin	perm_settings_roles_manage
986d2b1d-f2ff-4164-93be-6789faac496e	role_org_admin	perm_settings_billing_manage
165c13be-e60f-4ecc-a508-e22f2abc8f24	role_org_manager	perm_crm_customers_create
f36882b9-3654-42dd-97ec-2926f46f0601	role_org_manager	perm_crm_customers_read
955151f3-bce5-4ca3-9988-4427153538ec	role_org_manager	perm_crm_customers_update
1fed421f-43f3-4443-adec-8f468d738ebf	role_org_manager	perm_crm_leads_create
96fd97bb-5c9c-46fc-9d59-36fb3de9d740	role_org_manager	perm_crm_leads_read
ea417df6-5ce7-46e7-b0ec-5cfc6460ed66	role_org_manager	perm_crm_leads_update
245d85d1-9d91-4cf2-b7ef-ef873b2b9f32	role_org_manager	perm_crm_deals_create
3b1e8304-fc70-4312-9d3e-bfe99ebf5285	role_org_manager	perm_crm_deals_read
770becab-a05a-4be9-ac38-6a6664229224	role_org_manager	perm_crm_deals_update
96702683-658a-4bc4-8567-c5b2b650fa25	role_org_manager	perm_crm_orders_create
234abd58-7261-431a-a7ae-75d46752eacc	role_org_manager	perm_crm_orders_read
c439850a-07b1-4434-9ca9-b11cb2a1e8cc	role_org_manager	perm_crm_orders_update
3777fc8b-fba5-4eed-af97-fb9d4d4d42c0	role_org_manager	perm_crm_tickets_create
d59aaa0c-5bc2-4517-adee-8a1db3df6d48	role_org_manager	perm_crm_tickets_read
f04d5ae0-93b6-40a1-ae25-dda612933b5a	role_org_manager	perm_crm_tickets_update
d22602fe-a1ef-4e2c-ac9d-55fbaa01efe5	role_org_manager	perm_crm_activities_read
98a207a2-205a-401b-916a-97d070214058	role_org_manager	perm_voice_calls_read
0f7de63f-2a0b-48bd-b4c5-22b3c4154383	role_org_manager	perm_voice_analytics_read
13c7b497-9ca0-4fd8-90c3-89827beff7af	role_org_manager	perm_knowledge_documents_create
7fdf873f-ee43-45a8-a2c5-5a0421f585e9	role_org_manager	perm_knowledge_documents_read
6448b00e-0cda-4504-a6f2-8da14e2abaca	role_org_agent	perm_crm_customers_create
1d113676-6229-4c5a-a0a2-5088daf033b5	role_org_agent	perm_crm_customers_read
0d41a725-2126-4d85-b496-66fd6789355e	role_org_agent	perm_crm_customers_update
a79082bc-eff5-4b8d-92c2-fdfbd4ea9820	role_org_agent	perm_crm_leads_create
8ce10581-700a-4b19-b594-8b490a6515ca	role_org_agent	perm_crm_leads_read
30c68cc9-c8bd-410c-a263-f633e877e04e	role_org_agent	perm_crm_leads_update
50d42bfb-b704-4881-bfe1-1739468c1d11	role_org_agent	perm_crm_deals_create
923ea09b-7533-4afb-83b8-2e6711c30a56	role_org_agent	perm_crm_deals_read
fecea6ef-9e79-41ae-995d-3af8e9f9f4c9	role_org_agent	perm_crm_deals_update
80720fec-c6f0-4463-99a6-a0dcc7824540	role_org_agent	perm_crm_orders_create
8a6e5cc0-13f2-45e7-9130-73db0ac5bd95	role_org_agent	perm_crm_orders_read
665b6428-8761-462c-af7b-e40dbe109fef	role_org_agent	perm_crm_orders_update
15086da0-b032-4074-a3d9-555c426c30be	role_org_agent	perm_crm_tickets_create
301f6bba-39a2-4215-84f6-2c3cdf37ee6b	role_org_agent	perm_crm_tickets_read
68d51ce0-00e3-4c13-bd6c-a17a006e9f25	role_org_agent	perm_crm_tickets_update
c8ffe717-98c4-4578-af5f-ad8c93f2d6a3	role_org_agent	perm_crm_activities_read
b2e678c7-8a07-4fb2-ba7e-7e53d02bc99b	role_org_employee	perm_crm_customers_read
c74cba50-653f-416b-8520-e56fba5a332f	role_org_employee	perm_crm_leads_read
8cea3ce4-fce2-4cdd-921f-cd00918bc2b3	role_org_employee	perm_crm_deals_read
7dffcb62-689e-42c8-883e-ee0f7dc3930e	role_org_employee	perm_crm_orders_read
f3ef824e-767a-4eac-8583-5853699b0f50	role_org_employee	perm_crm_tickets_read
4270f2fe-32ac-4ba7-83ae-2831c4995c78	role_org_employee	perm_crm_activities_read
d4f71aac-a583-4907-9991-bc667bf083f4	role_test_agent	perm_crm_customers_create
d373ebfa-69a2-480a-94c7-19e57d1bf05a	role_test_agent	perm_crm_customers_read
dd08e91e-3bc0-4d0b-a409-8833a1b2b279	role_test_agent	perm_crm_customers_update
65bc92bd-8a82-4213-beae-f603e703d55c	role_test_agent	perm_crm_orders_create
8a8645af-ab8a-49c2-915e-8e94389558de	role_test_agent	perm_crm_orders_read
26c4c272-3754-4981-8b6b-5b95c2da702f	role_test_agent	perm_crm_orders_update
beef403e-caca-423a-bf93-d87d9ce148b2	role_test_agent	perm_crm_tickets_create
aa1dc589-45ad-4917-a18c-cacb3ecbf0d4	role_test_agent	perm_crm_tickets_read
2c7d7321-20d7-44b6-b586-60648c3dbca4	role_test_agent	perm_crm_tickets_update
7a89d14b-79c1-4f5e-b371-d187ecabad82	role_test_agent	perm_voice_calls_read
\.


--
-- Data for Name: Subscription; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Subscription" (id, "organizationId", "planId", "stripeCustomerId", "stripeSubscriptionId", status, "currentPeriodStart", "currentPeriodEnd", "trialStart", "trialEnd", "cancelAtPeriodEnd", "canceledAt", "endedAt", metadata, "createdAt", "updatedAt") FROM stdin;
sub_default_starter	org_default_001	plan_starter	\N	\N	active	2026-12-09 06:55:28.63	2027-12-09 06:55:28.63	2026-12-09 06:55:28.63	2027-01-08 06:55:28.63	f	\N	\N	\N	2026-12-09 06:55:28.63	2026-12-09 06:55:28.63
\.


--
-- Data for Name: SubscriptionItem; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."SubscriptionItem" (id, "subscriptionId", "moduleId", quantity, "priceOverride") FROM stdin;
\.


--
-- Data for Name: SupportTicket; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."SupportTicket" (id, "organizationId", "customerId", subject, description, priority, status, category, "assignedToId", "slaDueAt", "resolvedAt", "closedAt", "createdAt", "updatedAt") FROM stdin;
cmwoo56c6001etcrueaiyarii	org_default_001	cmwoo569f0000tcru91xoqft7	Order ORD-1001 not delivered on time	My order ORD-1001 was supposed to arrive 3 days ago but hasn't.	high	in-progress	shipping	\N	\N	\N	\N	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56c6001ftcruug5a4u4p	org_default_001	cmwoo569f0001tcrud0f3ln9k	Wrong charge on invoice	I was charged twice for my subscription.	urgent	open	billing	\N	\N	\N	\N	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56c6001gtcru3nz0rbhy	org_default_001	cmwoo569f0002tcrubuq6mko3	Password reset not working	The reset email never arrives.	medium	resolved	technical	\N	\N	\N	\N	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56c6001htcru2nz0nrt4	org_default_001	cmwoo569f0003tcruzyjr7d64	Product damaged on arrival	The packaging was torn and the product is broken.	high	open	shipping	\N	\N	\N	\N	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56c6001itcru6mzutv1f	org_default_001	cmwoo569f0004tcruvjhmcpt2	Refund request for ORD-1006	I'd like to return my purchase and get a refund.	medium	in-progress	returns	\N	\N	\N	\N	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56c6001jtcru9dbygm4r	org_default_001	cmwoo569f0005tcruojqlj3f9	Cannot access account	Account locked after too many login attempts.	high	resolved	technical	\N	\N	\N	\N	2025-03-20 21:02:46	2025-03-20 21:02:46
cmwoo56c6001ktcrudio4a6br	org_default_001	cmwoo569f0006tcrutbva6h69	General inquiry	What are your business hours?	low	closed	general	\N	\N	\N	\N	2025-03-20 21:02:46	2025-03-20 21:02:46
cmxcybg0l0005orkcpdcswng1	org_default_001	cmxcy8taa0000orkcdym3l3tq	Order not arrived	My order ORD-2008 has not arrived yet.	medium	closed	shipping	\N	\N	\N	\N	2025-04-06 15:35:00	2025-04-06 15:35:00
cmxecshw00008xm6xqzl5dp8q	org_default_001	cmxecn8zl0003xm6xotabf1pz	Refund request for order ORD-2010	I want a refund for ORD-2010.	medium	open	returns	\N	\N	\N	\N	2025-04-08 11:55:00	2025-04-08 11:55:00
cmximb4tw0005ywak07jmj0nl	org_test_a	cmximb4t70001ywakm474kc9c	Ticket A	Desc A	medium	open	general	\N	\N	\N	\N	2026-12-11 06:41:29.396	2026-12-11 06:41:29.396
cmximb4tz0007ywakilqcjxlo	org_test_b	cmximb4tj0003ywaky8urp1hk	Ticket B	Desc B	medium	open	general	\N	\N	\N	\N	2026-12-11 06:41:29.4	2026-12-11 06:41:29.4
\.


--
-- Data for Name: UsageLimit; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."UsageLimit" (id, "subscriptionItemId", metric, "limit", action, "overagePriceCents") FROM stdin;
\.


--
-- Data for Name: UsageRecord; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."UsageRecord" (id, "organizationId", "subscriptionId", metric, quantity, "periodStart", "periodEnd", metadata, "createdAt") FROM stdin;
\.


--
-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."User" (id, email, "passwordHash", name, "avatarUrl", phone, timezone, locale, "isActive", "emailVerified", "lastLoginAt", "createdAt", "updatedAt") FROM stdin;
user_default_owner	owner@default-org.com	$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/RK.PZvO.S	Default Organization Owner	\N	\N	UTC	en-US	t	t	\N	2026-12-09 06:53:52.499	2026-12-09 06:53:52.499
user_test_a	test_a@test.org	$2b$12$dummyhash	Test User A	\N	\N	UTC	en-US	t	f	\N	2026-12-10 04:36:12.137	2026-12-10 04:36:12.137
user_test_b	test_b@test.org	$2b$12$dummyhash	Test User B	\N	\N	UTC	en-US	t	f	\N	2026-12-10 04:36:12.137	2026-12-10 04:36:12.137
\.


--
-- Data for Name: VoiceProvider; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."VoiceProvider" (id, "organizationId", name, type, status, "isActive", credentials, capabilities, "aiModels", "assistantConfig", webhooks, "lastTestedAt", "lastError", "testResults", "createdAt", "updatedAt") FROM stdin;
cmxeahzop0004sray0gjw5gme	org_default_001	vapi	vapi	active	t	{}	{}	{}	{}	{}	\N	\N	\N	2025-04-08 11:45:00	2025-04-08 11:45:00
\.


--
-- Data for Name: WebhookEvent; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."WebhookEvent" (id, "organizationId", "vapiCallId", "eventType", payload, processed, error, "createdAt") FROM stdin;
\.


--
-- Data for Name: Workflow; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Workflow" (id, "organizationId", name, description, "triggerType", "triggerConfig", "isActive", version, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: WorkflowRun; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."WorkflowRun" (id, "workflowId", "organizationId", status, input, output, error, "currentStep", "startedAt", "completedAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: WorkflowStep; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."WorkflowStep" (id, "workflowId", "order", type, name, config, "retryPolicy", "timeoutMs", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: WorkflowStepRun; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."WorkflowStepRun" (id, "workflowRunId", "stepId", status, input, output, error, "retryCount", "startedAt", "completedAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: _OwnedOrgs; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."_OwnedOrgs" ("A", "B") FROM stdin;
\.


--
-- Name: AIAgent AIAgent_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AIAgent"
    ADD CONSTRAINT "AIAgent_pkey" PRIMARY KEY (id);


--
-- Name: AIModel AIModel_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AIModel"
    ADD CONSTRAINT "AIModel_pkey" PRIMARY KEY (id);


--
-- Name: Activity Activity_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_pkey" PRIMARY KEY (id);


--
-- Name: AdminSession AdminSession_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AdminSession"
    ADD CONSTRAINT "AdminSession_pkey" PRIMARY KEY (id);


--
-- Name: AdminUser AdminUser_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AdminUser"
    ADD CONSTRAINT "AdminUser_pkey" PRIMARY KEY (id);


--
-- Name: AuditLog AuditLog_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_pkey" PRIMARY KEY (id);


--
-- Name: BillingCustomer BillingCustomer_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."BillingCustomer"
    ADD CONSTRAINT "BillingCustomer_pkey" PRIMARY KEY (id);


--
-- Name: Call Call_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Call"
    ADD CONSTRAINT "Call_pkey" PRIMARY KEY (id);


--
-- Name: ConfigurationAuditLog ConfigurationAuditLog_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ConfigurationAuditLog"
    ADD CONSTRAINT "ConfigurationAuditLog_pkey" PRIMARY KEY (id);


--
-- Name: ConfigurationVersion ConfigurationVersion_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ConfigurationVersion"
    ADD CONSTRAINT "ConfigurationVersion_pkey" PRIMARY KEY (id);


--
-- Name: Customer Customer_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Customer"
    ADD CONSTRAINT "Customer_pkey" PRIMARY KEY (id);


--
-- Name: Deal Deal_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Deal"
    ADD CONSTRAINT "Deal_pkey" PRIMARY KEY (id);


--
-- Name: Document Document_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Document"
    ADD CONSTRAINT "Document_pkey" PRIMARY KEY (id);


--
-- Name: Invitation Invitation_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_pkey" PRIMARY KEY (id);


--
-- Name: InvoiceItem InvoiceItem_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY (id);


--
-- Name: Invoice Invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_pkey" PRIMARY KEY (id);


--
-- Name: KnowledgeBase KnowledgeBase_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."KnowledgeBase"
    ADD CONSTRAINT "KnowledgeBase_pkey" PRIMARY KEY (id);


--
-- Name: Lead Lead_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_pkey" PRIMARY KEY (id);


--
-- Name: Module Module_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Module"
    ADD CONSTRAINT "Module_pkey" PRIMARY KEY (id);


--
-- Name: OrderItem OrderItem_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."OrderItem"
    ADD CONSTRAINT "OrderItem_pkey" PRIMARY KEY (id);


--
-- Name: Order Order_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Order"
    ADD CONSTRAINT "Order_pkey" PRIMARY KEY (id);


--
-- Name: OrganizationMember OrganizationMember_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."OrganizationMember"
    ADD CONSTRAINT "OrganizationMember_pkey" PRIMARY KEY (id);


--
-- Name: Organization Organization_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Organization"
    ADD CONSTRAINT "Organization_pkey" PRIMARY KEY (id);


--
-- Name: Payment Payment_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_pkey" PRIMARY KEY (id);


--
-- Name: Permission Permission_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Permission"
    ADD CONSTRAINT "Permission_pkey" PRIMARY KEY (id);


--
-- Name: PipelineStage PipelineStage_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."PipelineStage"
    ADD CONSTRAINT "PipelineStage_pkey" PRIMARY KEY (id);


--
-- Name: Pipeline Pipeline_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Pipeline"
    ADD CONSTRAINT "Pipeline_pkey" PRIMARY KEY (id);


--
-- Name: PlanModule PlanModule_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."PlanModule"
    ADD CONSTRAINT "PlanModule_pkey" PRIMARY KEY (id);


--
-- Name: Plan Plan_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Plan"
    ADD CONSTRAINT "Plan_pkey" PRIMARY KEY (id);


--
-- Name: ProviderConnectionLog ProviderConnectionLog_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ProviderConnectionLog"
    ADD CONSTRAINT "ProviderConnectionLog_pkey" PRIMARY KEY (id);


--
-- Name: ProviderUsageLog ProviderUsageLog_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ProviderUsageLog"
    ADD CONSTRAINT "ProviderUsageLog_pkey" PRIMARY KEY (id);


--
-- Name: RolePermission RolePermission_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."RolePermission"
    ADD CONSTRAINT "RolePermission_pkey" PRIMARY KEY (id);


--
-- Name: Role Role_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Role"
    ADD CONSTRAINT "Role_pkey" PRIMARY KEY (id);


--
-- Name: SubscriptionItem SubscriptionItem_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."SubscriptionItem"
    ADD CONSTRAINT "SubscriptionItem_pkey" PRIMARY KEY (id);


--
-- Name: Subscription Subscription_organizationId_key; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_organizationId_key" UNIQUE ("organizationId");


--
-- Name: Subscription Subscription_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_pkey" PRIMARY KEY (id);


--
-- Name: SupportTicket SupportTicket_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."SupportTicket"
    ADD CONSTRAINT "SupportTicket_pkey" PRIMARY KEY (id);


--
-- Name: UsageLimit UsageLimit_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."UsageLimit"
    ADD CONSTRAINT "UsageLimit_pkey" PRIMARY KEY (id);


--
-- Name: UsageRecord UsageRecord_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."UsageRecord"
    ADD CONSTRAINT "UsageRecord_pkey" PRIMARY KEY (id);


--
-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);


--
-- Name: VoiceProvider VoiceProvider_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."VoiceProvider"
    ADD CONSTRAINT "VoiceProvider_pkey" PRIMARY KEY (id);


--
-- Name: WebhookEvent WebhookEvent_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WebhookEvent"
    ADD CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY (id);


--
-- Name: WorkflowRun WorkflowRun_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WorkflowRun"
    ADD CONSTRAINT "WorkflowRun_pkey" PRIMARY KEY (id);


--
-- Name: WorkflowStepRun WorkflowStepRun_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WorkflowStepRun"
    ADD CONSTRAINT "WorkflowStepRun_pkey" PRIMARY KEY (id);


--
-- Name: WorkflowStep WorkflowStep_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WorkflowStep"
    ADD CONSTRAINT "WorkflowStep_pkey" PRIMARY KEY (id);


--
-- Name: Workflow Workflow_pkey; Type: CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Workflow"
    ADD CONSTRAINT "Workflow_pkey" PRIMARY KEY (id);


--
-- Name: AIAgent_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AIAgent_organizationId_idx" ON public."AIAgent" USING btree ("organizationId");


--
-- Name: AIAgent_organizationId_isDefault_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AIAgent_organizationId_isDefault_idx" ON public."AIAgent" USING btree ("organizationId", "isDefault");


--
-- Name: AIModel_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AIModel_organizationId_idx" ON public."AIModel" USING btree ("organizationId");


--
-- Name: AIModel_organizationId_isDefault_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AIModel_organizationId_isDefault_idx" ON public."AIModel" USING btree ("organizationId", "isDefault");


--
-- Name: Activity_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_createdAt_idx" ON public."Activity" USING btree ("createdAt");


--
-- Name: Activity_customerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_customerId_idx" ON public."Activity" USING btree ("customerId");


--
-- Name: Activity_dealId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_dealId_idx" ON public."Activity" USING btree ("dealId");


--
-- Name: Activity_leadId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_leadId_idx" ON public."Activity" USING btree ("leadId");


--
-- Name: Activity_orderId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_orderId_idx" ON public."Activity" USING btree ("orderId");


--
-- Name: Activity_organizationId_entityType_entityId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_organizationId_entityType_entityId_idx" ON public."Activity" USING btree ("organizationId", "entityType", "entityId");


--
-- Name: Activity_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_organizationId_idx" ON public."Activity" USING btree ("organizationId");


--
-- Name: Activity_organizationId_userId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_organizationId_userId_idx" ON public."Activity" USING btree ("organizationId", "userId");


--
-- Name: Activity_ticketId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_ticketId_idx" ON public."Activity" USING btree ("ticketId");


--
-- Name: AdminSession_adminUserId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AdminSession_adminUserId_idx" ON public."AdminSession" USING btree ("adminUserId");


--
-- Name: AdminSession_expiresAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AdminSession_expiresAt_idx" ON public."AdminSession" USING btree ("expiresAt");


--
-- Name: AdminSession_token_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AdminSession_token_idx" ON public."AdminSession" USING btree (token);


--
-- Name: AdminSession_token_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "AdminSession_token_key" ON public."AdminSession" USING btree (token);


--
-- Name: AdminUser_email_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AdminUser_email_idx" ON public."AdminUser" USING btree (email);


--
-- Name: AdminUser_email_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "AdminUser_email_key" ON public."AdminUser" USING btree (email);


--
-- Name: AdminUser_isActive_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AdminUser_isActive_idx" ON public."AdminUser" USING btree ("isActive");


--
-- Name: AuditLog_action_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AuditLog_action_idx" ON public."AuditLog" USING btree (action);


--
-- Name: AuditLog_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AuditLog_createdAt_idx" ON public."AuditLog" USING btree ("createdAt");


--
-- Name: AuditLog_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AuditLog_organizationId_idx" ON public."AuditLog" USING btree ("organizationId");


--
-- Name: AuditLog_resource_resourceId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AuditLog_resource_resourceId_idx" ON public."AuditLog" USING btree (resource, "resourceId");


--
-- Name: AuditLog_userId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "AuditLog_userId_idx" ON public."AuditLog" USING btree ("userId");


--
-- Name: BillingCustomer_organizationId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "BillingCustomer_organizationId_key" ON public."BillingCustomer" USING btree ("organizationId");


--
-- Name: BillingCustomer_stripeCustomerId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "BillingCustomer_stripeCustomerId_key" ON public."BillingCustomer" USING btree ("stripeCustomerId");


--
-- Name: Call_organizationId_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Call_organizationId_createdAt_idx" ON public."Call" USING btree ("organizationId", "createdAt");


--
-- Name: Call_organizationId_customerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Call_organizationId_customerId_idx" ON public."Call" USING btree ("organizationId", "customerId");


--
-- Name: Call_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Call_organizationId_idx" ON public."Call" USING btree ("organizationId");


--
-- Name: Call_organizationId_vapiCallId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Call_organizationId_vapiCallId_idx" ON public."Call" USING btree ("organizationId", "vapiCallId");


--
-- Name: Call_organizationId_vapiCallId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Call_organizationId_vapiCallId_key" ON public."Call" USING btree ("organizationId", "vapiCallId");


--
-- Name: ConfigurationAuditLog_adminUserId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ConfigurationAuditLog_adminUserId_idx" ON public."ConfigurationAuditLog" USING btree ("adminUserId");


--
-- Name: ConfigurationAuditLog_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ConfigurationAuditLog_createdAt_idx" ON public."ConfigurationAuditLog" USING btree ("createdAt");


--
-- Name: ConfigurationAuditLog_providerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ConfigurationAuditLog_providerId_idx" ON public."ConfigurationAuditLog" USING btree ("providerId");


--
-- Name: ConfigurationVersion_providerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ConfigurationVersion_providerId_idx" ON public."ConfigurationVersion" USING btree ("providerId");


--
-- Name: ConfigurationVersion_providerId_version_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "ConfigurationVersion_providerId_version_key" ON public."ConfigurationVersion" USING btree ("providerId", version);


--
-- Name: Customer_organizationId_assignedToId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Customer_organizationId_assignedToId_idx" ON public."Customer" USING btree ("organizationId", "assignedToId");


--
-- Name: Customer_organizationId_email_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Customer_organizationId_email_idx" ON public."Customer" USING btree ("organizationId", email);


--
-- Name: Customer_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Customer_organizationId_idx" ON public."Customer" USING btree ("organizationId");


--
-- Name: Customer_organizationId_phone_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Customer_organizationId_phone_key" ON public."Customer" USING btree ("organizationId", phone);


--
-- Name: Customer_organizationId_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Customer_organizationId_status_idx" ON public."Customer" USING btree ("organizationId", status);


--
-- Name: Deal_customerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Deal_customerId_idx" ON public."Deal" USING btree ("customerId");


--
-- Name: Deal_leadId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Deal_leadId_key" ON public."Deal" USING btree ("leadId");


--
-- Name: Deal_organizationId_assignedToId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Deal_organizationId_assignedToId_idx" ON public."Deal" USING btree ("organizationId", "assignedToId");


--
-- Name: Deal_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Deal_organizationId_idx" ON public."Deal" USING btree ("organizationId");


--
-- Name: Deal_organizationId_stageId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Deal_organizationId_stageId_idx" ON public."Deal" USING btree ("organizationId", "stageId");


--
-- Name: Deal_pipelineId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Deal_pipelineId_idx" ON public."Deal" USING btree ("pipelineId");


--
-- Name: Document_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Document_organizationId_idx" ON public."Document" USING btree ("organizationId");


--
-- Name: Document_organizationId_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Document_organizationId_status_idx" ON public."Document" USING btree ("organizationId", status);


--
-- Name: Document_uploadedById_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Document_uploadedById_idx" ON public."Document" USING btree ("uploadedById");


--
-- Name: Invitation_email_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Invitation_email_idx" ON public."Invitation" USING btree (email);


--
-- Name: Invitation_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Invitation_organizationId_idx" ON public."Invitation" USING btree ("organizationId");


--
-- Name: Invitation_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Invitation_status_idx" ON public."Invitation" USING btree (status);


--
-- Name: Invitation_token_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Invitation_token_idx" ON public."Invitation" USING btree (token);


--
-- Name: Invitation_token_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Invitation_token_key" ON public."Invitation" USING btree (token);


--
-- Name: InvoiceItem_invoiceId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "InvoiceItem_invoiceId_idx" ON public."InvoiceItem" USING btree ("invoiceId");


--
-- Name: Invoice_stripeInvoiceId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Invoice_stripeInvoiceId_key" ON public."Invoice" USING btree ("stripeInvoiceId");


--
-- Name: KnowledgeBase_organizationId_category_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "KnowledgeBase_organizationId_category_idx" ON public."KnowledgeBase" USING btree ("organizationId", category);


--
-- Name: KnowledgeBase_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "KnowledgeBase_organizationId_idx" ON public."KnowledgeBase" USING btree ("organizationId");


--
-- Name: KnowledgeBase_organizationId_isActive_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "KnowledgeBase_organizationId_isActive_idx" ON public."KnowledgeBase" USING btree ("organizationId", "isActive");


--
-- Name: Lead_customerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Lead_customerId_idx" ON public."Lead" USING btree ("customerId");


--
-- Name: Lead_customerId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Lead_customerId_key" ON public."Lead" USING btree ("customerId");


--
-- Name: Lead_organizationId_assignedToId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Lead_organizationId_assignedToId_idx" ON public."Lead" USING btree ("organizationId", "assignedToId");


--
-- Name: Lead_organizationId_email_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Lead_organizationId_email_idx" ON public."Lead" USING btree ("organizationId", email);


--
-- Name: Lead_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Lead_organizationId_idx" ON public."Lead" USING btree ("organizationId");


--
-- Name: Lead_organizationId_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Lead_organizationId_status_idx" ON public."Lead" USING btree ("organizationId", status);


--
-- Name: Module_key_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Module_key_key" ON public."Module" USING btree (key);


--
-- Name: OrderItem_orderId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "OrderItem_orderId_idx" ON public."OrderItem" USING btree ("orderId");


--
-- Name: Order_organizationId_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Order_organizationId_createdAt_idx" ON public."Order" USING btree ("organizationId", "createdAt");


--
-- Name: Order_organizationId_customerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Order_organizationId_customerId_idx" ON public."Order" USING btree ("organizationId", "customerId");


--
-- Name: Order_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Order_organizationId_idx" ON public."Order" USING btree ("organizationId");


--
-- Name: Order_organizationId_orderNumber_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Order_organizationId_orderNumber_key" ON public."Order" USING btree ("organizationId", "orderNumber");


--
-- Name: Order_organizationId_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Order_organizationId_status_idx" ON public."Order" USING btree ("organizationId", status);


--
-- Name: OrganizationMember_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "OrganizationMember_organizationId_idx" ON public."OrganizationMember" USING btree ("organizationId");


--
-- Name: OrganizationMember_organizationId_userId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "OrganizationMember_organizationId_userId_key" ON public."OrganizationMember" USING btree ("organizationId", "userId");


--
-- Name: OrganizationMember_roleId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "OrganizationMember_roleId_idx" ON public."OrganizationMember" USING btree ("roleId");


--
-- Name: OrganizationMember_userId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "OrganizationMember_userId_idx" ON public."OrganizationMember" USING btree ("userId");


--
-- Name: Organization_slug_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Organization_slug_idx" ON public."Organization" USING btree (slug);


--
-- Name: Organization_slug_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Organization_slug_key" ON public."Organization" USING btree (slug);


--
-- Name: Organization_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Organization_status_idx" ON public."Organization" USING btree (status);


--
-- Name: Payment_stripeChargeId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Payment_stripeChargeId_key" ON public."Payment" USING btree ("stripeChargeId");


--
-- Name: Payment_stripePaymentIntentId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Payment_stripePaymentIntentId_key" ON public."Payment" USING btree ("stripePaymentIntentId");


--
-- Name: Permission_key_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Permission_key_key" ON public."Permission" USING btree (key);


--
-- Name: PipelineStage_pipelineId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "PipelineStage_pipelineId_idx" ON public."PipelineStage" USING btree ("pipelineId");


--
-- Name: PipelineStage_pipelineId_order_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "PipelineStage_pipelineId_order_key" ON public."PipelineStage" USING btree ("pipelineId", "order");


--
-- Name: Pipeline_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Pipeline_organizationId_idx" ON public."Pipeline" USING btree ("organizationId");


--
-- Name: Pipeline_organizationId_name_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Pipeline_organizationId_name_key" ON public."Pipeline" USING btree ("organizationId", name);


--
-- Name: PlanModule_planId_moduleId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "PlanModule_planId_moduleId_key" ON public."PlanModule" USING btree ("planId", "moduleId");


--
-- Name: Plan_key_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Plan_key_key" ON public."Plan" USING btree (key);


--
-- Name: ProviderConnectionLog_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ProviderConnectionLog_createdAt_idx" ON public."ProviderConnectionLog" USING btree ("createdAt");


--
-- Name: ProviderConnectionLog_eventType_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ProviderConnectionLog_eventType_idx" ON public."ProviderConnectionLog" USING btree ("eventType");


--
-- Name: ProviderConnectionLog_providerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ProviderConnectionLog_providerId_idx" ON public."ProviderConnectionLog" USING btree ("providerId");


--
-- Name: ProviderUsageLog_callId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ProviderUsageLog_callId_idx" ON public."ProviderUsageLog" USING btree ("callId");


--
-- Name: ProviderUsageLog_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ProviderUsageLog_createdAt_idx" ON public."ProviderUsageLog" USING btree ("createdAt");


--
-- Name: ProviderUsageLog_providerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "ProviderUsageLog_providerId_idx" ON public."ProviderUsageLog" USING btree ("providerId");


--
-- Name: RolePermission_permissionId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "RolePermission_permissionId_idx" ON public."RolePermission" USING btree ("permissionId");


--
-- Name: RolePermission_roleId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "RolePermission_roleId_idx" ON public."RolePermission" USING btree ("roleId");


--
-- Name: RolePermission_roleId_permissionId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "RolePermission_roleId_permissionId_key" ON public."RolePermission" USING btree ("roleId", "permissionId");


--
-- Name: Role_name_organizationId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Role_name_organizationId_key" ON public."Role" USING btree (name, "organizationId");


--
-- Name: Role_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Role_organizationId_idx" ON public."Role" USING btree ("organizationId");


--
-- Name: SubscriptionItem_subscriptionId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "SubscriptionItem_subscriptionId_idx" ON public."SubscriptionItem" USING btree ("subscriptionId");


--
-- Name: SubscriptionItem_subscriptionId_moduleId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "SubscriptionItem_subscriptionId_moduleId_key" ON public."SubscriptionItem" USING btree ("subscriptionId", "moduleId");


--
-- Name: Subscription_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Subscription_organizationId_idx" ON public."Subscription" USING btree ("organizationId");


--
-- Name: Subscription_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Subscription_status_idx" ON public."Subscription" USING btree (status);


--
-- Name: Subscription_stripeCustomerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Subscription_stripeCustomerId_idx" ON public."Subscription" USING btree ("stripeCustomerId");


--
-- Name: Subscription_stripeCustomerId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Subscription_stripeCustomerId_key" ON public."Subscription" USING btree ("stripeCustomerId");


--
-- Name: Subscription_stripeSubscriptionId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Subscription_stripeSubscriptionId_idx" ON public."Subscription" USING btree ("stripeSubscriptionId");


--
-- Name: Subscription_stripeSubscriptionId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "Subscription_stripeSubscriptionId_key" ON public."Subscription" USING btree ("stripeSubscriptionId");


--
-- Name: SupportTicket_organizationId_assignedToId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "SupportTicket_organizationId_assignedToId_idx" ON public."SupportTicket" USING btree ("organizationId", "assignedToId");


--
-- Name: SupportTicket_organizationId_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "SupportTicket_organizationId_createdAt_idx" ON public."SupportTicket" USING btree ("organizationId", "createdAt");


--
-- Name: SupportTicket_organizationId_customerId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "SupportTicket_organizationId_customerId_idx" ON public."SupportTicket" USING btree ("organizationId", "customerId");


--
-- Name: SupportTicket_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "SupportTicket_organizationId_idx" ON public."SupportTicket" USING btree ("organizationId");


--
-- Name: SupportTicket_organizationId_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "SupportTicket_organizationId_status_idx" ON public."SupportTicket" USING btree ("organizationId", status);


--
-- Name: UsageLimit_subscriptionItemId_metric_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "UsageLimit_subscriptionItemId_metric_key" ON public."UsageLimit" USING btree ("subscriptionItemId", metric);


--
-- Name: UsageRecord_organizationId_metric_periodStart_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "UsageRecord_organizationId_metric_periodStart_idx" ON public."UsageRecord" USING btree ("organizationId", metric, "periodStart");


--
-- Name: UsageRecord_subscriptionId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "UsageRecord_subscriptionId_idx" ON public."UsageRecord" USING btree ("subscriptionId");


--
-- Name: User_email_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "User_email_idx" ON public."User" USING btree (email);


--
-- Name: User_email_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "User_email_key" ON public."User" USING btree (email);


--
-- Name: User_isActive_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "User_isActive_idx" ON public."User" USING btree ("isActive");


--
-- Name: VoiceProvider_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "VoiceProvider_organizationId_idx" ON public."VoiceProvider" USING btree ("organizationId");


--
-- Name: VoiceProvider_organizationId_isActive_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "VoiceProvider_organizationId_isActive_idx" ON public."VoiceProvider" USING btree ("organizationId", "isActive");


--
-- Name: VoiceProvider_organizationId_type_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "VoiceProvider_organizationId_type_idx" ON public."VoiceProvider" USING btree ("organizationId", type);


--
-- Name: WebhookEvent_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WebhookEvent_createdAt_idx" ON public."WebhookEvent" USING btree ("createdAt");


--
-- Name: WebhookEvent_eventType_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WebhookEvent_eventType_idx" ON public."WebhookEvent" USING btree ("eventType");


--
-- Name: WebhookEvent_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WebhookEvent_organizationId_idx" ON public."WebhookEvent" USING btree ("organizationId");


--
-- Name: WebhookEvent_processed_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WebhookEvent_processed_idx" ON public."WebhookEvent" USING btree (processed);


--
-- Name: WebhookEvent_vapiCallId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WebhookEvent_vapiCallId_idx" ON public."WebhookEvent" USING btree ("vapiCallId");


--
-- Name: WorkflowRun_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WorkflowRun_organizationId_idx" ON public."WorkflowRun" USING btree ("organizationId");


--
-- Name: WorkflowRun_organizationId_status_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WorkflowRun_organizationId_status_idx" ON public."WorkflowRun" USING btree ("organizationId", status);


--
-- Name: WorkflowRun_workflowId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WorkflowRun_workflowId_idx" ON public."WorkflowRun" USING btree ("workflowId");


--
-- Name: WorkflowStepRun_stepId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WorkflowStepRun_stepId_idx" ON public."WorkflowStepRun" USING btree ("stepId");


--
-- Name: WorkflowStepRun_workflowRunId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WorkflowStepRun_workflowRunId_idx" ON public."WorkflowStepRun" USING btree ("workflowRunId");


--
-- Name: WorkflowStepRun_workflowRunId_stepId_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "WorkflowStepRun_workflowRunId_stepId_key" ON public."WorkflowStepRun" USING btree ("workflowRunId", "stepId");


--
-- Name: WorkflowStep_workflowId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "WorkflowStep_workflowId_idx" ON public."WorkflowStep" USING btree ("workflowId");


--
-- Name: WorkflowStep_workflowId_order_key; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "WorkflowStep_workflowId_order_key" ON public."WorkflowStep" USING btree ("workflowId", "order");


--
-- Name: Workflow_organizationId_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Workflow_organizationId_idx" ON public."Workflow" USING btree ("organizationId");


--
-- Name: Workflow_organizationId_isActive_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Workflow_organizationId_isActive_idx" ON public."Workflow" USING btree ("organizationId", "isActive");


--
-- Name: _OwnedOrgs_AB_unique; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "_OwnedOrgs_AB_unique" ON public."_OwnedOrgs" USING btree ("A", "B");


--
-- Name: _OwnedOrgs_B_index; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "_OwnedOrgs_B_index" ON public."_OwnedOrgs" USING btree ("B");


--
-- Name: AIAgent AIAgent_modelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AIAgent"
    ADD CONSTRAINT "AIAgent_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES public."AIModel"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: AIAgent AIAgent_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AIAgent"
    ADD CONSTRAINT "AIAgent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AIModel AIModel_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AIModel"
    ADD CONSTRAINT "AIModel_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Activity Activity_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public."Customer"(id) ON DELETE SET NULL;


--
-- Name: Activity Activity_dealId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES public."Deal"(id) ON DELETE SET NULL;


--
-- Name: Activity Activity_leadId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES public."Lead"(id) ON DELETE SET NULL;


--
-- Name: Activity Activity_orderId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES public."Order"(id) ON DELETE SET NULL;


--
-- Name: Activity Activity_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Activity Activity_ticketId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES public."SupportTicket"(id) ON DELETE SET NULL;


--
-- Name: Activity Activity_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: AdminSession AdminSession_adminUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AdminSession"
    ADD CONSTRAINT "AdminSession_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES public."AdminUser"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AuditLog AuditLog_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AuditLog AuditLog_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: BillingCustomer BillingCustomer_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."BillingCustomer"
    ADD CONSTRAINT "BillingCustomer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Call Call_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Call"
    ADD CONSTRAINT "Call_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public."Customer"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Call Call_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Call"
    ADD CONSTRAINT "Call_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Call Call_providerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Call"
    ADD CONSTRAINT "Call_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES public."VoiceProvider"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ConfigurationAuditLog ConfigurationAuditLog_adminUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ConfigurationAuditLog"
    ADD CONSTRAINT "ConfigurationAuditLog_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES public."AdminUser"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ConfigurationAuditLog ConfigurationAuditLog_providerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ConfigurationAuditLog"
    ADD CONSTRAINT "ConfigurationAuditLog_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES public."VoiceProvider"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ConfigurationVersion ConfigurationVersion_providerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ConfigurationVersion"
    ADD CONSTRAINT "ConfigurationVersion_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES public."VoiceProvider"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Customer Customer_assignedToId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Customer"
    ADD CONSTRAINT "Customer_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Customer Customer_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Customer"
    ADD CONSTRAINT "Customer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Deal Deal_assignedToId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Deal"
    ADD CONSTRAINT "Deal_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Deal Deal_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Deal"
    ADD CONSTRAINT "Deal_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public."Customer"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Deal Deal_leadId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Deal"
    ADD CONSTRAINT "Deal_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES public."Lead"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Deal Deal_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Deal"
    ADD CONSTRAINT "Deal_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Deal Deal_pipelineId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Deal"
    ADD CONSTRAINT "Deal_pipelineId_fkey" FOREIGN KEY ("pipelineId") REFERENCES public."Pipeline"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Deal Deal_stageId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Deal"
    ADD CONSTRAINT "Deal_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES public."PipelineStage"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Document Document_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Document"
    ADD CONSTRAINT "Document_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Document Document_uploadedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Document"
    ADD CONSTRAINT "Document_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Invitation Invitation_email_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_email_fkey" FOREIGN KEY (email) REFERENCES public."User"(email) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Invitation Invitation_invitedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Invitation Invitation_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Invitation Invitation_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public."Role"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: InvoiceItem InvoiceItem_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Invoice Invoice_billingCustomerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_billingCustomerId_fkey" FOREIGN KEY ("billingCustomerId") REFERENCES public."BillingCustomer"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Invoice Invoice_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Invoice Invoice_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: KnowledgeBase KnowledgeBase_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."KnowledgeBase"
    ADD CONSTRAINT "KnowledgeBase_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Lead Lead_assignedToId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Lead Lead_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public."Customer"(id) ON DELETE SET NULL;


--
-- Name: Lead Lead_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: OrderItem OrderItem_orderId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."OrderItem"
    ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES public."Order"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Order Order_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Order"
    ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public."Customer"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Order Order_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Order"
    ADD CONSTRAINT "Order_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: OrganizationMember OrganizationMember_invitedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."OrganizationMember"
    ADD CONSTRAINT "OrganizationMember_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: OrganizationMember OrganizationMember_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."OrganizationMember"
    ADD CONSTRAINT "OrganizationMember_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: OrganizationMember OrganizationMember_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."OrganizationMember"
    ADD CONSTRAINT "OrganizationMember_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public."Role"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: OrganizationMember OrganizationMember_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."OrganizationMember"
    ADD CONSTRAINT "OrganizationMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Payment Payment_billingCustomerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_billingCustomerId_fkey" FOREIGN KEY ("billingCustomerId") REFERENCES public."BillingCustomer"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Payment Payment_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PipelineStage PipelineStage_pipelineId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."PipelineStage"
    ADD CONSTRAINT "PipelineStage_pipelineId_fkey" FOREIGN KEY ("pipelineId") REFERENCES public."Pipeline"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Pipeline Pipeline_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Pipeline"
    ADD CONSTRAINT "Pipeline_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PlanModule PlanModule_moduleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."PlanModule"
    ADD CONSTRAINT "PlanModule_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES public."Module"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: PlanModule PlanModule_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."PlanModule"
    ADD CONSTRAINT "PlanModule_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."Plan"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProviderConnectionLog ProviderConnectionLog_providerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ProviderConnectionLog"
    ADD CONSTRAINT "ProviderConnectionLog_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES public."VoiceProvider"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProviderUsageLog ProviderUsageLog_providerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."ProviderUsageLog"
    ADD CONSTRAINT "ProviderUsageLog_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES public."VoiceProvider"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RolePermission RolePermission_permissionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."RolePermission"
    ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES public."Permission"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RolePermission RolePermission_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."RolePermission"
    ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public."Role"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SubscriptionItem SubscriptionItem_moduleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."SubscriptionItem"
    ADD CONSTRAINT "SubscriptionItem_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES public."Module"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SubscriptionItem SubscriptionItem_subscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."SubscriptionItem"
    ADD CONSTRAINT "SubscriptionItem_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."Subscription"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Subscription Subscription_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Subscription Subscription_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."Plan"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SupportTicket SupportTicket_assignedToId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."SupportTicket"
    ADD CONSTRAINT "SupportTicket_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: SupportTicket SupportTicket_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."SupportTicket"
    ADD CONSTRAINT "SupportTicket_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public."Customer"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: SupportTicket SupportTicket_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."SupportTicket"
    ADD CONSTRAINT "SupportTicket_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: UsageLimit UsageLimit_subscriptionItemId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."UsageLimit"
    ADD CONSTRAINT "UsageLimit_subscriptionItemId_fkey" FOREIGN KEY ("subscriptionItemId") REFERENCES public."SubscriptionItem"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: UsageRecord UsageRecord_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."UsageRecord"
    ADD CONSTRAINT "UsageRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: UsageRecord UsageRecord_subscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."UsageRecord"
    ADD CONSTRAINT "UsageRecord_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."Subscription"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: VoiceProvider VoiceProvider_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."VoiceProvider"
    ADD CONSTRAINT "VoiceProvider_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: WebhookEvent WebhookEvent_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WebhookEvent"
    ADD CONSTRAINT "WebhookEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: WorkflowRun WorkflowRun_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WorkflowRun"
    ADD CONSTRAINT "WorkflowRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: WorkflowRun WorkflowRun_workflowId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WorkflowRun"
    ADD CONSTRAINT "WorkflowRun_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES public."Workflow"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: WorkflowStepRun WorkflowStepRun_stepId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WorkflowStepRun"
    ADD CONSTRAINT "WorkflowStepRun_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES public."WorkflowStep"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: WorkflowStepRun WorkflowStepRun_workflowRunId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WorkflowStepRun"
    ADD CONSTRAINT "WorkflowStepRun_workflowRunId_fkey" FOREIGN KEY ("workflowRunId") REFERENCES public."WorkflowRun"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: WorkflowStep WorkflowStep_workflowId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."WorkflowStep"
    ADD CONSTRAINT "WorkflowStep_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES public."Workflow"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Workflow Workflow_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Workflow"
    ADD CONSTRAINT "Workflow_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _OwnedOrgs _OwnedOrgs_A_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."_OwnedOrgs"
    ADD CONSTRAINT "_OwnedOrgs_A_fkey" FOREIGN KEY ("A") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _OwnedOrgs _OwnedOrgs_B_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."_OwnedOrgs"
    ADD CONSTRAINT "_OwnedOrgs_B_fkey" FOREIGN KEY ("B") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Payment payment_invoice_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT payment_invoice_fkey FOREIGN KEY (id) REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

GRANT ALL ON SCHEMA public TO callflow;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: callflow
--

ALTER DEFAULT PRIVILEGES FOR ROLE callflow IN SCHEMA public GRANT ALL ON SEQUENCES TO callflow;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: callflow
--

ALTER DEFAULT PRIVILEGES FOR ROLE callflow IN SCHEMA public GRANT ALL ON TABLES TO callflow;


--
-- PostgreSQL database dump complete
--

\unrestrict r804u7uFRhQILSMvCeQWV7MsYgEPKKySe36sfDiOM7aa5s5VvJmUVqeCdI9jhfE

