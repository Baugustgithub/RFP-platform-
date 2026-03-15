'use client';

import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import type { VendorSubmission, EvaluationScore } from '@/types/database';

interface SubmissionWithDetails extends VendorSubmission {
  profiles?: { full_name?: string; email?: string };
  organizations?: { name?: string };
  submission_answers?: Array<{
    id: string;
    question_id: string;
    answer_text: string | null;
    answer_boolean: boolean | null;
    answer_files: string[];
    questions?: { text: string; weight: number; question_type: string };
  }>;
}

export default function EvaluatePage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const rfpId = params.id as string;
  const submissionId = searchParams.get('submission');

  const supabase = createClient();
  const [submissions, setSubmissions] = useState<SubmissionWithDetails[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<SubmissionWithDetails | null>(null);
  const [scores, setScores] = useState<Record<string, { score: number; comment: string }>>({});
  const [existingScores, setExistingScores] = useState<EvaluationScore[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [rfp, setRfp] = useState<{ title: string } | null>(null);

  useEffect(() => {
    loadData();
  }, [rfpId]);

  const loadData = async () => {
    const { data: rfpData } = await supabase
      .from('rfps')
      .select('title')
      .eq('id', rfpId)
      .single();
    setRfp(rfpData);

    const { data: subs } = await supabase
      .from('vendor_submissions')
      .select(`
        *,
        profiles(*),
        organizations(*),
        submission_answers(
          *,
          questions(*)
        )
      `)
      .eq('rfp_id', rfpId)
      .eq('status', 'submitted');

    if (subs) {
      setSubmissions(subs as SubmissionWithDetails[]);
      const target = submissionId
        ? subs.find((s) => s.id === submissionId)
        : subs[0];
      if (target) selectSubmission(target as SubmissionWithDetails);
    }
  };

  const selectSubmission = async (sub: SubmissionWithDetails) => {
    setSelectedSubmission(sub);
    setSaved(false);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    // Get or create evaluation
    let evaluationId: string;
    const { data: existingEval } = await supabase
      .from('evaluations')
      .select('id')
      .eq('rfp_id', rfpId)
      .eq('evaluator_id', session.user.id)
      .single();

    if (existingEval) {
      evaluationId = existingEval.id;
    } else {
      const { data: newEval } = await supabase
        .from('evaluations')
        .insert({ rfp_id: rfpId, evaluator_id: session.user.id })
        .select('id')
        .single();
      evaluationId = newEval?.id;
    }

    // Load existing scores
    const { data: scoreData } = await supabase
      .from('evaluation_scores')
      .select('*')
      .eq('evaluation_id', evaluationId)
      .eq('submission_id', sub.id);

    setExistingScores(scoreData || []);

    // Pre-fill scores
    const initialScores: Record<string, { score: number; comment: string }> = {};
    (sub.submission_answers || []).forEach((answer) => {
      const existing = scoreData?.find((s) => s.question_id === answer.question_id);
      initialScores[answer.question_id] = {
        score: existing?.score || 0,
        comment: existing?.comment || '',
      };
    });
    setScores(initialScores);
  };

  const handleSaveScores = async () => {
    setSaving(true);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session || !selectedSubmission) {
      setSaving(false);
      return;
    }

    // Get evaluation
    const { data: eval_ } = await supabase
      .from('evaluations')
      .select('id')
      .eq('rfp_id', rfpId)
      .eq('evaluator_id', session.user.id)
      .single();

    if (!eval_) {
      setSaving(false);
      return;
    }

    // Upsert scores for each question
    for (const [questionId, scoreData] of Object.entries(scores)) {
      await supabase
        .from('evaluation_scores')
        .upsert({
          evaluation_id: eval_.id,
          submission_id: selectedSubmission.id,
          question_id: questionId,
          score: scoreData.score,
          max_score: 10,
          comment: scoreData.comment || null,
        }, {
          onConflict: 'evaluation_id,submission_id,question_id',
        });
    }

    setSaving(false);
    setSaved(true);
  };

  const getTotalScore = () => {
    const answers = selectedSubmission?.submission_answers || [];
    if (answers.length === 0) return 0;
    const total = answers.reduce((sum, a) => {
      const s = scores[a.question_id]?.score || 0;
      const weight = a.questions?.weight || 1;
      return sum + s * weight;
    }, 0);
    const maxTotal = answers.reduce((sum, a) => {
      const weight = a.questions?.weight || 1;
      return sum + 10 * weight;
    }, 0);
    return maxTotal > 0 ? Math.round((total / maxTotal) * 100) : 0;
  };

  return (
    <div>
      <div className="page-header flex items-center gap-4">
        <Link href={`/rfps/${rfpId}`} className="text-gray-400 hover:text-gray-600 text-sm">← Back to RFP</Link>
        <div>
          <h1 className="page-title">Evaluation Workspace</h1>
          <p className="page-subtitle">{rfp?.title}</p>
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="card py-16 text-center">
          <p className="text-4xl mb-3">📭</p>
          <h3 className="font-semibold text-gray-700">No submitted proposals yet</h3>
          <p className="text-gray-400 text-sm mt-1">Vendors need to submit their proposals before evaluation can begin.</p>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-6">
          {/* Vendor list */}
          <div className="col-span-1">
            <div className="card overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-gray-700">Submissions</h3>
              </div>
              <div className="divide-y divide-gray-100">
                {submissions.map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => selectSubmission(sub)}
                    className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors ${
                      selectedSubmission?.id === sub.id ? 'bg-primary-50 border-l-2 border-primary-600' : ''
                    }`}
                  >
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {sub.profiles?.full_name || 'Unknown'}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {sub.organizations?.name || 'No org'}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {formatDate(sub.submitted_at)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Scoring panel */}
          <div className="col-span-3">
            {selectedSubmission ? (
              <div className="space-y-4">
                {/* Score summary */}
                <div className="card p-5 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Current Score</p>
                    <p className="text-3xl font-bold text-gray-900">{getTotalScore()}%</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-700">
                      {selectedSubmission.profiles?.full_name}
                    </p>
                    <p className="text-sm text-gray-500">
                      {selectedSubmission.organizations?.name}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {saved && (
                      <span className="text-green-600 text-sm font-medium">✓ Saved</span>
                    )}
                    <button
                      onClick={handleSaveScores}
                      disabled={saving}
                      className="btn-primary"
                    >
                      {saving ? 'Saving...' : 'Save Scores'}
                    </button>
                  </div>
                </div>

                {/* Questions & Scoring */}
                {(selectedSubmission.submission_answers || []).map((answer) => (
                  <div key={answer.id} className="card p-6">
                    <div className="mb-4">
                      <p className="font-medium text-gray-900 mb-1">{answer.questions?.text}</p>
                      <p className="text-xs text-gray-400">
                        {answer.questions?.question_type?.replace(/_/g, ' ')} ·
                        Weight: {answer.questions?.weight}
                      </p>
                    </div>

                    {/* Vendor's answer */}
                    <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mb-4">
                      <p className="text-xs font-medium text-blue-700 mb-2">Vendor Response:</p>
                      {answer.answer_text ? (
                        <p className="text-sm text-blue-900 whitespace-pre-wrap">{answer.answer_text}</p>
                      ) : answer.answer_boolean !== null ? (
                        <p className="text-sm text-blue-900 font-medium">
                          {answer.answer_boolean ? 'Yes ✓' : 'No ✗'}
                        </p>
                      ) : answer.answer_files?.length > 0 ? (
                        <p className="text-sm text-blue-900">
                          {answer.answer_files.length} file(s) uploaded
                        </p>
                      ) : (
                        <p className="text-sm text-blue-400 italic">No response provided</p>
                      )}
                    </div>

                    {/* Score input */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="label text-xs">Score (0–10)</label>
                        <div className="flex items-center gap-3">
                          <input
                            type="range"
                            min="0"
                            max="10"
                            step="0.5"
                            value={scores[answer.question_id]?.score || 0}
                            onChange={(e) =>
                              setScores((prev) => ({
                                ...prev,
                                [answer.question_id]: {
                                  ...prev[answer.question_id],
                                  score: parseFloat(e.target.value),
                                },
                              }))
                            }
                            className="flex-1"
                          />
                          <span className="text-lg font-bold text-gray-900 w-8">
                            {scores[answer.question_id]?.score || 0}
                          </span>
                        </div>
                      </div>
                      <div>
                        <label className="label text-xs">Comment (optional)</label>
                        <input
                          type="text"
                          value={scores[answer.question_id]?.comment || ''}
                          onChange={(e) =>
                            setScores((prev) => ({
                              ...prev,
                              [answer.question_id]: {
                                ...prev[answer.question_id],
                                comment: e.target.value,
                              },
                            }))
                          }
                          className="input text-sm"
                          placeholder="Add your notes..."
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    onClick={handleSaveScores}
                    disabled={saving}
                    className="btn-primary"
                  >
                    {saving ? 'Saving...' : 'Save All Scores'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="card py-16 text-center text-gray-400">
                Select a submission to begin scoring
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
