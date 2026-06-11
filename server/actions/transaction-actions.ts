"use server";

import { actionClient } from "@/lib/safe-action";
import { fetchClient } from "@/lib/api-client";
import { z } from "zod";
import { Transaction } from "@/types/finance-types";

export const getTransactionsOverviewAction = actionClient
  .schema(z.optional(z.any()))
  .action(async () => {
    const response = await fetchClient<any>("/transactions/overview", {
      method: "GET",
      next: { tags: ["transactions-overview"] },
    });
    
    // Handle nested data structures gracefully
    const data = response?.data?.data || response?.data || response;

    return {
      success: true,
      data,
    };
  });

// Schema for fetching transactions (optional query params can be added here)
const getTransactionsSchema = z.object({
  page: z.number().optional(),
  limit: z.number().optional(),
}).optional();

export const getTransactionsAction = actionClient
  .schema(getTransactionsSchema)
  .action(async ({ parsedInput }) => {
    // Construct query parameters if needed
    let url = "/transactions";
    const params = new URLSearchParams();
    if (parsedInput?.page) params.append("page", parsedInput.page.toString());
    if (parsedInput?.limit) params.append("limit", parsedInput.limit.toString());
    
    if (params.toString()) {
      url += `?${params.toString()}`;
    }

    const response = await fetchClient<any>(url, {
      method: "GET",
      next: { tags: ["transactions"] },
    });

    const unwrapped = response?.data || response;
    const transactions = Array.isArray(unwrapped) ? unwrapped : unwrapped?.transactions || [];

    // Map the backend transactions to the frontend Transaction type
    const mappedTransactions: Transaction[] = transactions.map((t: any) => ({
      id: t.id,
      transactionId: t.gateway_trans_id || t.id,
      orderId: t.order_id,
      orderNumber: t.orders?.order_code || "Unknown Order",
      customer: {
        id: t.users?.id || t.user_id,
        name: t.users?.full_name || "Unknown User",
        email: t.users?.email || "No Email",
      },
      method: t.method === "PAYOS" ? "PAYOS" : "COD",
      amount: parseFloat(t.amount) || 0,
      status: ["PENDING", "SUCCESS", "FAILED"].includes(t.status) ? t.status : "PENDING", // fallback
      timeline: [
        {
          event: "Transaction created",
          timestamp: t.paid_at || t.created_at || new Date().toISOString(),
          note: t.gateway_log?.desc,
        }
      ],
      createdAt: t.paid_at || t.created_at || new Date().toISOString(),
      updatedAt: t.updated_at || new Date().toISOString(),
    }));

    return {
      success: true,
      data: mappedTransactions,
    };
  });
