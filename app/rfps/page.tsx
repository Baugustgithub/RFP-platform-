import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { formatDate, getRFPStatusColor } from '@/lib/utils';

export default async function RFPsPage() {
  const supabase = createClient();

  const { data: rfps } = await supabase
    .from('rfps')
    .select('*, organizations(*), profiles(*), vendor_submissions(count)')
    .order('created_at', { ascending: false });

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', (await supabase.auth.getSession()).data.session!.user.id)
    .single();

  const canCreate = ['procurement_admin', 'procurement_manager'].includes(profile?.role || '');

  return (
    <div>
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">RFPs</h1>
          <p className="page-subtitle">Manage all requests for proposals</p>
        </div>
        {canCreate && (
          <Link href="/rfps/new" className="btn-primary">
            + Create RFP
          </Link>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex gap-2 mb-6">
        {['All', 'Draft', 'Published', 'Closed', 'Awarded'].map((f) => (
          <button key={f} className={`btn-secondary text-xs ${f === 'All' ? 'bg-primary-50 border-primary-200 text-primary-700' : ''}`}>
            {f}
          </button>
        ))}
      </div>

      {rfps && rfps.length > 0 ? (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Deadline</th>
                <th>Submissions</th>
                <th>Created By</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rfps.map((rfp) => (
                <tr key={rfp.id}>
                  <td>
                    <div>
                      <Link href={`/rfps/${rfp.id}`} className="font-medium text-gray-900 hover:text-primary-600">
                        {rfp.title}
                      </Link>
                      {rfp.tags && rfp.tags.length > 0 && (
                        <div className="flex gap-1 mt-1">
                          {rfp.tags.slice(0, 2).map((tag: string) => (
                            <span key={tag} className="badge bg-gray-100 text-gray-600">{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${getRFPStatusColor(rfp.status)}`}>
                      {rfp.status}
                    </span>
                  </td>
                  <td className="text-gray-500">{formatDate(rfp.submission_deadline)}</td>
                  <td className="text-gray-700 font-medium">
                    {Array.isArray(rfp.vendor_submissions) ? rfp.vendor_submissions.length : 0}
                  </td>
                  <td className="text-gray-500">{(rfp as { profiles?: { full_name?: string; email?: string } }).profiles?.full_name || 'Unknown'}</td>
                  <td>
                    <Link href={`/rfps/${rfp.id}`} className="btn-ghost text-xs">
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card py-16 text-center">
          <p className="text-4xl mb-3">📭</p>
          <h3 className="font-semibold text-gray-700 mb-1">No RFPs yet</h3>
          <p className="text-gray-400 text-sm mb-6">Create your first RFP to start receiving proposals from vendors.</p>
          {canCreate && (
            <Link href="/rfps/new" className="btn-primary inline-flex">
              Create RFP
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
