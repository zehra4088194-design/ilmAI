import { redirect } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SchoolReportsDashboard } from '@/components/features/school-erp/SchoolReportsDashboard';
import { hasCollegePermission, requireCollegeContext } from '@/lib/college-erp/access';
import { getCollegeReports } from '@/lib/college-erp/queries';
import { AdminPageHeader } from '@/components/features/institution-admin/AdminPageHeader';

export default async function CollegeReportsPage() {
  const { supabase, context } = await requireCollegeContext('reports.read', 'reports');
  if (!context) redirect('/college-admin');
  const data = await getCollegeReports(supabase, context);
  const canReadAudit = hasCollegePermission(context, 'audit.read');

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Reports & analytics"
        description="Attendance, finance, admissions and academic performance across departments and semesters."
      />
      <SchoolReportsDashboard attendance={data.attendance} invoices={data.invoices} reportCards={data.reportCards} admissions={data.admissions} />
      {canReadAudit && (
        <Card>
          <CardHeader><CardTitle className="text-base">Recent audit log</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-muted-foreground border-b text-left text-xs"><tr><th className="py-2">Time</th><th>Action</th><th>Entity</th><th>Entity ID</th><th>Actor</th></tr></thead>
              <tbody>{data.auditLogs.map((item: any) => <tr key={item.id} className="border-b last:border-0"><td className="py-2">{new Date(item.created_at).toLocaleString()}</td><td>{item.action}</td><td>{item.entity_type}</td><td className="font-mono text-xs">{item.entity_id || '-'}</td><td className="font-mono text-xs">{item.actor_user_id?.slice(0, 8) || 'system'}</td></tr>)}</tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
