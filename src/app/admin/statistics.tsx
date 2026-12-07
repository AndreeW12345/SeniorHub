import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { AdminGuard } from '@/components/admin-guard';
import { AdminStatisticsView } from '@/components/admin-statistics-view';
import { ScreenLayout } from '@/components/screen-layout';
import { useAuth } from '@/contexts/auth-context';

export default function AdminStatisticsScreen() {
  const router = useRouter();
  const { isMunicipalAdmin, isInitializing } = useAuth();

  useEffect(() => {
    if (!isInitializing && isMunicipalAdmin) {
      router.replace('/admin/municipality/statistics' as Href);
    }
  }, [isInitializing, isMunicipalAdmin, router]);

  if (isMunicipalAdmin) {
    return null;
  }

  return (
    <AdminGuard>
      <ScreenLayout
        title="Statistik"
        subtitle="Översikt över aktiviteter och deltagare"
        showBackButton
        omitTabInset>
        <AdminStatisticsView />
      </ScreenLayout>
    </AdminGuard>
  );
}
