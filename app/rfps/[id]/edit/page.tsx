'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

export default function EditRFPPage() {
  const params = useParams();
  const router = useRouter();
  const rfpId = params.id as string;
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('draft');
  const [submissionDeadline, setSubmissionDeadline] = useState('');
  const [evaluationDeadline, setEvaluationDeadline] = useState('');
  const [budgetRange, setBudgetRange] = useState('');
  const [tags, setTags] = useState('');

  useEffect(() => {
    loadRFP();
  }, [rfpId]);

  const loadRFP = async () => {
    const { data: rfp } = await supabase
      .from('rfps')
      .select('*')
      .eq('id', rfpId)
      .single();

    if (rfp) {
      setTitle(rfp.title);
      setDescription(rfp.description);
      setStatus(rfp.status);
      setSubmissionDeadline(rfp.submission_deadline ? rfp.submission_deadline.slice(0, 16) : '');
      setEvaluationDeadline(rfp.evaluation_deadline ? rfp.evaluation_deadline.slice(0, 16) : '');
      setBudgetRange(rfp.budget_range || '');
      setTags((rfp.tags || []).join(', '));
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);

    const { error: updateError } = await supabase
      .from('rfps')
      .update({
        title,
        description,
        status,
        submission_deadline: submissionDeadline || null,
        evaluation_deadline: evaluationDeadline || null,
        budget_range: budgetRange || null,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      })
      .eq('id', rfpId);

    if (updateError) {
      setError(updateError.message);
    } else {
      router.push(`/rfps/${rfpId}`);
    }
    setSaving(false);
  };

  if (loading) {
    return <div className="text-gray-400 py-12 text-center">Loading...</div>;
  }

  return (
    <div className="max-w-3xl">
      <div className="page-header flex items-center gap-4">
        <Link href={`/rfps/${rfpId}`} className="text-gray-400 hover:text-gray-600 text-sm">← Back</Link>
        <div>
          <h1 className="page-title">Edit RFP</h1>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="card p-8 space-y-6">
        <div>
          <label className="label">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input"
          />
        </div>

        <div>
          <label className="label">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input min-h-[140px]"
          />
        </div>

        <div>
          <label className="label">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
            <option value="awarded">Awarded</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Submission Deadline</label>
            <input
              type="datetime-local"
              value={submissionDeadline}
              onChange={(e) => setSubmissionDeadline(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label">Evaluation Deadline</label>
            <input
              type="datetime-local"
              value={evaluationDeadline}
              onChange={(e) => setEvaluationDeadline(e.target.value)}
              className="input"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Budget Range</label>
            <input
              type="text"
              value={budgetRange}
              onChange={(e) => setBudgetRange(e.target.value)}
              className="input"
              placeholder="e.g., $50,000 – $100,000"
            />
          </div>
          <div>
            <label className="label">Tags (comma-separated)</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="input"
              placeholder="e.g., software, SaaS"
            />
          </div>
        </div>

        <div className="flex gap-3 justify-end pt-2">
          <Link href={`/rfps/${rfpId}`} className="btn-secondary">Cancel</Link>
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
