--
-- PostgreSQL database dump
--

\restrict qKIOEnGqmtvDg4f7hIjQLrTd5ttZGd0T9olSK1qgmhUBNrSRuyniqD3Fib1KaIG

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
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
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
    "updatedAt" timestamp(3) without time zone NOT NULL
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
-- Name: _OwnedOrgs; Type: TABLE; Schema: public; Owner: callflow
--

CREATE TABLE public."_OwnedOrgs" (
    "A" text NOT NULL,
    "B" text NOT NULL
);


ALTER TABLE public."_OwnedOrgs" OWNER TO callflow;

--
-- Data for Name: Activity; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Activity" (id, "organizationId", type, subject, description, "entityType", "entityId", "userId", metadata, "createdAt") FROM stdin;
\.


--
-- Data for Name: AdminSession; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."AdminSession" (id, "adminUserId", token, "expiresAt", "ipAddress", "userAgent", "createdAt") FROM stdin;
\.


--
-- Data for Name: AdminUser; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."AdminUser" (id, email, "passwordHash", role, name, "isActive", "lastLoginAt", "createdAt", "updatedAt") FROM stdin;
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
\.


--
-- Data for Name: ConfigurationAuditLog; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."ConfigurationAuditLog" (id, "providerId", "adminUserId", action, field, "oldValue", "newValue", "ipAddress", "userAgent", success, error, "createdAt") FROM stdin;
\.


--
-- Data for Name: ConfigurationVersion; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."ConfigurationVersion" (id, "providerId", version, "configSnapshot", "changedBy", "changeReason", "createdAt") FROM stdin;
\.


--
-- Data for Name: Customer; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Customer" (id, "organizationId", "fullName", phone, email, company, status, source, "assignedToId", tags, notes, "createdAt", "updatedAt") FROM stdin;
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
\.


--
-- Data for Name: Lead; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Lead" (id, "organizationId", "fullName", phone, email, company, source, status, score, "assignedToId", notes, metadata, "convertedAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Module; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Module" (id, key, name, description, "isCore", "defaultEnabled", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Order; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Order" (id, "organizationId", "customerId", "orderNumber", status, "paymentStatus", "totalAmount", currency, "deliveryAddress", "deliveryMethod", "trackingNumber", carrier, "estimatedDelivery", "deliveredAt", notes, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: OrderItem; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."OrderItem" (id, "orderId", "productName", sku, quantity, "unitPrice", "totalPrice") FROM stdin;
\.


--
-- Data for Name: Organization; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Organization" (id, name, slug, "logoUrl", timezone, locale, settings, status, "trialEndsAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: OrganizationMember; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."OrganizationMember" (id, "organizationId", "userId", "roleId", status, "joinedAt", "invitedById", "invitedAt") FROM stdin;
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
\.


--
-- Data for Name: PlanModule; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."PlanModule" (id, "planId", "moduleId", included, "limit") FROM stdin;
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
\.


--
-- Data for Name: RolePermission; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."RolePermission" (id, "roleId", "permissionId") FROM stdin;
\.


--
-- Data for Name: Subscription; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."Subscription" (id, "organizationId", "planId", "stripeCustomerId", "stripeSubscriptionId", status, "currentPeriodStart", "currentPeriodEnd", "trialStart", "trialEnd", "cancelAtPeriodEnd", "canceledAt", "endedAt", metadata, "createdAt", "updatedAt") FROM stdin;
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
\.


--
-- Data for Name: VoiceProvider; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."VoiceProvider" (id, "organizationId", name, type, status, "isActive", credentials, capabilities, "aiModels", "assistantConfig", webhooks, "lastTestedAt", "lastError", "testResults", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: WebhookEvent; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."WebhookEvent" (id, "organizationId", "vapiCallId", "eventType", payload, processed, error, "createdAt") FROM stdin;
\.


--
-- Data for Name: _OwnedOrgs; Type: TABLE DATA; Schema: public; Owner: callflow
--

COPY public."_OwnedOrgs" ("A", "B") FROM stdin;
\.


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
-- Name: Activity_createdAt_idx; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "Activity_createdAt_idx" ON public."Activity" USING btree ("createdAt");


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
-- Name: _OwnedOrgs_AB_unique; Type: INDEX; Schema: public; Owner: callflow
--

CREATE UNIQUE INDEX "_OwnedOrgs_AB_unique" ON public."_OwnedOrgs" USING btree ("A", "B");


--
-- Name: _OwnedOrgs_B_index; Type: INDEX; Schema: public; Owner: callflow
--

CREATE INDEX "_OwnedOrgs_B_index" ON public."_OwnedOrgs" USING btree ("B");


--
-- Name: Activity Activity_customer_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_customer_fkey" FOREIGN KEY ("entityId") REFERENCES public."Customer"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Activity Activity_deal_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_deal_fkey" FOREIGN KEY ("entityId") REFERENCES public."Deal"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Activity Activity_lead_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_lead_fkey" FOREIGN KEY ("entityId") REFERENCES public."Lead"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Activity Activity_order_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_order_fkey" FOREIGN KEY ("entityId") REFERENCES public."Order"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Activity Activity_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Activity Activity_ticket_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Activity"
    ADD CONSTRAINT "Activity_ticket_fkey" FOREIGN KEY ("entityId") REFERENCES public."SupportTicket"(id) ON UPDATE CASCADE ON DELETE CASCADE;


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
-- Name: Lead Lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: callflow
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_id_fkey" FOREIGN KEY (id) REFERENCES public."Customer"(id) ON UPDATE CASCADE ON DELETE SET NULL;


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
-- PostgreSQL database dump complete
--

\unrestrict qKIOEnGqmtvDg4f7hIjQLrTd5ttZGd0T9olSK1qgmhUBNrSRuyniqD3Fib1KaIG

