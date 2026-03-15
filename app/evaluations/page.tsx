import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';

export default async function EvaluationsPage() {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();

  const { data: evaluations } = await supabase
    .from('evaluations')
    .select(`
      *,
      rfps(id, title, status, submission_deadline),
      profiles(*),
      evaluation_scores(count)
    `)
    .eq('evaluator_id', session!.user.id)
    .order('created_at', { ascending: false });

  // Also get RFPs that need evaluation
  const { data: openRFPs } = await supabase
    .from('rfps')
    .select('id, title, status, vendor_submissions(count)')
    .eq('status', 'published');

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Evaluations</h1>
        <p className="page-subtitle">Score and review vendor proposals</p>
      </div>

      {/* My Evaluations */}
      <div className="mb-8">
        <h2 className="font-semibold text-gray-900 mb-4">My Evaluations</h2>
        {evaluations && evaluations.length > 0 ? (
          <div className="card overflow-hidden">
            <table>
              <thead>
                <tr>
                  <th>RFP</th>
                  <th>Status</th>
                  <th>Deadline</th>
                  <th>Scores Given</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {evaluations.map((eval_) => (
                  <tr key={eval_.id}>
                    <td className="font-medium text-gray-900">
                      {(eval_ as { rfps?: { title?: string } }).rfps?.title || 'Unknown RFP'}
                    </td>
                    <td>
                      <span className="badge bg-blue-100 text-blue-700">
                        {(eval_ as { rfps?: { status?: string } }).rfps?.status}
                      </span>
                    </td>
                    <td className="text-gray-500">
                      {formatDate((eval_ as { rfps?: { submission_deadline?: string } }).rfps?.submission_deadline || null)}
                    </td>
                    <td className="text-gray-700">
                      {Array.isArray(eval_.evaluation_scores) ? eval_.evaluation_scores.length : 0} scores
                    </td>
                    <td>
                      <Link
                        href={`/rfps/${(eval_ as { rfps?: { id?: string } }).rfps?.id}/evaluate`}
                        className="btn-ghost text-xs"
                      >
                        Continue →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card py-8 text-center text-gray-400">
            <p>No evaluations assigned yet.</p>
          </div>
        )}
      </div>

      {/* Open RFPs to Evaluate */}
      <div>
        <h2 className="font-semibold text-gray-900 mb-4">Open for Evaluation</h2>
        {openRFPs && openRFPs.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {openRFPs.map((rfp) => {
              const submissionCount = Array.isArray(rfp.vendor_submissions) ? rfp.vendor_submissions.length : 0;
              return (
                <div key={rfp.id} className="card p-5 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{rfp.title}</p>
                    <p className="text-sm text-gray-500">{submissionCount} vendor submission(s)</p>
                  </div>
                  <Link href={`/rfps/${rfp.id}/evaluate`} className="btn-primary text-sm">
                    Start Evaluating
                  </Link>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card py-8 text-center text-gray-400">
            <p>No RFPs open for evaluation.</p>
          </div>
        )}
      </div>
    </div>
  );
}
