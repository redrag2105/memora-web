"use client";

import { orderTabs, type OrderTab } from "@/lib/orders/order-customer-status";
import { AccountLineTabs } from "../account-line-tabs";

export function OrderStatusTabs({ value, onChange }: { value: OrderTab; onChange: (value: OrderTab) => void }) {
  return <AccountLineTabs label="Order status" options={orderTabs} value={value} onChange={onChange} />;
}
