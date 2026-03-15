import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { formatDate, getRFPStatusColor } from '@/lib/utils';
import type { RFP } from '@/types/database';

export default async function DashboardPage() {
  const supabase = createClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const { data: profile } = await supabase
    .from('profiles')
    .select('*, organizations(*)')
    .eq('id', session!.user.id)
    .single();

  const isVendor = profile?.role === 'vendor';

  // Fetch recent RFPs
  const { data: rfps } = await supabase
    .from('rfps')
    .select('*, organizations(*), profiles(*)')
    .order('created_at', { ascending: false })
    .limit(5);

  // Fetch stats
  const { count: totalRfps } = await supabase
    .from('rfps')
    .select('*', { count: 'exact', head: true });

  const { count: activeRfps } = await supabase
    .from('rfps')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'published');

  const { count: mySubmissions } = isVendor
    ? await supabase
        .from('vendor_submissions')
        .select('*', { count: 'exact', head: true })
        .eq('vendor_id', session!.user.id)
    : { count: 0 };

  const { count: pendingEvaluations } = await supabase
    .from('vendor_submissions')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'submitted');

  return (
    <div>
      {/* Header */}
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">
            Welcome back, {profile?.full_name?.split(' ')[0] || 'there'} 👋
          </h1>
          <p className="page-subtitle">
            {isVendor
              ? 'View open RFPs and manage your proposals.'
              : "Here's what's happening with your procurement pipeline."}
          </p>
        </div>
        {!isVendor && (
          <Link href="/rfps/new" className="btn-primary">
            + Create RFP
          </Link>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total RFPs" value={totalRfps || 0} icon="📋" color="blue" />
        <StatCard label="Active RFPs" value={activeRfps || 0} icon="🟢" color="green" />
        {isVendor ? (
          <StatCard label="My Proposals" value={mySubmissions || 0} icon="📝" color="purple" />
        ) : (
          <StatCard label="Pending Review" value={pendingEvaluations || 0} icon="⏳" color="yellow" />
        )}
        <StatCard label="Organization" value={profile?.organizations?.name || 'None'} icon="🏢" color="gray" isText />
      </div>

      {/* Recent RFPs */}
      <div className="card">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">
            {isVendor ? 'Open RFPs' : 'Recent RFPs'}
          </h2>
          <Link href="/rfps" className="text-sm text-primary-600 hover:text-primary-700">
            View all →
          </Link>
        </div>
        {rfps && rfps.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {rfps.map((rfp) => (
              <div key={rfp.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Link
                      href={`/rfps/${rfp.id}`}
                      className="font-medium text-gray-900 hover:text-primary-600 truncate"
                    >
                      {rfp.title}
                    </Link>
                    <span className={`badge ${getRFPStatusColor(rfp.status)}`}>
                      {rfp.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">
                    Deadline: {formatDate(rfp.submission_deadline)}
                  </p>
                </div>
                <Link href={`/rfps/${rfp.id}`} className="btn-secondary text-xs ml-4 shrink-0">
                  {isVendor ? 'View RFP' : 'Manage'}
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-12 text-center text-gray-400">
            <p className="text-4xl mb-3">📭</p>
            <p className="font-medium">No RFPs yet</p>
            {!isVendor && (
              <Link href="/rfps/new" className="btn-primary mt-4 inline-flex">
                Create your first RFP
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  color,
  isText = false,
}: {
  label: string;
  value: number | string;
  icon: string;
  color: string;
  isText?: boolean;
}) {
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    purple: 'bg-purple-50 text-purple-600',
    gray: 'bg-gray-100 text-gray-600',
  };

  return (
    <div className="card p-6">
      <div className={`w-10 h-10 rounded-lg ${colorMap[color]} flex items-center justify-center text-lg mb-4`}>
        {icon}
      </div>
      <p className={`font-bold ${isText ? 'text-lg' : 'text-3xl'} text-gray-900 mb-1`}>{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}
