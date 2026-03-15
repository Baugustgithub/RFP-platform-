import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { formatDate, getRFPStatusColor, getSubmissionStatusColor } from '@/lib/utils';

interface PageProps {
  params: { id: string };
}

export default async function RFPDetailPage({ params }: PageProps) {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();

  const { data: rfp } = await supabase
    .from('rfps')
    .select(`
      *,
      organizations(*),
      profiles(*),
      questionnaire_sections(
        *,
        questions(*)
      ),
      vendor_submissions(
        *,
        profiles(*),
        organizations(*)
      )
    `)
    .eq('id', params.id)
    .single();

  if (!rfp) notFound();

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', session!.user.id)
    .single();

  const isVendor = profile?.role === 'vendor';
  const canManage = ['procurement_admin', 'procurement_manager'].includes(profile?.role || '');
  const isEvaluator = profile?.role === 'evaluator';

  const mySubmission = rfp.vendor_submissions?.find(
    (s: { vendor_id: string }) => s.vendor_id === session!.user.id
  );

  const sections = rfp.questionnaire_sections?.sort(
    (a: { order_index: number }, b: { order_index: number }) => a.order_index - b.order_index
  ) || [];

  return (
    <div className="max-w-5xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
          <Link href="/rfps" className="hover:text-gray-700">RFPs</Link>
          <span>/</span>
          <span className="text-gray-700">{rfp.title}</span>
        </div>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold text-gray-900">{rfp.title}</h1>
              <span className={`badge ${getRFPStatusColor(rfp.status)}`}>{rfp.status}</span>
            </div>
            <p className="text-gray-500 text-sm">
              Created by {(rfp as { profiles?: { full_name?: string; email?: string } }).profiles?.full_name} · {formatDate(rfp.created_at)}
            </p>
          </div>
          <div className="flex gap-2 ml-4">
            {canManage && rfp.status === 'draft' && (
              <Link href={`/rfps/${rfp.id}/edit`} className="btn-secondary">
                Edit RFP
              </Link>
            )}
            {canManage && (
              <Link href={`/rfps/${rfp.id}/compare`} className="btn-primary">
                Compare Vendors
              </Link>
            )}
            {isVendor && rfp.status === 'published' && !mySubmission && (
              <Link href={`/vendors/portal?rfp=${rfp.id}`} className="btn-primary">
                Submit Proposal
              </Link>
            )}
            {isVendor && mySubmission && (
              <Link href={`/vendors/portal?rfp=${rfp.id}`} className="btn-secondary">
                View My Proposal
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Main content */}
        <div className="col-span-2 space-y-6">
          {/* Description */}
          <div className="card p-6">
            <h2 className="font-semibold text-gray-900 mb-3">Description</h2>
            <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap">
              {rfp.description}
            </p>
          </div>

          {/* Questionnaire Sections */}
          {sections.length > 0 && (
            <div className="card p-6">
              <h2 className="font-semibold text-gray-900 mb-4">Questionnaire</h2>
              <div className="space-y-6">
                {sections.map((section: { id: string; title: string; description: string; questions: Array<{ id: string; text: string; question_type: string; is_required: boolean; weight: number }> }) => (
                  <div key={section.id}>
                    <h3 className="font-medium text-gray-800 mb-1">{section.title}</h3>
                    {section.description && (
                      <p className="text-sm text-gray-500 mb-3">{section.description}</p>
                    )}
                    <div className="space-y-2">
                      {section.questions
                        ?.sort((a: { order_index?: number }, b: { order_index?: number }) => (a.order_index || 0) - (b.order_index || 0))
                        .map((q: { id: string; text: string; question_type: string; is_required: boolean; weight: number }, idx: number) => (
                          <div key={q.id} className="flex items-start gap-3 py-2 border-b border-gray-100 last:border-0">
                            <span className="text-xs text-gray-400 mt-0.5 w-5">{idx + 1}.</span>
                            <div className="flex-1">
                              <p className="text-sm text-gray-700">
                                {q.text}
                                {q.is_required && <span className="text-red-500 ml-1">*</span>}
                              </p>
                              <p className="text-xs text-gray-400 mt-0.5">
                                {q.question_type.replace(/_/g, ' ')} · Weight: {q.weight}
                              </p>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Submissions (for procurement/evaluators) */}
          {(canManage || isEvaluator) && rfp.vendor_submissions && rfp.vendor_submissions.length > 0 && (
            <div className="card p-6">
              <h2 className="font-semibold text-gray-900 mb-4">
                Vendor Submissions ({rfp.vendor_submissions.length})
              </h2>
              <div className="space-y-3">
                {rfp.vendor_submissions.map((sub: { id: string; profiles?: { full_name?: string; email?: string }; organizations?: { name?: string }; status: string; submitted_at: string; total_price?: number }) => (
                  <div key={sub.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">
                        {sub.profiles?.full_name || 'Unknown Vendor'}
                      </p>
                      <p className="text-sm text-gray-500">
                        {sub.organizations?.name || 'No organization'} ·
                        Submitted: {formatDate(sub.submitted_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`badge ${getSubmissionStatusColor(sub.status)}`}>
                        {sub.status}
                      </span>
                      <Link
                        href={`/rfps/${rfp.id}/evaluate?submission=${sub.id}`}
                        className="btn-secondary text-xs"
                      >
                        {isEvaluator ? 'Score' : 'Review'}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Details</h3>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-gray-500">Status</dt>
                <dd className="font-medium text-gray-900 capitalize">{rfp.status}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Submission Deadline</dt>
                <dd className="font-medium text-gray-900">{formatDate(rfp.submission_deadline)}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Evaluation Deadline</dt>
                <dd className="font-medium text-gray-900">{formatDate(rfp.evaluation_deadline)}</dd>
              </div>
              {rfp.budget_range && (
                <div>
                  <dt className="text-gray-500">Budget Range</dt>
                  <dd className="font-medium text-gray-900">{rfp.budget_range}</dd>
                </div>
              )}
              {rfp.tags && rfp.tags.length > 0 && (
                <div>
                  <dt className="text-gray-500 mb-1">Tags</dt>
                  <dd className="flex flex-wrap gap-1">
                    {rfp.tags.map((tag: string) => (
                      <span key={tag} className="badge bg-gray-100 text-gray-600">{tag}</span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {canManage && (
            <div className="card p-5">
              <h3 className="font-semibold text-gray-900 mb-3">Quick Actions</h3>
              <div className="space-y-2">
                <Link href={`/rfps/${rfp.id}/edit`} className="btn-secondary w-full text-sm">
                  Edit RFP
                </Link>
                <Link href={`/rfps/${rfp.id}/compare`} className="btn-secondary w-full text-sm">
                  Compare Vendors
                </Link>
                <Link href={`/rfps/${rfp.id}/evaluate`} className="btn-secondary w-full text-sm">
                  Evaluation Workspace
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
