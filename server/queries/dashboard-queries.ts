import { fetchClient } from '@/lib/api-client';
import type { DashboardSummaryData, MonthlyGrowthData, RevenueTrendData } from '@/types/dashboard-types';

export async function getDashboardSummary(): Promise<DashboardSummaryData | null> {
  try {
    const res = await fetchClient<{ data: DashboardSummaryData }>('/dashboard/summary', {
      cache: 'no-store',
      next: { tags: ['dashboard-summary'] }
    });
    return res.data || (res as any);
  } catch (error) {
    console.error('Failed to fetch dashboard summary:', error);
    return null;
  }
}

export async function getMonthlyGrowth(): Promise<MonthlyGrowthData[]> {
  try {
    const res = await fetchClient<{ data: MonthlyGrowthData[] }>('/dashboard/monthly-growth', {
      cache: 'no-store',
      next: { tags: ['dashboard-growth'] }
    });
    return res.data || [];
  } catch (error) {
    console.error('Failed to fetch monthly growth:', error);
    return [];
  }
}

export async function getRevenueTrend(from: string, to: string, groupBy: 'day' | 'week' | 'month' = 'day'): Promise<RevenueTrendData[]> {
  try {
    const res = await fetchClient<{ data: RevenueTrendData[] }>(`/dashboard/revenue-trend?from=${from}&to=${to}&groupBy=${groupBy}`, {
      cache: 'no-store',
      next: { tags: ['dashboard-trend'] }
    });
    return res.data || [];
  } catch (error) {
    console.error('Failed to fetch revenue trend:', error);
    return [];
  }
}

