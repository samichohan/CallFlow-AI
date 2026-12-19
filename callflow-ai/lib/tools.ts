// lib/tools.ts
// Real backend tools for Customer CRM, Orders, and Support Tickets.
// Directly interacts with Prisma database with argument validation and error handling.
// All tools are tenant-scoped: organizationId is required for all operations.

import { prisma } from "@/lib/prisma";

export interface ToolResult {
  success: boolean;
  message: string;
  [key: string]: any;
}

// ─────────────────────────────────────────────────────────────────
// HELPER: format order for voice response
// ─────────────────────────────────────────────────────────────────
function formatOrderForVoice(order: any): object {
  const items = order.items?.map((i: any) => ({
    product: i.productName,
    quantity: i.quantity,
    price: `$${i.unitPrice.toFixed(2)}`,
    total: `$${i.totalPrice.toFixed(2)}`,
  })) || [];

  return {
    order_id: order.id,
    order_number: order.orderNumber,
    status: order.status,
    payment_status: order.paymentStatus,
    total_amount: `$${order.totalAmount.toFixed(2)}`,
    currency: order.currency,
    delivery_method: order.deliveryMethod,
    carrier: order.carrier || null,
    tracking_number: order.trackingNumber || null,
    estimated_delivery: order.estimatedDelivery
      ? new Date(order.estimatedDelivery).toDateString()
      : null,
    delivered_at: order.deliveredAt
      ? new Date(order.deliveredAt).toDateString()
      : null,
    order_date: new Date(order.createdAt).toDateString(),
    items,
    item_count: items.length,
  };
}

// ─────────────────────────────────────────────────────────────────
// HELPER: build org filter for tenant isolation
// ─────────────────────────────────────────────────────────────────
function orgFilter(organizationId: string): Record<string, string> {
  return { organizationId };
}

// ─────────────────────────────────────────────────────────────────
// 1. create_customer
// ─────────────────────────────────────────────────────────────────
export async function executeCreateCustomer(args: Record<string, any>): Promise<ToolResult> {
  const fullName = (args.full_name || args.fullName || args.name || "").trim();
  const phone    = (args.phone || args.phone_number || args.phoneNumber || "").trim();
  const email    = (args.email || "").trim() || null;
  const company  = (args.company || "").trim() || null;
  const orgId    = (args.organization_id || args.organizationId || "").trim();

  if (!fullName) return { success: false, message: "Customer full name is required." };
  if (!phone)    return { success: false, message: "Customer phone number is required." };
  if (!orgId)    return { success: false, message: "Organization ID is required." };

  try {
    const existing = await prisma.customer.findUnique({
      where: { organizationId_phone: { organizationId: orgId, phone } },
    });

    if (existing) {
      return {
        success: true,
        already_exists: true,
        customer_id: existing.id,
        full_name: existing.fullName,
        phone: existing.phone,
        email: existing.email,
        company: existing.company,
        status: existing.status,
        message: `Customer '${existing.fullName}' is already registered with phone number ${existing.phone} (Customer ID: ${existing.id}).`,
      };
    }

    const created = await prisma.customer.create({
      data: { fullName, phone, email, company, status: "active", organizationId: orgId },
    });

    return {
      success: true,
      already_exists: false,
      customer_id: created.id,
      full_name: created.fullName,
      phone: created.phone,
      email: created.email,
      company: created.company,
      status: created.status,
      created_at: created.createdAt.toISOString(),
      message: `Customer '${created.fullName}' successfully registered in CRM database with Customer ID ${created.id}.`,
    };
  } catch (error: any) {
    console.error("Error in executeCreateCustomer:", error);
    return { success: false, message: `Database error creating customer: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 2. lookup_customer
// ─────────────────────────────────────────────────────────────────
export async function executeLookupCustomer(args: Record<string, any>): Promise<ToolResult> {
  const phone = (args.phone || args.phone_number || args.phoneNumber || "").trim();
  const email = (args.email || "").trim();
  const name  = (args.name || args.full_name || args.fullName || "").trim();
  const orgId = (args.organization_id || args.organizationId || "").trim();

  if (!phone && !email && !name) {
    return { success: false, found: false, message: "Please provide a phone number, email, or name to search." };
  }
  if (!orgId) {
    return { success: false, found: false, message: "Organization ID is required." };
  }

  try {
    const customer = await prisma.customer.findFirst({
      where: {
        organizationId: orgId,
        ...(phone ? { phone: { contains: phone } } : {}),
        ...(email ? { email: { contains: email } } : {}),
        ...(name  ? { fullName: { contains: name } } : {}),
      },
      include: {
        tickets: {
          take: 3,
          orderBy: { createdAt: "desc" },
          select: { id: true, subject: true, status: true, priority: true, createdAt: true },
        },
        orders: {
          take: 3,
          orderBy: { createdAt: "desc" },
          select: { id: true, orderNumber: true, status: true, totalAmount: true, createdAt: true },
        },
        calls: {
          take: 2,
          orderBy: { createdAt: "desc" },
          select: { id: true, duration: true, summary: true, createdAt: true },
        },
      },
    });

    if (!customer) {
      return {
        success: true,
        found: false,
        message: `No customer record found matching ${phone || email || name} in CallFlow database.`,
      };
    }

    return {
      success: true,
      found: true,
      customer_id: customer.id,
      full_name: customer.fullName,
      phone: customer.phone,
      email: customer.email,
      company: customer.company,
      status: customer.status,
      created_at: customer.createdAt.toISOString(),
      order_count: customer.orders.length,
      recent_orders: customer.orders.map((o: any) => ({
        order_number: o.orderNumber,
        status: o.status,
        total: `$${o.totalAmount.toFixed(2)}`,
        date: new Date(o.createdAt).toDateString(),
      })),
      recent_tickets: customer.tickets.map((t: any) => ({
        ticket_id: t.id,
        subject: t.subject,
        status: t.status,
        priority: t.priority,
      })),
      message: `Found customer '${customer.fullName}' (ID: ${customer.id}, Phone: ${customer.phone}, Status: ${customer.status}). They have ${customer.orders.length} order(s).`,
    };
  } catch (error: any) {
    console.error("Error in executeLookupCustomer:", error);
    return { success: false, found: false, message: `Database error looking up customer: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 3. update_customer
// ─────────────────────────────────────────────────────────────────
export async function executeUpdateCustomer(args: Record<string, any>): Promise<ToolResult> {
  const customerId = (args.customer_id || args.customerId || "").trim();
  const phone      = (args.phone || args.phone_number || args.phoneNumber || "").trim();
  const fullName   = (args.full_name || args.fullName || args.name || "").trim();
  const email      = (args.email || "").trim();
  const company    = (args.company || "").trim();
  const status     = (args.status || "").trim();
  const orgId      = (args.organization_id || args.organizationId || "").trim();

  if (!customerId && !phone) {
    return { success: false, message: "Customer ID or phone number is required." };
  }
  if (!orgId) {
    return { success: false, message: "Organization ID is required." };
  }

  try {
    let target = null;
    if (customerId) {
      target = await prisma.customer.findUnique({ where: { id: customerId, ...orgFilter(orgId) } });
    } else if (phone) {
      target = await prisma.customer.findUnique({ where: { organizationId_phone: { organizationId: orgId, phone } } });
    }

    if (!target) {
      return { success: false, message: `Customer not found. Cannot update.` };
    }

    const updated = await prisma.customer.update({
      where: { id: target.id },
      data: {
        ...(fullName && { fullName }),
        ...(email && { email }),
        ...(company && { company }),
        ...(status && { status }),
      },
    });

    return {
      success: true,
      customer_id: updated.id,
      full_name: updated.fullName,
      phone: updated.phone,
      email: updated.email,
      company: updated.company,
      status: updated.status,
      message: `Customer '${updated.fullName}' (ID: ${updated.id}) successfully updated in database.`,
    };
  } catch (error: any) {
    console.error("Error in executeUpdateCustomer:", error);
    return { success: false, message: `Database error updating customer: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 4. create_support_ticket
// ─────────────────────────────────────────────────────────────────
export async function executeCreateSupportTicket(args: Record<string, any>): Promise<ToolResult> {
  let customerId = (args.customer_id || args.customerId || "").trim();
  const phone       = (args.phone || args.phone_number || args.phoneNumber || "").trim();
  const subject     = (args.subject || "").trim();
  const description = (args.description || "").trim();
  const priority    = (args.priority || "medium").toLowerCase();
  const status      = (args.status || "open").toLowerCase();
  const category    = (args.category || "general").toLowerCase();
  const orgId       = (args.organization_id || args.organizationId || "").trim();

  if (!subject)     return { success: false, message: "Ticket subject is required." };
  if (!description) return { success: false, message: "Ticket description is required." };
  if (!orgId)       return { success: false, message: "Organization ID is required." };

  try {
    if (!customerId && phone) {
      const cust = await prisma.customer.findUnique({ where: { organizationId_phone: { organizationId: orgId, phone } } });
      if (cust) customerId = cust.id;
    }

    let customerName = "Guest Customer";
    if (customerId) {
      const existingCustomer = await prisma.customer.findUnique({ where: { id: customerId, ...orgFilter(orgId) } });
      if (existingCustomer) {
        customerName = existingCustomer.fullName;
      } else {
        customerId = "";
      }
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        customerId: customerId || null,
        subject,
        description,
        priority: ["low", "medium", "high", "urgent"].includes(priority) ? priority : "medium",
        status:   ["open", "in-progress", "resolved", "closed"].includes(status) ? status : "open",
        category:   ["general", "billing", "technical", "shipping", "returns"].includes(category) ? category : "general",
        organizationId: orgId,
      },
      include: { customer: true },
    });

    return {
      success: true,
      ticket_id: ticket.id,
      customer_id: ticket.customerId,
      customer_name: ticket.customer?.fullName || customerName,
      subject: ticket.subject,
      description: ticket.description,
      priority: ticket.priority,
      status: ticket.status,
      category: ticket.category,
      created_at: ticket.createdAt.toISOString(),
      message: `Support ticket #${ticket.id.slice(0, 8)} successfully created for ${customerName} (Subject: '${ticket.subject}', Priority: ${ticket.priority}).`,
    };
  } catch (error: any) {
    console.error("Error in executeCreateSupportTicket:", error);
    return { success: false, message: `Database error creating support ticket: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 5. get_latest_order
// ─────────────────────────────────────────────────────────────────
export async function executeGetLatestOrder(args: Record<string, any>): Promise<ToolResult> {
  const phone      = (args.phone || args.phone_number || args.phoneNumber || "").trim();
  const customerId = (args.customer_id || args.customerId || "").trim();
  const orgId      = (args.organization_id || args.organizationId || "").trim();

  if (!phone && !customerId) {
    return { success: false, found: false, message: "Please provide the customer's registered phone number to look up their latest order." };
  }
  if (!orgId) {
    return { success: false, found: false, message: "Organization ID is required." };
  }

  try {
    let customer: any = null;
    if (customerId) {
      customer = await prisma.customer.findUnique({ where: { id: customerId, ...orgFilter(orgId) } });
    }
    if (!customer && phone) {
      customer = await prisma.customer.findUnique({ where: { organizationId_phone: { organizationId: orgId, phone } } });
    }

    if (!customer) {
      return {
        success: true,
        found: false,
        message: `No customer found with phone number ${phone}. Please verify the phone number or register first.`,
      };
    }

    const latestOrder = await prisma.order.findFirst({
      where: { customerId: customer.id, organizationId: orgId },
      orderBy: { createdAt: "desc" },
      include: { items: true },
    });

    if (!latestOrder) {
      return {
        success: true,
        found: false,
        customer_id: customer.id,
        customer_name: customer.fullName,
        message: `Customer '${customer.fullName}' has no orders on record yet.`,
      };
    }

    const formatted = formatOrderForVoice(latestOrder);

    return {
      success: true,
      found: true,
      customer_id: customer.id,
      customer_name: customer.fullName,
      ...formatted,
      message: `Latest order for ${customer.fullName}: Order ${latestOrder.orderNumber} placed on ${new Date(latestOrder.createdAt).toDateString()}. Status: ${latestOrder.status}. Total: $${latestOrder.totalAmount.toFixed(2)}. Payment: ${latestOrder.paymentStatus}. ${latestOrder.carrier ? `Carrier: ${latestOrder.carrier}.` : ""} ${latestOrder.trackingNumber ? `Tracking: ${latestOrder.trackingNumber}.` : ""} ${latestOrder.estimatedDelivery ? `Estimated delivery: ${new Date(latestOrder.estimatedDelivery).toDateString()}.` : ""} ${latestOrder.deliveredAt ? `Delivered on: ${new Date(latestOrder.deliveredAt).toDateString()}.` : ""}`.trim(),
    };
  } catch (error: any) {
    console.error("Error in executeGetLatestOrder:", error);
    return { success: false, found: false, message: `Database error fetching latest order: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 6. lookup_order
// ─────────────────────────────────────────────────────────────────
export async function executeLookupOrder(args: Record<string, any>): Promise<ToolResult> {
  const orderId     = (args.order_id || args.orderId || "").toString().trim();
  const orderNumber = (args.order_number || args.orderNumber || "").toString().trim();
  const phone       = (args.phone || "").toString().trim();
  const orgId       = (args.organization_id || args.organizationId || "").trim();

  if (!orderId && !orderNumber && !phone) {
    return { success: false, found: false, message: "Please provide an order ID, order number, or phone number to look up." };
  }
  if (!orgId) {
    return { success: false, found: false, message: "Organization ID is required." };
  }

  try {
    let order: any = null;

    if (orderId) {
      order = await prisma.order.findUnique({
        where: { id: orderId, ...orgFilter(orgId) },
        include: { items: true, customer: true },
      });
    }

    if (!order && orderNumber) {
      order = await prisma.order.findUnique({
        where: { organizationId_orderNumber: { organizationId: orgId, orderNumber } },
        include: { items: true, customer: true },
      });
    }

    if (!order && phone) {
      const customer = await prisma.customer.findUnique({ where: { organizationId_phone: { organizationId: orgId, phone } } });
      if (customer) {
        order = await prisma.order.findFirst({
          where: { customerId: customer.id, organizationId: orgId },
          orderBy: { createdAt: "desc" },
          include: { items: true, customer: true },
        });
      }
    }

    if (!order) {
      return {
        success: true,
        found: false,
        message: `No order found with that information in our database. Please check the order number and try again.`,
      };
    }

    const formatted = formatOrderForVoice(order);

    return {
      success: true,
      found: true,
      customer_name: order.customer?.fullName || "Unknown",
      ...formatted,
      message: `Order ${order.orderNumber}: Status is ${order.status}. Total: $${order.totalAmount.toFixed(2)}. Payment: ${order.paymentStatus}. ${order.carrier ? `Shipped via ${order.carrier}.` : ""} ${order.trackingNumber ? `Tracking: ${order.trackingNumber}.` : ""} ${order.estimatedDelivery ? `Estimated delivery: ${new Date(order.estimatedDelivery).toDateString()}.` : ""} ${order.deliveredAt ? `Delivered: ${new Date(order.deliveredAt).toDateString()}.` : ""}`.trim(),
    };
  } catch (error: any) {
    console.error("Error in executeLookupOrder:", error);
    return { success: false, found: false, message: `Database error looking up order: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 7. get_customer_orders
// ─────────────────────────────────────────────────────────────────
export async function executeGetCustomerOrders(args: Record<string, any>): Promise<ToolResult> {
  const phone      = (args.phone || args.phone_number || args.phoneNumber || "").trim();
  const customerId = (args.customer_id || args.customerId || "").trim();
  const orgId      = (args.organization_id || args.organizationId || "").trim();

  if (!phone && !customerId) {
    return { success: false, found: false, message: "Please provide the customer's phone number to look up their order history." };
  }
  if (!orgId) {
    return { success: false, found: false, message: "Organization ID is required." };
  }

  try {
    let customer: any = null;
    if (customerId) customer = await prisma.customer.findUnique({ where: { id: customerId, ...orgFilter(orgId) } });
    if (!customer && phone) customer = await prisma.customer.findUnique({ where: { organizationId_phone: { organizationId: orgId, phone } } });

    if (!customer) {
      return { success: true, found: false, message: `No customer found with phone ${phone}. Please verify the phone number.` };
    }

    const orders = await prisma.order.findMany({
      where: { customerId: customer.id, organizationId: orgId },
      orderBy: { createdAt: "desc" },
      include: { items: true },
    });

    if (orders.length === 0) {
      return {
        success: true,
        found: true,
        customer_id: customer.id,
        customer_name: customer.fullName,
        order_count: 0,
        orders: [],
        message: `Customer '${customer.fullName}' has no orders on record.`,
      };
    }

    const formattedOrders = orders.map(formatOrderForVoice);

    return {
      success: true,
      found: true,
      customer_id: customer.id,
      customer_name: customer.fullName,
      order_count: orders.length,
      orders: formattedOrders,
      message: `Found ${orders.length} order(s) for ${customer.fullName}. Most recent: Order ${orders[0].orderNumber}, status ${orders[0].status}, placed ${new Date(orders[0].createdAt).toDateString()}.`,
    };
  } catch (error: any) {
    console.error("Error in executeGetCustomerOrders:", error);
    return { success: false, found: false, message: `Database error fetching orders: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 8. create_order
// ─────────────────────────────────────────────────────────────────
export async function executeCreateOrder(args: Record<string, any>): Promise<ToolResult> {
  const phone        = (args.phone || "").trim();
  const customerId   = (args.customer_id || args.customerId || "").trim();
  const productName  = (args.product_name || args.productName || "").trim();
  const quantity     = parseInt(args.quantity || "1", 10) || 1;
  const unitPrice    = parseFloat(args.unit_price || args.unitPrice || args.price || "0");
  const deliveryMethod = (args.delivery_method || args.deliveryMethod || "standard").trim();
  const deliveryAddress = (args.delivery_address || args.deliveryAddress || "").trim();
  const orgId        = (args.organization_id || args.organizationId || "").trim();

  if (!productName) return { success: false, message: "Product name is required to create an order." };
  if (unitPrice <= 0) return { success: false, message: "Valid unit price is required to create an order." };
  if (!orgId)       return { success: false, message: "Organization ID is required." };

  try {
    let customer: any = null;
    if (customerId) customer = await prisma.customer.findUnique({ where: { id: customerId, ...orgFilter(orgId) } });
    if (!customer && phone) customer = await prisma.customer.findUnique({ where: { organizationId_phone: { organizationId: orgId, phone } } });
    if (!customer) return { success: false, message: "Customer not found. Please register the customer first before creating an order." };

    const lastOrder = await prisma.order.findFirst({
      orderBy: { createdAt: "desc" },
      select: { orderNumber: true },
    });
    let nextNum = 2001;
    if (lastOrder?.orderNumber) {
      const match = lastOrder.orderNumber.match(/(\d+)$/);
      if (match) nextNum = Math.max(2001, parseInt(match[1], 10) + 1);
    }
    const orderNumber = `ORD-${nextNum.toString().padStart(4, "0")}`;
    const totalAmount = unitPrice * quantity;

    const order = await prisma.order.create({
      data: {
        customerId: customer.id,
        orderNumber,
        status: "pending",
        paymentStatus: "unpaid",
        totalAmount,
        currency: "USD",
        deliveryMethod,
        deliveryAddress: deliveryAddress || null,
        notes: deliveryAddress || null,
        organizationId: orgId,
        items: {
          create: [{
            productName,
            quantity,
            unitPrice,
            totalPrice: totalAmount,
          }],
        },
      },
      include: { items: true },
    });

    return {
      success: true,
      order_id: order.id,
      order_number: order.orderNumber,
      customer_id: customer.id,
      customer_name: customer.fullName,
      product: productName,
      quantity,
      total_amount: `$${order.totalAmount.toFixed(2)}`,
      status: order.status,
      payment_status: order.paymentStatus,
      message: `Order ${order.orderNumber} created for ${customer.fullName}. Product: ${productName} x${quantity}. Total: $${order.totalAmount.toFixed(2)}. Status: Pending payment.`,
    };
  } catch (error: any) {
    console.error("Error in executeCreateOrder:", error);
    return { success: false, message: `Database error creating order: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 9. update_order
// ─────────────────────────────────────────────────────────────────
export async function executeUpdateOrder(args: Record<string, any>): Promise<ToolResult> {
  const orderId     = (args.order_id || args.orderId || "").trim();
  const orderNumber = (args.order_number || args.orderNumber || "").trim();
  const newStatus   = (args.status || "").trim();
  const paymentStatus = (args.payment_status || args.paymentStatus || "").trim();
  const trackingNumber = (args.tracking_number || args.trackingNumber || "").trim();
  const carrier     = (args.carrier || "").trim();
  const orgId       = (args.organization_id || args.organizationId || "").trim();

  if (!orderId && !orderNumber) {
    return { success: false, message: "Order ID or order number is required to update an order." };
  }
  if (!orgId)       return { success: false, message: "Organization ID is required." };

  try {
    let order: any = null;
    if (orderId) order = await prisma.order.findUnique({ where: { id: orderId, ...orgFilter(orgId) } });
    if (!order && orderNumber) order = await prisma.order.findUnique({ where: { organizationId_orderNumber: { organizationId: orgId, orderNumber } } });

    if (!order) return { success: false, message: `Order not found. Cannot update.` };

    const validStatuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"];
    const validPayment  = ["unpaid", "paid", "refunded", "partial"];

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        ...(newStatus    && validStatuses.includes(newStatus)  && { status: newStatus }),
        ...(paymentStatus && validPayment.includes(paymentStatus) && { paymentStatus }),
        ...(trackingNumber && { trackingNumber }),
        ...(carrier      && { carrier }),
        ...(newStatus === "delivered" && { deliveredAt: new Date() }),
      },
      include: { items: true, customer: true },
    });

    return {
      success: true,
      order_id: updated.id,
      order_number: updated.orderNumber,
      status: updated.status,
      payment_status: updated.paymentStatus,
      tracking_number: updated.trackingNumber,
      carrier: updated.carrier,
      message: `Order ${updated.orderNumber} updated successfully. Status: ${updated.status}. Payment: ${updated.paymentStatus}.`,
    };
  } catch (error: any) {
    console.error("Error in executeUpdateOrder:", error);
    return { success: false, message: `Database error updating order: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 10. lookup_support_ticket
// ─────────────────────────────────────────────────────────────────
export async function executeLookupSupportTicket(args: Record<string, any>): Promise<ToolResult> {
  const ticketId = (args.ticket_id || args.ticketId || "").trim();
  const phone    = (args.phone || "").trim();
  const orgId    = (args.organization_id || args.organizationId || "").trim();

  if (!ticketId && !phone) {
    return { success: false, found: false, message: "Please provide a ticket ID or phone number to look up a support ticket." };
  }
  if (!orgId) {
    return { success: false, found: false, message: "Organization ID is required." };
  }

  try {
    let ticket: any = null;

    if (ticketId) {
      ticket = await prisma.supportTicket.findUnique({
        where: { id: ticketId, ...orgFilter(orgId) },
        include: { customer: true },
      });
    }

    if (!ticket && phone) {
      const customer = await prisma.customer.findUnique({ where: { organizationId_phone: { organizationId: orgId, phone } } });
      if (customer) {
        ticket = await prisma.supportTicket.findFirst({
          where: { customerId: customer.id, organizationId: orgId },
          orderBy: { createdAt: "desc" },
          include: { customer: true },
        });
      }
    }

    if (!ticket) {
      return { success: true, found: false, message: "No support ticket found with that information." };
    }

    return {
      success: true,
      found: true,
      ticket_id: ticket.id,
      customer_name: ticket.customer?.fullName || "Guest",
      subject: ticket.subject,
      description: ticket.description,
      priority: ticket.priority,
      status: ticket.status,
      category: ticket.category,
      created_at: new Date(ticket.createdAt).toDateString(),
      updated_at: new Date(ticket.updatedAt).toDateString(),
      message: `Support ticket #${ticket.id.slice(0, 8)}: "${ticket.subject}" — Status: ${ticket.status}, Priority: ${ticket.priority}. Created: ${new Date(ticket.createdAt).toDateString()}.`,
    };
  } catch (error: any) {
    console.error("Error in executeLookupSupportTicket:", error);
    return { success: false, found: false, message: `Database error looking up ticket: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 11. update_support_ticket
// ─────────────────────────────────────────────────────────────────
export async function executeUpdateSupportTicket(args: Record<string, any>): Promise<ToolResult> {
  const ticketId  = (args.ticket_id || args.ticketId || "").trim();
  const newStatus = (args.status || "").trim();
  const priority  = (args.priority || "").trim();
  const orgId     = (args.organization_id || args.organizationId || "").trim();

  if (!ticketId) return { success: false, message: "Ticket ID is required to update a support ticket." };
  if (!orgId)    return { success: false, message: "Organization ID is required." };

  try {
    const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId, ...orgFilter(orgId) } });
    if (!ticket) return { success: false, message: `Ticket not found with ID: ${ticketId}` };

    const validStatuses  = ["open", "in-progress", "resolved", "closed"];
    const validPriority  = ["low", "medium", "high", "urgent"];

    const updated = await prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        ...(newStatus && validStatuses.includes(newStatus) && { status: newStatus }),
        ...(priority  && validPriority.includes(priority)  && { priority }),
      },
    });

    return {
      success: true,
      ticket_id: updated.id,
      status: updated.status,
      priority: updated.priority,
      message: `Support ticket #${updated.id.slice(0, 8)} updated. Status: ${updated.status}, Priority: ${updated.priority}.`,
    };
  } catch (error: any) {
    console.error("Error in executeUpdateSupportTicket:", error);
    return { success: false, message: `Database error updating ticket: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 12. create_lead
// ─────────────────────────────────────────────────────────────────
export async function executeCreateLead(args: Record<string, any>): Promise<ToolResult> {
  const fullName = (args.full_name || args.fullName || args.name || "").trim();
  const phone    = (args.phone || args.phone_number || args.phoneNumber || "").trim();
  const email    = (args.email || "").trim() || null;
  const company  = (args.company || "").trim() || null;
  const source   = (args.source || "").trim() || null;
  const orgId    = (args.organization_id || args.organizationId || "").trim();
  const assignedToId = (args.assigned_to_id || args.assignedToId || "").trim() || null;

  if (!fullName) return { success: false, message: "Lead full name is required." };
  if (!orgId)    return { success: false, message: "Organization ID is required." };

  try {
    const created = await prisma.lead.create({
      data: {
        fullName,
        phone,
        email,
        company,
        source,
        status: "new",
        score: 0,
        organizationId: orgId,
        ...(assignedToId && { assignedToId }),
      },
    });

    return {
      success: true,
      lead_id: created.id,
      full_name: created.fullName,
      phone: created.phone,
      email: created.email,
      company: created.company,
      status: created.status,
      score: created.score,
      message: `Lead '${created.fullName}' created successfully (Lead ID: ${created.id}).`,
    };
  } catch (error: any) {
    console.error("Error in executeCreateLead:", error);
    return { success: false, message: `Database error creating lead: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 13. lookup_lead
// ─────────────────────────────────────────────────────────────────
export async function executeLookupLead(args: Record<string, any>): Promise<ToolResult> {
  const leadId   = (args.lead_id || args.leadId || "").trim();
  const phone    = (args.phone || args.phone_number || args.phoneNumber || "").trim();
  const email    = (args.email || "").trim();
  const orgId    = (args.organization_id || args.organizationId || "").trim();

  if (!leadId && !phone && !email) {
    return { success: false, found: false, message: "Please provide a lead ID, phone, or email to look up a lead." };
  }
  if (!orgId)    return { success: false, found: false, message: "Organization ID is required." };

  try {
    let lead: any = null;

    if (leadId) {
      lead = await prisma.lead.findUnique({
        where: { id: leadId, ...orgFilter(orgId) },
      });
    }

    if (!lead && phone) {
      lead = await prisma.lead.findFirst({
        where: { organizationId: orgId, phone },
      });
    }

    if (!lead && email) {
      lead = await prisma.lead.findFirst({
        where: { organizationId: orgId, email },
      });
    }

    if (!lead) {
      return { success: true, found: false, message: "No lead found with that information." };
    }

    return {
      success: true,
      found: true,
      lead_id: lead.id,
      full_name: lead.fullName,
      phone: lead.phone,
      email: lead.email,
      company: lead.company,
      status: lead.status,
      score: lead.score,
      source: lead.source,
      assigned_to_id: lead.assignedToId,
      converted_at: lead.convertedAt,
      message: `Lead '${lead.fullName}' — Status: ${lead.status}, Score: ${lead.score}, Source: ${lead.source || "N/A"}.`,
    };
  } catch (error: any) {
    console.error("Error in executeLookupLead:", error);
    return { success: false, found: false, message: `Database error looking up lead: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 14. update_lead
// ─────────────────────────────────────────────────────────────────
export async function executeUpdateLead(args: Record<string, any>): Promise<ToolResult> {
  const leadId   = (args.lead_id || args.leadId || "").trim();
  const status   = (args.status || "").trim();
  const score    = args.score !== undefined ? parseInt(args.score, 10) : undefined;
  const orgId    = (args.organization_id || args.organizationId || "").trim();

  if (!leadId) return { success: false, message: "Lead ID is required to update a lead." };
  if (!orgId)  return { success: false, message: "Organization ID is required." };

  const validStatuses = ["new", "contacted", "qualified", "unqualified", "converted", "lost"];

  try {
    const lead = await prisma.lead.findUnique({ where: { id: leadId, ...orgFilter(orgId) } });
    if (!lead) return { success: false, message: `Lead not found with ID: ${leadId}` };

    const data: any = {};
    if (status && validStatuses.includes(status)) data.status = status;
    if (score !== undefined && !isNaN(score)) data.score = score;
    if (status === "converted") data.convertedAt = new Date();

    const updated = await prisma.lead.update({
      where: { id: leadId },
      data,
    });

    return {
      success: true,
      lead_id: updated.id,
      status: updated.status,
      score: updated.score,
      message: `Lead #${updated.id.slice(0, 8)} updated. Status: ${updated.status}, Score: ${updated.score}.`,
    };
  } catch (error: any) {
    console.error("Error in executeUpdateLead:", error);
    return { success: false, message: `Database error updating lead: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 15. convert_lead
// ─────────────────────────────────────────────────────────────────
export async function executeConvertLead(args: Record<string, any>): Promise<ToolResult> {
  const leadId   = (args.lead_id || args.leadId || "").trim();
  const orgId    = (args.organization_id || args.organizationId || "").trim();

  if (!leadId) return { success: false, message: "Lead ID is required to convert a lead." };
  if (!orgId)  return { success: false, message: "Organization ID is required." };

  try {
    const lead = await prisma.lead.findUnique({ where: { id: leadId, ...orgFilter(orgId) } });
    if (!lead) return { success: false, message: `Lead not found with ID: ${leadId}` };
    if (lead.status === "converted") return { success: false, message: "Lead is already converted." };

    // Create customer from lead
    const customer = await prisma.customer.create({
      data: {
        fullName: lead.fullName,
        phone: lead.phone,
        email: lead.email,
        company: lead.company,
        status: "active",
        organizationId: orgId,
      },
    });

    // Mark lead as converted and link customer
    const updated = await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: "converted",
        convertedAt: new Date(),
      },
    });

    return {
      success: true,
      lead_id: updated.id,
      customer_id: customer.id,
      customer_name: customer.fullName,
      phone: customer.phone,
      email: customer.email,
      company: customer.company,
      message: `Lead '${lead.fullName}' converted to customer '${customer.fullName}' (Customer ID: ${customer.id}).`,
    };
  } catch (error: any) {
    console.error("Error in executeConvertLead:", error);
    return { success: false, message: `Database error converting lead: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 16. create_pipeline
// ─────────────────────────────────────────────────────────────────
export async function executeCreatePipeline(args: Record<string, any>): Promise<ToolResult> {
  const name   = (args.name || "").trim();
  const orgId  = (args.organization_id || args.organizationId || "").trim();

  if (!name) return { success: false, message: "Pipeline name is required." };
  if (!orgId) return { success: false, message: "Organization ID is required." };

  try {
    const created = await prisma.pipeline.create({
      data: {
        name,
        organizationId: orgId,
        isDefault: false,
      },
    });

    return {
      success: true,
      pipeline_id: created.id,
      name: created.name,
      message: `Pipeline '${created.name}' created successfully.`,
    };
  } catch (error: any) {
    console.error("Error in executeCreatePipeline:", error);
    return { success: false, message: `Database error creating pipeline: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 17. lookup_pipeline
// ─────────────────────────────────────────────────────────────────
export async function executeLookupPipeline(args: Record<string, any>): Promise<ToolResult> {
  const orgId = (args.organization_id || args.organizationId || "").trim();

  if (!orgId) return { success: false, message: "Organization ID is required." };

  try {
    const pipelines = await prisma.pipeline.findMany({
      where: { organizationId: orgId },
      include: { stages: { orderBy: { order: "asc" } } },
      orderBy: { createdAt: "desc" },
    });

    return {
      success: true,
      pipelines: pipelines.map((p) => ({
        id: p.id,
        name: p.name,
        isDefault: p.isDefault,
        stageCount: p.stages.length,
        stages: p.stages.map((s) => ({ id: s.id, name: s.name, order: s.order, probability: s.probability, isClosed: s.isClosed, isWon: s.isWon, color: s.color })),
      })),
      message: `Found ${pipelines.length} pipeline(s).`,
    };
  } catch (error: any) {
    console.error("Error in executeLookupPipeline:", error);
    return { success: false, message: `Database error looking up pipelines: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 18. create_pipeline_stage
// ─────────────────────────────────────────────────────────────────
export async function executeCreatePipelineStage(args: Record<string, any>): Promise<ToolResult> {
  const pipelineId = (args.pipeline_id || args.pipelineId || "").trim();
  const name       = (args.name || "").trim();
  const order      = args.order !== undefined ? parseInt(args.order, 10) : undefined;
  const probability = args.probability !== undefined ? parseInt(args.probability, 10) : 0;
  const isClosed   = args.isClosed === true;
  const isWon      = args.isWon === true;
  const color      = (args.color || "").trim() || null;
  const orgId      = (args.organization_id || args.organizationId || "").trim();

  if (!pipelineId) return { success: false, message: "Pipeline ID is required." };
  if (!name)       return { success: false, message: "Stage name is required." };

  try {
    const pipeline = await prisma.pipeline.findFirst({
      where: orgId ? { id: pipelineId, organizationId: orgId } : { id: pipelineId },
    });
    if (!pipeline) return { success: false, message: "Pipeline not found." };

    const maxOrder = await prisma.pipelineStage.aggregate({
      where: { pipelineId },
      _max: { order: true },
    });
    const stageOrder = order !== undefined ? order : (maxOrder._max.order || 0) + 1;

    const created = await prisma.pipelineStage.create({
      data: {
        pipelineId,
        name,
        order: stageOrder,
        probability,
        isClosed,
        isWon,
        color,
      },
    });

    return {
      success: true,
      stage_id: created.id,
      pipeline_id: created.pipelineId,
      name: created.name,
      order: created.order,
      probability: created.probability,
      message: `Stage '${created.name}' added to pipeline.`,
    };
  } catch (error: any) {
    console.error("Error in executeCreatePipelineStage:", error);
    return { success: false, message: `Database error creating pipeline stage: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 19. create_deal
// ─────────────────────────────────────────────────────────────────
export async function executeCreateDeal(args: Record<string, any>): Promise<ToolResult> {
  const name           = (args.name || "").trim();
  const pipelineId     = (args.pipeline_id || args.pipelineId || "").trim();
  const stageId        = (args.stage_id || args.stageId || "").trim();
  const customerId     = (args.customer_id || args.customerId || "").trim() || null;
  const leadId         = (args.lead_id || args.leadId || "").trim() || null;
  const value          = args.value !== undefined ? parseFloat(args.value) : 0;
  const probability    = args.probability !== undefined ? parseInt(args.probability, 10) : 0;
  const expectedClose  = args.expected_close_date || args.expectedCloseDate || null;
  const orgId          = (args.organization_id || args.organizationId || "").trim();
  const assignedToId   = (args.assigned_to_id || args.assignedToId || "").trim() || null;

  if (!name) return { success: false, message: "Deal name is required." };
  if (!pipelineId) return { success: false, message: "Pipeline ID is required." };
  if (!orgId) return { success: false, message: "Organization ID is required." };

  try {
    const created = await prisma.deal.create({
      data: {
        name,
        pipelineId,
        stageId,
        ...(customerId && { customerId }),
        ...(leadId && { leadId }),
        value: value || 0,
        probability: probability || 0,
        ...(expectedClose && { expectedCloseDate: new Date(expectedClose) }),
        organizationId: orgId,
        ...(assignedToId && { assignedToId }),
      },
    });

    return {
      success: true,
      deal_id: created.id,
      name: created.name,
      value: created.value,
      status: created.stageId,
      message: `Deal '${created.name}' created successfully (Value: $${created.value.toFixed(2)}).`,
    };
  } catch (error: any) {
    console.error("Error in executeCreateDeal:", error);
    return { success: false, message: `Database error creating deal: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 20. lookup_deal
// ─────────────────────────────────────────────────────────────────
export async function executeLookupDeal(args: Record<string, any>): Promise<ToolResult> {
  const dealId   = (args.deal_id || args.dealId || "").trim();
  const orgId    = (args.organization_id || args.organizationId || "").trim();

  if (!dealId) return { success: false, found: false, message: "Deal ID is required to look up a deal." };
  if (!orgId)  return { success: false, found: false, message: "Organization ID is required." };

  try {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId, ...orgFilter(orgId) },
      include: {
        pipeline: true,
        stage: true,
        customer: true,
        lead: true,
      },
    });

    if (!deal) {
      return { success: true, found: false, message: "No deal found with that information." };
    }

    return {
      success: true,
      found: true,
      deal_id: deal.id,
      name: deal.name,
      value: deal.value,
      probability: deal.probability,
      pipeline: deal.pipeline?.name,
      stage: deal.stage?.name,
      customer: deal.customer?.fullName || null,
      lead: deal.lead?.fullName || null,
      status: deal.stage?.isWon ? "won" : deal.stage?.isClosed ? "closed" : "open",
      message: `Deal '${deal.name}' — Value: $${deal.value.toFixed(2)}, Stage: ${deal.stage?.name || "N/A"}, Probability: ${deal.probability}%.`,
    };
  } catch (error: any) {
    console.error("Error in executeLookupDeal:", error);
    return { success: false, found: false, message: `Database error looking up deal: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 21. update_deal
// ─────────────────────────────────────────────────────────────────
export async function executeUpdateDeal(args: Record<string, any>): Promise<ToolResult> {
  const dealId    = (args.deal_id || args.dealId || "").trim();
  const stageId   = (args.stage_id || args.stageId || "").trim();
  const value     = args.value !== undefined ? parseFloat(args.value) : undefined;
  const probability = args.probability !== undefined ? parseInt(args.probability, 10) : undefined;
  const orgId     = (args.organization_id || args.organizationId || "").trim();

  if (!dealId) return { success: false, message: "Deal ID is required to update a deal." };
  if (!orgId)  return { success: false, message: "Organization ID is required." };

  try {
    const deal = await prisma.deal.findUnique({ where: { id: dealId, ...orgFilter(orgId) } });
    if (!deal) return { success: false, message: `Deal not found with ID: ${dealId}` };

    const data: any = {};
    if (stageId) data.stageId = stageId;
    if (value !== undefined && !isNaN(value)) data.value = value;
    if (probability !== undefined && !isNaN(probability)) data.probability = probability;

    const updated = await prisma.deal.update({
      where: { id: dealId },
      data,
      include: { stage: true },
    });

    return {
      success: true,
      deal_id: updated.id,
      name: updated.name,
      value: updated.value,
      probability: updated.probability,
      stage: updated.stage?.name,
      message: `Deal #${updated.id.slice(0, 8)} updated.`,
    };
  } catch (error: any) {
    console.error("Error in executeUpdateDeal:", error);
    return { success: false, message: `Database error updating deal: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 22. create_activity
// ─────────────────────────────────────────────────────────────────
export async function executeCreateActivity(args: Record<string, any>): Promise<ToolResult> {
  const type        = (args.type || "note").trim();
  const subject     = (args.subject || "").trim();
  const description = (args.description || "").trim();
  const entityType  = (args.entity_type || args.entityType || "").trim();
  const entityId    = (args.entity_id || args.entityId || "").trim();
  const userId      = (args.user_id || args.userId || "").trim() || null;
  const orgId       = (args.organization_id || args.organizationId || "").trim();

  if (!type) return { success: false, message: "Activity type is required." };
  if (!subject) return { success: false, message: "Activity subject is required." };
  if (!entityType || !entityId) return { success: false, message: "Entity type and entity ID are required." };
  if (!orgId) return { success: false, message: "Organization ID is required." };

  const validTypes = ["call", "email", "meeting", "note", "task", "ticket", "order", "deal_stage_change"];
  if (!validTypes.includes(type)) return { success: false, message: `Invalid activity type. Must be one of: ${validTypes.join(", ")}.` };

  // Map entityType to the correct FK column
  const entityFieldMap: Record<string, string> = {
    customer: "customerId",
    lead: "leadId",
    deal: "dealId",
    ticket: "ticketId",
    order: "orderId",
  };
  const entityField = entityFieldMap[entityType];
  if (!entityField) return { success: false, message: `Invalid entity type: ${entityType}` };

  try {
    const created = await prisma.activity.create({
      data: {
        type,
        subject,
        description,
        entityType,
        entityId,
        [entityField]: entityId,
        ...(userId && { userId }),
        organizationId: orgId,
      },
    });

    return {
      success: true,
      activity_id: created.id,
      type: created.type,
      subject: created.subject,
      message: `Activity '${created.subject}' created successfully.`,
    };
  } catch (error: any) {
    console.error("Error in executeCreateActivity:", error);
    return { success: false, message: `Database error creating activity: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 23. lookup_activity
// ─────────────────────────────────────────────────────────────────
export async function executeLookupActivity(args: Record<string, any>): Promise<ToolResult> {
  const entityType = (args.entity_type || args.entityType || "").trim();
  const entityId   = (args.entity_id || args.entityId || "").trim();
  const orgId      = (args.organization_id || args.organizationId || "").trim();

  if (!orgId) return { success: false, message: "Organization ID is required." };

  try {
    let entityField: string | undefined;
    const where: any = { organizationId: orgId };
    if (entityType && entityId) {
      const entityFieldMap: Record<string, string> = {
        customer: "customerId",
        lead: "leadId",
        deal: "dealId",
        ticket: "ticketId",
        order: "orderId",
      };
      entityField = entityFieldMap[entityType];
      if (entityField) {
        where[entityField] = entityId;
      }
    }

    const activities = await prisma.activity.findMany({
      where,
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });

    return {
      success: true,
      activities: activities.map((a) => ({
        id: a.id,
        type: a.type,
        subject: a.subject,
        description: a.description,
        entityType: a.entityType,
        entityId: a.entityId,
        entityField,
        user: a.user?.name,
        createdAt: new Date(a.createdAt).toDateString(),
      })),
      count: activities.length,
      message: `Found ${activities.length} activity(ies).`,
    };
  } catch (error: any) {
    console.error("Error in executeLookupActivity:", error);
    return { success: false, message: `Database error looking up activities: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 24. lookup_employee (HCM)
// ─────────────────────────────────────────────────────────────────
export async function executeLookupEmployee(args: Record<string, any>): Promise<ToolResult> {
  const query = (args.query || args.name || args.email || args.employee_id || "").trim();
  const orgId = (args.organization_id || args.organizationId || "").trim();
  if (!orgId) return { success: false, message: "Organization ID is required." };
  if (!query) return { success: false, message: "Employee name, email, or employee ID is required." };

  try {
    const employee = await prisma.employee.findFirst({
      where: {
        organizationId: orgId,
        OR: [
          { employeeId: query },
          { email: query.toLowerCase() },
          { workEmail: query.toLowerCase() },
          { firstName: { contains: query, mode: "insensitive" } },
          { lastName: { contains: query, mode: "insensitive" } },
        ],
      },
      include: {
        department: { select: { name: true } },
        designation: { select: { name: true } },
        branch: { select: { name: true } },
      },
    });
    if (!employee) return { success: false, found: false, message: `No employee found matching '${query}'.` };

    return {
      success: true,
      found: true,
      employee: {
        id: employee.id,
        employee_id: employee.employeeId,
        name: `${employee.firstName} ${employee.lastName}`,
        department: employee.department?.name || null,
        designation: employee.designation?.name || null,
        branch: employee.branch?.name || null,
        employment_status: employee.employmentStatus,
      },
      message: `Found employee ${employee.firstName} ${employee.lastName} (${employee.employeeId}) in ${employee.department?.name || "General"}.`,
    };
  } catch (error: any) {
    return { success: false, message: `Database error looking up employee: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 25. get_leave_balance (HCM)
// ─────────────────────────────────────────────────────────────────
export async function executeGetLeaveBalance(args: Record<string, any>): Promise<ToolResult> {
  const employeeId = (args.employee_id || args.employeeId || "").trim();
  const orgId = (args.organization_id || args.organizationId || "").trim();
  if (!orgId) return { success: false, message: "Organization ID is required." };
  if (!employeeId) return { success: false, message: "Employee ID is required." };

  try {
    const balances = await prisma.leaveBalance.findMany({
      where: { organizationId: orgId, employeeId },
      include: { leaveType: { select: { name: true } } },
    });
    return {
      success: true,
      balances: balances.map((b) => ({
        leave_type: b.leaveType.name,
        year: b.year,
        available_days: b.totalAllowance + b.carriedOver - b.usedAllowance - b.pendingAllowance,
      })),
      message: `Found ${balances.length} leave balance record(s).`,
    };
  } catch (error: any) {
    return { success: false, message: `Database error fetching leave balance: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 26. create_leave_request (HCM)
// ─────────────────────────────────────────────────────────────────
export async function executeCreateLeaveRequest(args: Record<string, any>): Promise<ToolResult> {
  const employeeId = (args.employee_id || args.employeeId || "").trim();
  const leaveTypeId = (args.leave_type_id || args.leaveTypeId || "").trim();
  const startDate = args.start_date || args.startDate;
  const endDate = args.end_date || args.endDate;
  const days = Number(args.days || 1);
  const reason = (args.reason || "").trim() || null;
  const orgId = (args.organization_id || args.organizationId || "").trim();

  if (!orgId || !employeeId || !leaveTypeId || !startDate || !endDate) {
    return { success: false, message: "organizationId, employeeId, leaveTypeId, startDate, and endDate are required." };
  }

  try {
    const emp = await prisma.employee.findFirst({ where: { id: employeeId, organizationId: orgId } });
    const lt = await prisma.leaveType.findFirst({ where: { id: leaveTypeId, organizationId: orgId } });
    if (!emp || !lt) return { success: false, message: "Employee or LeaveType not found in organization." };

    const created = await prisma.leaveRequest.create({
      data: {
        organizationId: orgId,
        employeeId,
        leaveTypeId,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        days,
        reason,
      },
    });
    return {
      success: true,
      leave_request_id: created.id,
      status: created.status,
      message: `Leave request for ${days} day(s) submitted and pending approval.`,
    };
  } catch (error: any) {
    return { success: false, message: `Database error creating leave request: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 27. get_hcm_summary (HCM)
// ─────────────────────────────────────────────────────────────────
export async function executeGetHcmSummary(args: Record<string, any>): Promise<ToolResult> {
  const orgId = (args.organization_id || args.organizationId || "").trim();
  if (!orgId) return { success: false, message: "Organization ID is required." };

  try {
    const [employees, departments, openJobs, pendingLeaves] = await Promise.all([
      prisma.employee.count({ where: { organizationId: orgId, isActive: true } }),
      prisma.department.count({ where: { organizationId: orgId, isActive: true } }),
      prisma.jobPosting.count({ where: { organizationId: orgId, status: "published" } }),
      prisma.leaveRequest.count({ where: { organizationId: orgId, status: "pending" } }),
    ]);

    return {
      success: true,
      summary: { employees, departments, open_jobs: openJobs, pending_leaves: pendingLeaves },
      message: `Organization has ${employees} active employees across ${departments} departments, ${openJobs} open jobs, and ${pendingLeaves} pending leave requests.`,
    };
  } catch (error: any) {
    return { success: false, message: `Database error fetching HCM summary: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 28. list_workflows (Automation)
// ─────────────────────────────────────────────────────────────────
export async function executeListWorkflows(args: Record<string, any>): Promise<ToolResult> {
  const orgId = (args.organization_id || args.organizationId || "").trim();
  if (!orgId) return { success: false, message: "Organization ID is required." };

  try {
    const workflows = await prisma.workflow.findMany({
      where: { organizationId: orgId },
      select: { id: true, name: true, description: true, isActive: true, triggerType: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return {
      success: true,
      workflows,
      count: workflows.length,
      message: workflows.length
        ? `Found ${workflows.length} workflow(s): ${workflows.map((w) => w.name).join(", ")}.`
        : "No workflows found in this organization.",
    };
  } catch (error: any) {
    return { success: false, message: `Database error listing workflows: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 29. trigger_workflow (Automation)
// ─────────────────────────────────────────────────────────────────
export async function executeTriggerWorkflow(args: Record<string, any>): Promise<ToolResult> {
  const orgId = (args.organization_id || args.organizationId || "").trim();
  const workflowId = (args.workflow_id || args.workflowId || "").trim();
  const workflowName = (args.name || "").trim();
  if (!orgId) return { success: false, message: "Organization ID is required." };
  if (!workflowId && !workflowName) {
    return { success: false, message: "Provide workflow_id or name to trigger a workflow." };
  }

  try {
    const workflow = await prisma.workflow.findFirst({
      where: {
        organizationId: orgId,
        ...(workflowId
          ? { id: workflowId }
          : { name: { contains: workflowName, mode: "insensitive" } }),
      },
      include: { steps: { orderBy: { order: "asc" } } },
    });

    if (!workflow) {
      return { success: false, message: "Workflow not found in this organization." };
    }
    if (!workflow.isActive) {
      return { success: false, message: `Workflow '${workflow.name}' is currently inactive.` };
    }

    const inputData = args.input && typeof args.input === "object" ? args.input : {};
    const run = await prisma.workflowRun.create({
      data: {
        organizationId: orgId,
        workflowId: workflow.id,
        status: "running",
        input: inputData as any,
        currentStep: 0,
      },
    });

    const { runWorkflowSteps } = await import("@/lib/workflow-engine");
    await runWorkflowSteps(run.id, workflow.steps, inputData, orgId, 0);

    const updatedRun = await prisma.workflowRun.findUnique({ where: { id: run.id } });
    return {
      success: updatedRun?.status !== "failed",
      run_id: run.id,
      workflow_name: workflow.name,
      status: updatedRun?.status || "completed",
      message: `Workflow '${workflow.name}' executed with status: ${updatedRun?.status || "completed"}.`,
    };
  } catch (error: any) {
    return { success: false, message: `Error triggering workflow: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 30. search_knowledge_base (Knowledge Base)
// ─────────────────────────────────────────────────────────────────
export async function executeSearchKnowledgeBase(args: Record<string, any>): Promise<ToolResult> {
  const orgId = (args.organization_id || args.organizationId || "").trim();
  const query = (args.query || "").trim();
  if (!orgId) return { success: false, message: "Organization ID is required." };
  if (!query) return { success: false, message: "Search query is required." };

  try {
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t: string) => t.length > 2)
      .slice(0, 6);

    const docs = await prisma.document.findMany({
      where: { organizationId: orgId, status: "ready" },
      select: { title: true, metadata: true },
      take: 25,
      orderBy: { createdAt: "desc" },
    });

    const matches: Array<{ title: string; snippet: string; score: number }> = [];
    for (const doc of docs) {
      const meta = (doc.metadata as any) || {};
      const chunks: Array<{ content: string }> = Array.isArray(meta.chunks)
        ? meta.chunks
        : meta.textPreview
        ? [{ content: meta.textPreview }]
        : [];
      for (const chunk of chunks) {
        if (!chunk?.content) continue;
        const lower = chunk.content.toLowerCase();
        const score = terms.reduce((acc: number, term: string) => acc + (lower.includes(term) ? 1 : 0), 0);
        if (score > 0 || (terms.length === 0 && chunk.content.trim())) {
          matches.push({
            title: doc.title,
            snippet: chunk.content.slice(0, 400),
            score,
          });
        }
      }
      if (chunks.length === 0 && doc.title.toLowerCase().includes(query.toLowerCase())) {
        matches.push({ title: doc.title, snippet: doc.title, score: 1 });
      }
    }

    matches.sort((a, b) => b.score - a.score);
    const top = matches.slice(0, 3);

    return {
      success: true,
      results: top,
      message: top.length
        ? `Found ${top.length} matching knowledge base excerpt(s).`
        : "No matching documents found in the organization's knowledge base.",
    };
  } catch (error: any) {
    return { success: false, message: `Error searching knowledge base: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 31. get_finance_summary (Finance)
// ─────────────────────────────────────────────────────────────────
export async function executeGetFinanceSummary(args: Record<string, any>): Promise<ToolResult> {
  const orgId = (args.organization_id || args.organizationId || "").trim();
  if (!orgId) return { success: false, message: "Organization ID is required." };

  try {
    const { generateFinancialStatements } = await import("@/lib/finance");
    const statements = await generateFinancialStatements(orgId);
    const [arDue, apDue, bankSum] = await Promise.all([
      prisma.arInvoice.aggregate({
        where: { organizationId: orgId, status: { in: ["sent", "partially_paid", "overdue"] } },
        _sum: { amountDueCents: true },
      }),
      prisma.apBill.aggregate({
        where: { organizationId: orgId, status: { in: ["sent", "partially_paid", "overdue"] } },
        _sum: { amountDueCents: true },
      }),
      prisma.bankAccount.aggregate({
        where: { organizationId: orgId, isActive: true },
        _sum: { currentBalanceCents: true },
      }),
    ]);

    const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;
    return {
      success: true,
      revenue: fmt(statements.profitAndLoss.totalRevenueCents),
      expenses: fmt(statements.profitAndLoss.totalExpenseCents),
      net_income: fmt(statements.profitAndLoss.netIncomeCents),
      ar_outstanding: fmt(arDue._sum.amountDueCents || 0),
      ap_outstanding: fmt(apDue._sum.amountDueCents || 0),
      bank_balance: fmt(bankSum._sum.currentBalanceCents || 0),
      trial_balanced: statements.trialBalance.isBalanced,
      message: `Finance summary: Revenue ${fmt(statements.profitAndLoss.totalRevenueCents)}, Expenses ${fmt(statements.profitAndLoss.totalExpenseCents)}, Net Income ${fmt(statements.profitAndLoss.netIncomeCents)}, AR Due ${fmt(arDue._sum.amountDueCents || 0)}, AP Due ${fmt(apDue._sum.amountDueCents || 0)}.`,
    };
  } catch (error: any) {
    return { success: false, message: `Error fetching finance summary: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 32. lookup_ar_invoices (Finance)
// ─────────────────────────────────────────────────────────────────
export async function executeLookupArInvoices(args: Record<string, any>): Promise<ToolResult> {
  const orgId = (args.organization_id || args.organizationId || "").trim();
  const status = (args.status || "").trim();
  if (!orgId) return { success: false, message: "Organization ID is required." };

  try {
    const invoices = await prisma.arInvoice.findMany({
      where: { organizationId: orgId, ...(status ? { status } : {}) },
      orderBy: { issueDate: "desc" },
      take: 10,
      select: { invoiceNumber: true, customerName: true, status: true, totalCents: true, amountDueCents: true, dueDate: true },
    });
    return {
      success: true,
      invoices: invoices.map((i) => ({
        invoice_number: i.invoiceNumber,
        customer: i.customerName,
        status: i.status,
        total: `$${(i.totalCents / 100).toFixed(2)}`,
        amount_due: `$${(i.amountDueCents / 100).toFixed(2)}`,
      })),
      message: invoices.length
        ? `Found ${invoices.length} invoice(s). Latest: ${invoices[0].invoiceNumber} for ${invoices[0].customerName} ($${(invoices[0].totalCents / 100).toFixed(2)}, ${invoices[0].status}).`
        : "No AR invoices found.",
    };
  } catch (error: any) {
    return { success: false, message: `Error looking up invoices: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// 33. record_expense (Finance)
// ─────────────────────────────────────────────────────────────────
export async function executeRecordExpense(args: Record<string, any>): Promise<ToolResult> {
  const orgId = (args.organization_id || args.organizationId || "").trim();
  const description = (args.description || "").trim();
  const amountDollars = Number(args.amount || 0);
  if (!orgId) return { success: false, message: "Organization ID is required." };
  if (!description || amountDollars <= 0) {
    return { success: false, message: "Description and positive amount are required." };
  }

  try {
    const { resolveFinanceActorEmployeeId } = await import("@/lib/finance");
    const employeeId = await resolveFinanceActorEmployeeId(orgId, null, null, "Voice Expense");
    let category = await prisma.expenseCategory.findFirst({ where: { organizationId: orgId, isActive: true } });
    if (!category) {
      category = await prisma.expenseCategory.create({ data: { organizationId: orgId, name: "General Expenses" } });
    }
    const amountCents = Math.round(amountDollars * 100);
    const expense = await prisma.expenseRecord.create({
      data: {
        organizationId: orgId,
        employeeId,
        categoryId: category.id,
        description,
        amountCents,
        expenseDate: new Date(),
        status: "submitted",
      },
    });
    return {
      success: true,
      expense_id: expense.id,
      message: `Expense '${description}' for $${(amountCents / 100).toFixed(2)} submitted for approval.`,
    };
  } catch (error: any) {
    return { success: false, message: `Error recording expense: ${error.message || "Unknown error"}` };
  }
}

// ─────────────────────────────────────────────────────────────────
// MASTER DISPATCHER
// ─────────────────────────────────────────────────────────────────
export async function executeTool(name: string, args: Record<string, any>): Promise<ToolResult> {
  const n = name.toLowerCase().trim();

  switch (n) {
    case "create_customer":          return executeCreateCustomer(args);
    case "lookup_customer":          return executeLookupCustomer(args);
    case "update_customer":          return executeUpdateCustomer(args);
    case "create_support_ticket":    return executeCreateSupportTicket(args);
    case "lookup_support_ticket":    return executeLookupSupportTicket(args);
    case "update_support_ticket":    return executeUpdateSupportTicket(args);
    case "get_latest_order":         return executeGetLatestOrder(args);
    case "lookup_order":             return executeLookupOrder(args);
    case "get_customer_orders":      return executeGetCustomerOrders(args);
    case "create_order":             return executeCreateOrder(args);
    case "update_order":             return executeUpdateOrder(args);
    case "create_lead":              return executeCreateLead(args);
    case "lookup_lead":              return executeLookupLead(args);
    case "update_lead":              return executeUpdateLead(args);
    case "convert_lead":             return executeConvertLead(args);
    case "create_pipeline":          return executeCreatePipeline(args);
    case "lookup_pipeline":          return executeLookupPipeline(args);
    case "create_pipeline_stage":    return executeCreatePipelineStage(args);
    case "create_deal":              return executeCreateDeal(args);
    case "lookup_deal":              return executeLookupDeal(args);
    case "update_deal":              return executeUpdateDeal(args);
    case "create_activity":          return executeCreateActivity(args);
    case "lookup_activity":          return executeLookupActivity(args);
    case "lookup_employee":          return executeLookupEmployee(args);
    case "get_leave_balance":        return executeGetLeaveBalance(args);
    case "create_leave_request":     return executeCreateLeaveRequest(args);
    case "get_hcm_summary":          return executeGetHcmSummary(args);
    case "list_workflows":           return executeListWorkflows(args);
    case "trigger_workflow":         return executeTriggerWorkflow(args);
    case "search_knowledge_base":    return executeSearchKnowledgeBase(args);
    case "get_finance_summary":      return executeGetFinanceSummary(args);
    case "lookup_ar_invoices":       return executeLookupArInvoices(args);
    case "record_expense":           return executeRecordExpense(args);
    default:
      return { success: false, message: `Tool '${name}' is not recognized by CallFlow backend.` };
  }
}