'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

interface Section {
  title: string;
  description: string;
  questions: Question[];
}

interface Question {
  text: string;
  question_type: string;
  is_required: boolean;
  weight: number;
  options: string[];
}

const QUESTION_TYPES = [
  { value: 'text', label: 'Short Text' },
  { value: 'long_text', label: 'Long Response' },
  { value: 'yes_no', label: 'Yes / No' },
  { value: 'multiple_choice', label: 'Multiple Choice' },
  { value: 'file_upload', label: 'File Upload' },
  { value: 'pricing_table', label: 'Pricing Table' },
];

export default function NewRFPPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);

  // Step 1: Basic Info
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submissionDeadline, setSubmissionDeadline] = useState('');
  const [evaluationDeadline, setEvaluationDeadline] = useState('');
  const [budgetRange, setBudgetRange] = useState('');
  const [tags, setTags] = useState('');
  const [isTemplate, setIsTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');

  // Step 2: Questionnaire
  const [sections, setSections] = useState<Section[]>([
    {
      title: 'Company Information',
      description: 'Tell us about your company',
      questions: [
        {
          text: 'Describe your company and relevant experience',
          question_type: 'long_text',
          is_required: true,
          weight: 2,
          options: [],
        },
      ],
    },
  ]);

  const addSection = () => {
    setSections([
      ...sections,
      { title: 'New Section', description: '', questions: [] },
    ]);
  };

  const addQuestion = (sectionIndex: number) => {
    const updated = [...sections];
    updated[sectionIndex].questions.push({
      text: 'New question',
      question_type: 'text',
      is_required: true,
      weight: 1,
      options: [],
    });
    setSections(updated);
  };

  const updateSection = (index: number, field: keyof Section, value: string) => {
    const updated = [...sections];
    (updated[index] as unknown as Record<string, unknown>)[field] = value;
    setSections(updated);
  };

  const updateQuestion = (
    sectionIndex: number,
    questionIndex: number,
    field: keyof Question,
    value: unknown
  ) => {
    const updated = [...sections];
    (updated[sectionIndex].questions[questionIndex] as unknown as Record<string, unknown>)[field] = value;
    setSections(updated);
  };

  const removeQuestion = (sectionIndex: number, questionIndex: number) => {
    const updated = [...sections];
    updated[sectionIndex].questions.splice(questionIndex, 1);
    setSections(updated);
  };

  const removeSection = (sectionIndex: number) => {
    setSections(sections.filter((_, i) => i !== sectionIndex));
  };

  const handleSubmit = async (publishNow: boolean) => {
    setLoading(true);
    setError(null);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('organization_id')
      .eq('id', session.user.id)
      .single();

    // Create RFP
    const { data: rfp, error: rfpError } = await supabase
      .from('rfps')
      .insert({
        title,
        description,
        status: publishNow ? 'published' : 'draft',
        organization_id: profile?.organization_id,
        created_by: session.user.id,
        submission_deadline: submissionDeadline || null,
        evaluation_deadline: evaluationDeadline || null,
        budget_range: budgetRange || null,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        is_template: isTemplate,
        template_name: isTemplate ? templateName : null,
      })
      .select()
      .single();

    if (rfpError || !rfp) {
      setError(rfpError?.message || 'Failed to create RFP');
      setLoading(false);
      return;
    }

    // Create questionnaire sections and questions
    for (let si = 0; si < sections.length; si++) {
      const section = sections[si];
      const { data: sectionData, error: sectionError } = await supabase
        .from('questionnaire_sections')
        .insert({
          rfp_id: rfp.id,
          title: section.title,
          description: section.description,
          order_index: si,
        })
        .select()
        .single();

      if (sectionError || !sectionData) continue;

      for (let qi = 0; qi < section.questions.length; qi++) {
        const question = section.questions[qi];
        await supabase.from('questions').insert({
          section_id: sectionData.id,
          text: question.text,
          question_type: question.question_type,
          is_required: question.is_required,
          weight: question.weight,
          options: question.options.length > 0 ? question.options : null,
          order_index: qi,
        });
      }
    }

    router.push(`/rfps/${rfp.id}`);
  };

  return (
    <div className="max-w-4xl">
      <div className="page-header flex items-center gap-4">
        <Link href="/rfps" className="text-gray-400 hover:text-gray-600 text-sm">← Back</Link>
        <div>
          <h1 className="page-title">Create New RFP</h1>
          <p className="page-subtitle">Build your request for proposal</p>
        </div>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-4 mb-8">
        {[
          { n: 1, label: 'Basic Info' },
          { n: 2, label: 'Questionnaire' },
        ].map(({ n, label }) => (
          <button
            key={n}
            onClick={() => setStep(n)}
            className={`flex items-center gap-2 text-sm font-medium pb-2 border-b-2 transition-colors ${
              step === n
                ? 'border-primary-600 text-primary-600'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            <span className={`w-6 h-6 rounded-full text-xs flex items-center justify-center ${
              step === n ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-600'
            }`}>
              {n}
            </span>
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Step 1: Basic Info */}
      {step === 1 && (
        <div className="card p-8 space-y-6">
          <div>
            <label className="label">RFP Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input"
              placeholder="e.g., Enterprise CRM Software — 2025"
            />
          </div>

          <div>
            <label className="label">Description *</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input min-h-[120px]"
              placeholder="Describe the project, goals, scope, and requirements..."
            />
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
                placeholder="e.g., software, SaaS, enterprise"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
            <input
              type="checkbox"
              id="isTemplate"
              checked={isTemplate}
              onChange={(e) => setIsTemplate(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-primary-600"
            />
            <label htmlFor="isTemplate" className="text-sm font-medium text-gray-700">
              Save as reusable template
            </label>
          </div>

          {isTemplate && (
            <div>
              <label className="label">Template Name</label>
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                className="input"
                placeholder="e.g., Standard Software RFP Template"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              onClick={() => setStep(2)}
              disabled={!title || !description}
              className="btn-primary"
            >
              Next: Questionnaire →
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Questionnaire Builder */}
      {step === 2 && (
        <div className="space-y-6">
          {sections.map((section, si) => (
            <div key={si} className="card p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 grid grid-cols-2 gap-3 mr-4">
                  <input
                    type="text"
                    value={section.title}
                    onChange={(e) => updateSection(si, 'title', e.target.value)}
                    className="input font-semibold"
                    placeholder="Section title"
                  />
                  <input
                    type="text"
                    value={section.description}
                    onChange={(e) => updateSection(si, 'description', e.target.value)}
                    className="input"
                    placeholder="Section description (optional)"
                  />
                </div>
                <button onClick={() => removeSection(si)} className="text-red-400 hover:text-red-600 text-sm">
                  Remove
                </button>
              </div>

              <div className="space-y-4">
                {section.questions.map((q, qi) => (
                  <div key={qi} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                    <div className="flex items-start gap-3 mb-3">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={q.text}
                          onChange={(e) => updateQuestion(si, qi, 'text', e.target.value)}
                          className="input text-sm"
                          placeholder="Question text"
                        />
                      </div>
                      <button onClick={() => removeQuestion(si, qi)} className="text-red-400 hover:text-red-600 text-xs mt-2">
                        ✕
                      </button>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <select
                        value={q.question_type}
                        onChange={(e) => updateQuestion(si, qi, 'question_type', e.target.value)}
                        className="input text-xs w-auto"
                      >
                        {QUESTION_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                      <label className="flex items-center gap-1.5 text-xs text-gray-600">
                        <input
                          type="checkbox"
                          checked={q.is_required}
                          onChange={(e) => updateQuestion(si, qi, 'is_required', e.target.checked)}
                        />
                        Required
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-gray-600">
                        Weight:
                        <input
                          type="number"
                          value={q.weight}
                          onChange={(e) => updateQuestion(si, qi, 'weight', parseFloat(e.target.value))}
                          className="input text-xs w-16"
                          min="0"
                          step="0.5"
                        />
                      </label>
                    </div>
                    {q.question_type === 'multiple_choice' && (
                      <div className="mt-3">
                        <input
                          type="text"
                          placeholder="Options (comma-separated)"
                          value={q.options.join(', ')}
                          onChange={(e) =>
                            updateQuestion(si, qi, 'options', e.target.value.split(',').map((o) => o.trim()))
                          }
                          className="input text-xs"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                onClick={() => addQuestion(si)}
                className="mt-4 text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                + Add Question
              </button>
            </div>
          ))}

          <button onClick={addSection} className="btn-secondary w-full">
            + Add Section
          </button>

          <div className="flex gap-3 justify-end">
            <button onClick={() => setStep(1)} className="btn-secondary">
              ← Back
            </button>
            <button
              onClick={() => handleSubmit(false)}
              disabled={loading}
              className="btn-secondary"
            >
              {loading ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              onClick={() => handleSubmit(true)}
              disabled={loading || !title}
              className="btn-primary"
            >
              {loading ? 'Publishing...' : 'Publish RFP'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
