'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { formatDate, getSubmissionStatusColor } from '@/lib/utils';

interface RFP {
  id: string;
  title: string;
  description: string;
  status: string;
  submission_deadline: string;
  budget_range: string;
  tags: string[];
  questionnaire_sections: Section[];
}

interface Section {
  id: string;
  title: string;
  description: string;
  order_index: number;
  questions: Question[];
}

interface Question {
  id: string;
  text: string;
  question_type: string;
  is_required: boolean;
  weight: number;
  options: string[] | null;
}

interface Submission {
  id: string;
  rfp_id: string;
  status: string;
  total_price: number | null;
  notes: string | null;
  submission_answers: Record<string, Answer>;
}

interface Answer {
  answer_text: string;
  answer_boolean: boolean | null;
  answer_files: string[];
}

interface MySubmission {
  id: string;
  rfp_id: string;
  status: string;
  submitted_at: string | null;
  rfps: { title: string; submission_deadline: string };
}

export default function VendorPortalPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rfpParam = searchParams.get('rfp');
  const supabase = createClient();

  const [view, setView] = useState<'list' | 'submit'>(rfpParam ? 'submit' : 'list');
  const [openRFPs, setOpenRFPs] = useState<RFP[]>([]);
  const [mySubmissions, setMySubmissions] = useState<MySubmission[]>([]);
  const [selectedRFP, setSelectedRFP] = useState<RFP | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [totalPrice, setTotalPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (rfpParam) {
      loadRFP(rfpParam);
    }
  }, [rfpParam]);

  const loadData = async () => {
    // Open RFPs
    const { data: rfps } = await supabase
      .from('rfps')
      .select('*, questionnaire_sections(*, questions(*))')
      .eq('status', 'published')
      .order('created_at', { ascending: false });
    setOpenRFPs((rfps || []) as RFP[]);

    // My submissions
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      const { data: subs } = await supabase
        .from('vendor_submissions')
        .select('*, rfps(title, submission_deadline)')
        .eq('vendor_id', session.user.id)
        .order('created_at', { ascending: false });
      setMySubmissions((subs || []) as MySubmission[]);
    }
  };

  const loadRFP = async (rfpId: string) => {
    const { data: rfp } = await supabase
      .from('rfps')
      .select('*, questionnaire_sections(*, questions(*))')
      .eq('id', rfpId)
      .single();

    if (!rfp) return;

    const sections = (rfp.questionnaire_sections || [])
      .sort((a: Section, b: Section) => a.order_index - b.order_index)
      .map((s: Section) => ({
        ...s,
        questions: (s.questions || []).sort((a: Question, b: Question) => (a as unknown as { order_index: number }).order_index - (b as unknown as { order_index: number }).order_index),
      }));

    setSelectedRFP({ ...rfp, questionnaire_sections: sections } as RFP);
    setView('submit');

    // Load existing submission
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      const { data: sub } = await supabase
        .from('vendor_submissions')
        .select('*, submission_answers(*)')
        .eq('rfp_id', rfpId)
        .eq('vendor_id', session.user.id)
        .single();

      if (sub) {
        setSubmission(sub as unknown as Submission);
        setTotalPrice(sub.total_price?.toString() || '');
        setNotes(sub.notes || '');

        const existingAnswers: Record<string, Answer> = {};
        (sub.submission_answers || []).forEach((a: { question_id: string; answer_text: string; answer_boolean: boolean | null; answer_files: string[] }) => {
          existingAnswers[a.question_id] = {
            answer_text: a.answer_text || '',
            answer_boolean: a.answer_boolean,
            answer_files: a.answer_files || [],
          };
        });
        setAnswers(existingAnswers);
      }
    }
  };

  const handleSave = async (submit: boolean) => {
    setSaving(true);
    setSaved(false);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session || !selectedRFP) {
      setSaving(false);
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('organization_id')
      .eq('id', session.user.id)
      .single();

    // Upsert submission
    const { data: sub, error: subError } = await supabase
      .from('vendor_submissions')
      .upsert({
        ...(submission ? { id: submission.id } : {}),
        rfp_id: selectedRFP.id,
        vendor_id: session.user.id,
        organization_id: profile?.organization_id,
        status: submit ? 'submitted' : 'draft',
        total_price: totalPrice ? parseFloat(totalPrice) : null,
        notes: notes || null,
        submitted_at: submit ? new Date().toISOString() : null,
      }, { onConflict: 'rfp_id,vendor_id' })
      .select()
      .single();

    if (subError || !sub) {
      setSaving(false);
      return;
    }

    setSubmission(sub as unknown as Submission);

    // Upsert answers
    const allQuestions = selectedRFP.questionnaire_sections.flatMap((s) => s.questions);
    for (const question of allQuestions) {
      const answer = answers[question.id];
      if (!answer) continue;

      await supabase
        .from('submission_answers')
        .upsert({
          submission_id: sub.id,
          question_id: question.id,
          answer_text: answer.answer_text || null,
          answer_boolean: answer.answer_boolean,
          answer_files: answer.answer_files || [],
        }, { onConflict: 'submission_id,question_id' });
    }

    setSaving(false);
    setSaved(true);
    if (submit) {
      loadData();
    }
  };

  const updateAnswer = (questionId: string, field: keyof Answer, value: unknown) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        answer_text: prev[questionId]?.answer_text || '',
        answer_boolean: prev[questionId]?.answer_boolean ?? null,
        answer_files: prev[questionId]?.answer_files || [],
        [field]: value,
      },
    }));
  };

  if (view === 'list') {
    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">Vendor Portal</h1>
          <p className="page-subtitle">View open RFPs and manage your proposals</p>
        </div>

        {/* My Submissions */}
        {mySubmissions.length > 0 && (
          <div className="mb-8">
            <h2 className="font-semibold text-gray-900 mb-4">My Proposals</h2>
            <div className="grid grid-cols-1 gap-3">
              {mySubmissions.map((sub) => (
                <div key={sub.id} className="card p-5 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{sub.rfps?.title}</p>
                    <p className="text-sm text-gray-500">
                      Deadline: {formatDate(sub.rfps?.submission_deadline)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`badge ${getSubmissionStatusColor(sub.status)}`}>
                      {sub.status}
                    </span>
                    <button
                      onClick={() => {
                        loadRFP(sub.rfp_id);
                      }}
                      className="btn-secondary text-sm"
                    >
                      {sub.status === 'draft' ? 'Continue' : 'View'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Open RFPs */}
        <div>
          <h2 className="font-semibold text-gray-900 mb-4">Open RFPs</h2>
          {openRFPs.length > 0 ? (
            <div className="grid grid-cols-1 gap-4">
              {openRFPs.map((rfp) => {
                const alreadySubmitted = mySubmissions.some((s) => s.rfp_id === rfp.id);
                return (
                  <div key={rfp.id} className="card p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold text-gray-900">{rfp.title}</h3>
                          {rfp.tags?.map((tag) => (
                            <span key={tag} className="badge bg-gray-100 text-gray-600">{tag}</span>
                          ))}
                        </div>
                        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{rfp.description}</p>
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span>Deadline: {formatDate(rfp.submission_deadline)}</span>
                          {rfp.budget_range && <span>Budget: {rfp.budget_range}</span>}
                          <span>{rfp.questionnaire_sections?.length || 0} sections</span>
                        </div>
                      </div>
                      <div className="ml-4 shrink-0">
                        {alreadySubmitted ? (
                          <button
                            onClick={() => loadRFP(rfp.id)}
                            className="btn-secondary text-sm"
                          >
                            View Proposal
                          </button>
                        ) : (
                          <button
                            onClick={() => loadRFP(rfp.id)}
                            className="btn-primary text-sm"
                          >
                            Submit Proposal
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card py-16 text-center">
              <p className="text-4xl mb-3">📭</p>
              <h3 className="font-semibold text-gray-700">No open RFPs</h3>
              <p className="text-gray-400 text-sm mt-1">Check back later for new opportunities.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Proposal submission form
  if (!selectedRFP) return null;

  const isSubmitted = submission?.status === 'submitted';

  return (
    <div className="max-w-4xl">
      <div className="page-header flex items-center gap-4">
        <button
          onClick={() => { setView('list'); setSelectedRFP(null); }}
          className="text-gray-400 hover:text-gray-600 text-sm"
        >
          ← Back to RFPs
        </button>
        <div className="flex-1">
          <h1 className="page-title">{selectedRFP.title}</h1>
          <p className="page-subtitle">Submit your proposal</p>
        </div>
        {isSubmitted && (
          <span className="badge bg-green-100 text-green-700">Submitted</span>
        )}
      </div>

      {isSubmitted && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 text-sm text-green-700">
          ✓ Your proposal has been submitted. You can view it here but cannot make further edits.
        </div>
      )}

      {/* RFP Description */}
      <div className="card p-6 mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">About this RFP</h2>
        <p className="text-sm text-gray-600 whitespace-pre-wrap">{selectedRFP.description}</p>
        <div className="flex gap-4 mt-4 text-xs text-gray-500">
          <span>Deadline: {formatDate(selectedRFP.submission_deadline)}</span>
          {selectedRFP.budget_range && <span>Budget: {selectedRFP.budget_range}</span>}
        </div>
      </div>

      {/* Questionnaire */}
      {selectedRFP.questionnaire_sections.map((section) => (
        <div key={section.id} className="card p-6 mb-4">
          <h2 className="font-semibold text-gray-900 mb-1">{section.title}</h2>
          {section.description && (
            <p className="text-sm text-gray-500 mb-4">{section.description}</p>
          )}
          <div className="space-y-6">
            {section.questions.map((question, idx) => (
              <div key={question.id}>
                <label className="block text-sm font-medium text-gray-800 mb-2">
                  {idx + 1}. {question.text}
                  {question.is_required && <span className="text-red-500 ml-1">*</span>}
                  <span className="text-xs text-gray-400 font-normal ml-2">
                    ({question.question_type.replace(/_/g, ' ')})
                  </span>
                </label>

                {question.question_type === 'text' && (
                  <input
                    type="text"
                    value={answers[question.id]?.answer_text || ''}
                    onChange={(e) => updateAnswer(question.id, 'answer_text', e.target.value)}
                    className="input"
                    disabled={isSubmitted}
                    placeholder="Your answer..."
                  />
                )}

                {question.question_type === 'long_text' && (
                  <textarea
                    value={answers[question.id]?.answer_text || ''}
                    onChange={(e) => updateAnswer(question.id, 'answer_text', e.target.value)}
                    className="input min-h-[120px]"
                    disabled={isSubmitted}
                    placeholder="Your detailed response..."
                  />
                )}

                {question.question_type === 'yes_no' && (
                  <div className="flex gap-3">
                    {[true, false].map((val) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => !isSubmitted && updateAnswer(question.id, 'answer_boolean', val)}
                        className={`px-6 py-2 rounded-lg border text-sm font-medium transition-colors ${
                          answers[question.id]?.answer_boolean === val
                            ? 'bg-primary-600 border-primary-600 text-white'
                            : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                        } ${isSubmitted ? 'cursor-default' : ''}`}
                      >
                        {val ? 'Yes' : 'No'}
                      </button>
                    ))}
                  </div>
                )}

                {question.question_type === 'multiple_choice' && question.options && (
                  <div className="space-y-2">
                    {question.options.map((option) => (
                      <label key={option} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name={`q_${question.id}`}
                          value={option}
                          checked={answers[question.id]?.answer_text === option}
                          onChange={() => !isSubmitted && updateAnswer(question.id, 'answer_text', option)}
                          disabled={isSubmitted}
                          className="text-primary-600"
                        />
                        <span className="text-sm text-gray-700">{option}</span>
                      </label>
                    ))}
                  </div>
                )}

                {question.question_type === 'file_upload' && (
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center text-sm text-gray-400">
                    <p>📎 File upload — connect to Supabase Storage</p>
                    <p className="text-xs mt-1">Upload your files via Supabase Storage in production</p>
                  </div>
                )}

                {question.question_type === 'pricing_table' && (
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">Item</th>
                          <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">Qty</th>
                          <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">Unit Price</th>
                          <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td colSpan={4} className="px-3 py-3 text-xs text-gray-400 text-center">
                            Pricing table — use total price field below
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Pricing & Notes */}
      <div className="card p-6 mb-6">
        <h2 className="font-semibold text-gray-900 mb-4">Pricing & Notes</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Total Proposed Price (USD)</label>
            <input
              type="number"
              value={totalPrice}
              onChange={(e) => setTotalPrice(e.target.value)}
              className="input"
              disabled={isSubmitted}
              placeholder="e.g., 75000"
            />
          </div>
          <div>
            <label className="label">Additional Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input"
              disabled={isSubmitted}
              placeholder="Any additional information..."
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      {!isSubmitted && (
        <div className="flex gap-3 justify-end">
          {saved && <span className="text-green-600 text-sm font-medium self-center">✓ Saved</span>}
          <button
            onClick={() => handleSave(false)}
            disabled={saving}
            className="btn-secondary"
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            onClick={() => handleSave(true)}
            disabled={saving}
            className="btn-primary"
          >
            {saving ? 'Submitting...' : 'Submit Proposal'}
          </button>
        </div>
      )}
    </div>
  );
}
