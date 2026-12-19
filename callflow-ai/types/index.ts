// types/index.ts
// Shared TypeScript types for the entire application.

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  company?: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  _count?: { calls: number; supportTickets: number; orders?: number };
  orders?: Order[];
}

export interface Call {
  id: string;
  vapiCallId?: string | null;
  customerId?: string | null;
  phoneNumber?: string | null;
  callType: string;
  status: string;
  duration?: number | null;
  transcript?: string | null;
  summary?: string | null;
  recordingUrl?: string | null;
  outcome?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  createdAt: string;
  customer?: Customer | null;
}

export interface SupportTicket {
  id: string;
  customerId?: string | null;
  subject: string;
  description: string;
  priority: string;
  status: string;
  category: string;
  createdAt: string;
  updatedAt: string;
  customer?: Customer | null;
}

export interface KnowledgeBase {
  id: string;
  title: string;
  content: string;
  category: string;
  tags?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productName: string;
  sku?: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface Order {
  id: string;
  customerId: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  currency: string;
  deliveryAddress?: string | null;
  deliveryMethod?: string | null;
  trackingNumber?: string | null;
  carrier?: string | null;
  estimatedDelivery?: string | null;
  deliveredAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: { id: string; fullName: string; phone: string; email?: string | null } | null;
  items?: OrderItem[];
}

export interface DashboardStats {
  totalCustomers: number;
  totalCalls: number;
  answeredCalls: number;
  missedCalls: number;
  avgCallDuration: number;
  totalTickets: number;
  resolvedTickets: number;
  pendingTickets: number;
}

export interface Document {
  id: string;
  title: string;
  description: string | null;
  fileName: string;
  fileSize: number;
  mimeType: string;
  s3Key: string;
  s3Bucket: string;
  status: string;
  processingError: string | null;
  chunkCount: number;
  metadata: Record<string, any> | null;
  uploadedById: string | null;
  createdAt: string;
  updatedAt: string;
  uploader?: { id: string; name: string; email: string } | null;
  downloadUrl?: string;
}

export interface Lead {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  company?: string | null;
  source?: string | null;
  status: string;
  score: number;
  assignedToId?: string | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  convertedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { activities: number; deal: number };
  activities?: Activity[];
  deal?: Deal | null;
}

export interface Pipeline {
  id: string;
  name: string;
  isDefault: boolean;
  stages: Stage[];
  _count?: { deals: number };
}

export interface Stage {
  id: string;
  pipelineId: string;
  name: string;
  order: number;
  probability: number;
  isClosed: boolean;
  isWon: boolean;
  color: string | null;
  deals: Deal[];
}

export interface Deal {
  id: string;
  name: string;
  value: number;
  probability: number;
  pipelineId: string;
  stageId: string;
  customerId?: string | null;
  leadId?: string | null;
  expectedCloseDate?: string | null;
  customer?: { id: string; fullName: string; phone: string } | null;
  lead?: { id: string; fullName: string } | null;
  stage?: { id: string; name: string; isWon: boolean; isClosed: boolean } | null;
  pipeline?: { id: string; name: string } | null;
  assignee?: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  type: string;
  subject: string;
  description?: string | null;
  entityType: string;
  entityId: string;
  user?: { name: string; email: string } | null;
  createdAt: string;
}

export interface CallsChartData {
  date: string;
  total: number;
  answered: number;
  missed: number;
}

