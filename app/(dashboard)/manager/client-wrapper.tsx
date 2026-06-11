"use client";

import { useRouter } from 'next/navigation';
import {
  ManagerDashboard,
  type ManagerDashboardStats,
  type ManagerOrderData,
  type ManagerContentData,
  type ManagerLicenseData,
} from '@/features/manager/screens';
import { DashboardShell } from '@/components/shared/dashboard';
import { useState, useCallback, useEffect, useTransition } from 'react';
import { toast } from 'sonner';
import { mockUser } from '@/components/shared/dashboard/mock-user';
import { updateOrderStatusAction, bulkUpdateOrderStatusAction } from '@/server/actions/order-actions';

interface ManagerDashboardClientProps {
  stats: ManagerDashboardStats;
  initialOrders: ManagerOrderData[];
  content: ManagerContentData[];
  licenseActivity: ManagerLicenseData[];
  revenueTrend?: any[];
  monthlyGrowth?: any[];
}

export function ManagerDashboardClient({ stats, initialOrders, content, licenseActivity, revenueTrend, monthlyGrowth }: ManagerDashboardClientProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<ManagerOrderData[]>(initialOrders);
  const [mounted, setMounted] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setMounted(true);
    setOrders(initialOrders);
  }, [initialOrders]);

  const handleApprove = (id: string) => {
    toast.success('Content Approved', { description: 'Item  has been marked as approved.' });
  };

  const handleReject = (id: string) => {
    toast.error('Content Rejected', { description: 'Item  has been rejected.' });
  };

  const handleUpdateStatus = useCallback(
    (id: string, newStatus: string) => {
      startTransition(async () => {
        const result = await updateOrderStatusAction({ id, status: newStatus });
        if (result?.data?.success) {
          toast.success('Status updated', { description: result.data.message });
          setOrders((prev) =>
            prev.map((o) =>
              o.id === id ? { ...o, status: newStatus as any, updatedAt: new Date().toISOString() } : o
            )
          );
        } else {
          toast.error('Update failed');
        }
      });
    },
    []
  );

  const handleBulkUpdateStatus = useCallback(
    (ids: string[], newStatus: string) => {
      startTransition(async () => {
        const result = await bulkUpdateOrderStatusAction({ orderIds: ids, status: newStatus });
        if (result?.data?.success) {
          toast.success('Bulk update successful', { description: result.data.message });
          setOrders((prev) =>
            prev.map((o) =>
              ids.includes(o.id) ? { ...o, status: newStatus as any, updatedAt: new Date().toISOString() } : o
            )
          );
        } else {
          toast.error('Bulk update failed');
        }
      });
    },
    []
  );

  return (
    <DashboardShell
      user={mockUser}
      onLogout={() => console.log('Logout')}
      onProfileClick={() => console.log('Profile')}
      onSettingsClick={() => console.log('Settings')}
    >
      {mounted ? (
        <ManagerDashboard
          stats={stats}
          orders={orders}
          content={content}
          licenseActivity={licenseActivity}
          revenueTrend={revenueTrend}
          monthlyGrowth={monthlyGrowth}
          onApproveContent={handleApprove}
          onRejectContent={handleReject}
          onViewAllOrders={() => router.push('/manager/orders')}
          onViewAllContent={() => console.log('View all content')}
          onViewAllLicenses={() => router.push('/manager/licenses')}
          onUpdateOrderStatus={handleUpdateStatus}
          onBulkUpdateStatus={handleBulkUpdateStatus}
        />
      ) : (
        <div className="flex w-full h-[50vh] items-center justify-center">
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      )}
    </DashboardShell>
  );
}
