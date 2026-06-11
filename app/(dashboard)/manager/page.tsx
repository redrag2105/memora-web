
import { ManagerDashboardClient } from './client-wrapper';
import { getAllOrders } from '@/server/queries/order-queries';
import { type ManagerDashboardStats, type ManagerOrderData, type ManagerContentData, type ManagerLicenseData } from '@/features/manager/screens';
import { getDashboardSummary, getMonthlyGrowth, getRevenueTrend } from '@/server/queries/dashboard-queries';

const mockContent: ManagerContentData[] = [
  { id: 'CNT-001', title: 'Complete Guide to Orchid Care', author: 'Dr. Emily Flowers', type: 'guide', status: 'pending', submittedAt: '2 hours ago' },
  { id: 'CNT-002', title: 'IoT Sensor Calibration Tips', author: 'Tech Team', type: 'article', status: 'pending', submittedAt: '5 hours ago' },
];

const mockLicenseActivity: ManagerLicenseData[] = [
  { id: 'LIC-001', licenseKey: 'ORCH-2024-XXXX-7291', action: 'activated', device: 'IoT Hub Pro #4521', user: 'sarah.chen@email.com', timestamp: '2 mins ago' },
  { id: 'LIC-002', licenseKey: 'ORCH-2024-XXXX-7290', action: 'renewed', device: 'Sensor Kit v3.2', user: 'michael.t@company.io', timestamp: '15 mins ago' },
];

// Helper to map status from API to component
const mapStatus = (status: string): any => {
  switch (status.toLowerCase()) {
    case 'completed': return 'Completed';
    case 'shipping' :return 'Shipping';
    case 'paid': return 'Paid';
    case 'pending': return 'Created';
    case 'cancelled': return 'Cancelled';
    default: return 'pending';
  }
};

export const dynamic = 'force-dynamic';

export default async function ManagerDashboardPage() {
  // We need date ranges for revenue trend (e.g. current month)
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const fromStr = firstDay.toISOString().split('T')[0];
  const toStr = today.toISOString().split('T')[0];

  // Fetch dashboard summary, all orders, and charts data with safe fallbacks
  const [summaryData, ordersResponse, rawMonthlyGrowth, rawRevenueTrend] = await Promise.all([
    getDashboardSummary().catch(() => null),
    getAllOrders(1, 10).catch(() => ({ data: [], total: 0 })),
    getMonthlyGrowth().catch(() => []),
    getRevenueTrend(fromStr, toStr, 'day').catch(() => [])
  ]);

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  
  const safeMonthlyGrowth = Array.isArray(rawMonthlyGrowth) ? rawMonthlyGrowth : (rawMonthlyGrowth as any)?.data || [];
  const monthlyGrowth = safeMonthlyGrowth.map((item: any) => {
    if (!item.month) return item;
    const parts = item.month.split('-');
    if (parts.length < 2) return item;
    const m = parseInt(parts[1], 10);
    return { ...item, month: monthNames[m - 1] || item.month };
  });

  const safeRevenueTrend = Array.isArray(rawRevenueTrend) ? rawRevenueTrend : (rawRevenueTrend as any)?.data || [];
  const revenueTrend = safeRevenueTrend.map((item: any) => {
    if (!item.date) return item;
    const parts = item.date.split('-');
    if (parts.length < 3) return item;
    return { ...item, day: parseInt(parts[2], 10) };
  });

const safeSummaryData = (summaryData as any)?.data || summaryData || {};

  // Map the real api summary to the stat cards
  const stats: ManagerDashboardStats = {
    revenue: {
      value: new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(safeSummaryData?.totalRevenue || 0),
      change: safeSummaryData?.revenueChange || 0
    },
    orders: { value: safeSummaryData?.orders || 0, change: safeSummaryData?.ordersChange || 0 },
    customers: { value: safeSummaryData?.customers || 0, change: safeSummaryData?.customersChange || 0 },
    licenses: { value: safeSummaryData?.activeLicenses || 0, change: safeSummaryData?.licensesChange || 0 },
  };

  // Map the real api orders to the table
  const ordersProps: ManagerOrderData[] = (ordersResponse?.data || []).map((o: any) => {
    let orderDate = 'Invalid Date';
    try {
      const parsedDate = new Date(o.createdAt || o.created_at || Date.now());
      if (!isNaN(parsedDate.getTime())) {
        orderDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(parsedDate);
      }
    } catch {
      orderDate = 'Unknown Date';
    }

    return {
      id: o.order_code || o.id || o._id || 'unknown',
      customer: o.shipping_info?.recipient_name || o.customer?.name || 'Unknown',
      email: o.shipping_info?.phone || 'N/A',
      amount: new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(o.total_amount || o.total || 0),
      totalAmount: o.total_amount || o.total || 0,
      status: mapStatus(o.status || 'pending'),
      date: orderDate,
      updatedAt: o.updatedAt || o.updated_at,
      itemCount: o.order_items?.length || 0,
    };
  });

  return (
    <ManagerDashboardClient 
      stats={stats}
      initialOrders={ordersProps}
      content={mockContent}
      licenseActivity={mockLicenseActivity}
      revenueTrend={revenueTrend}
      monthlyGrowth={monthlyGrowth}
    />
  );
}

