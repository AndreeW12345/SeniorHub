import { MunicipalAdminGuard } from '@/components/municipal-admin-guard';
import { MunicipalStatisticsDashboard } from '@/components/municipal-statistics-dashboard';
import { ScreenLayout } from '@/components/screen-layout';

export default function MunicipalStatisticsScreen() {
  return (
    <MunicipalAdminGuard>
      <ScreenLayout
        title="Kommunstatistik"
        subtitle="Sammanställd statistik för er kommun"
        showBackButton
        omitTabInset>
        <MunicipalStatisticsDashboard />
      </ScreenLayout>
    </MunicipalAdminGuard>
  );
}