'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

interface AIAnalysis {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missing_requirements: string[];
  compliance_score: number;
}

interface AIAnalysisPanelProps {
  submissionId: string;
  rfpId: string;
  onClose: () => void;
  onAnalysisComplete: () => void;
}

export default function AIAnalysisPanel({
  submissionId,
  rfpId,
  onClose,
  onAnalysisComplete,
}: AIAnalysisPanelProps) {
  const supabase = createClient();
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadExistingAnalysis();
  }, [submissionId]);

  const loadExistingAnalysis = async () => {
    const { data } = await supabase
      .from('ai_analyses')
      .select('*')
      .eq('submission_id', submissionId)
      .single();

    if (data) {
      setAnalysis({
        summary: data.summary || '',
        strengths: data.strengths || [],
        weaknesses: data.weaknesses || [],
        missing_requirements: data.missing_requirements || [],
        compliance_score: data.compliance_score || 0,
      });
    }
  };

  const runAnalysis = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId, rfpId }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'AI analysis failed');
      }

      const result = await response.json();
      setAnalysis(result);
      onAnalysisComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-6 border-l-4 border-purple-500">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">🤖</span>
          <h3 className="font-semibold text-gray-900">AI Analysis</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={runAnalysis}
            disabled={loading}
            className="btn-secondary text-sm"
          >
            {loading ? 'Analyzing...' : analysis ? 'Re-analyze' : 'Run Analysis'}
          </button>
          <button onClick={onClose} className="btn-ghost text-sm text-gray-400">
            ✕
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 mb-4">
          {error}
          <p className="text-xs mt-1 text-red-500">
            Make sure your AI API key is configured in environment variables.
          </p>
        </div>
      )}

      {loading && (
        <div className="text-center py-8">
          <div className="inline-block w-8 h-8 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin mb-3" />
          <p className="text-sm text-gray-500">Analyzing vendor proposal with AI...</p>
        </div>
      )}

      {analysis && !loading && (
        <div className="space-y-4">
          {/* Compliance Score */}
          <div className="flex items-center gap-4 p-4 bg-purple-50 rounded-lg">
            <div className="text-center">
              <p className="text-3xl font-bold text-purple-700">{analysis.compliance_score}%</p>
              <p className="text-xs text-purple-500">Compliance Score</p>
            </div>
            <div className="flex-1">
              <div className="h-2 bg-purple-100 rounded-full">
                <div
                  className="h-full bg-purple-600 rounded-full"
                  style={{ width: `${analysis.compliance_score}%` }}
                />
              </div>
            </div>
          </div>

          {/* Summary */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-2">Executive Summary</h4>
            <p className="text-sm text-gray-600 leading-relaxed bg-gray-50 rounded-lg p-3">
              {analysis.summary}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Strengths */}
            <div>
              <h4 className="text-sm font-semibold text-green-700 mb-2">✓ Strengths</h4>
              <ul className="space-y-1">
                {analysis.strengths.map((s, i) => (
                  <li key={i} className="text-xs text-gray-600 flex items-start gap-2">
                    <span className="text-green-500 mt-0.5">•</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            {/* Weaknesses */}
            <div>
              <h4 className="text-sm font-semibold text-red-700 mb-2">⚠ Weaknesses</h4>
              <ul className="space-y-1">
                {analysis.weaknesses.map((w, i) => (
                  <li key={i} className="text-xs text-gray-600 flex items-start gap-2">
                    <span className="text-red-500 mt-0.5">•</span>
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Missing Requirements */}
          {analysis.missing_requirements.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-yellow-700 mb-2">Missing Requirements</h4>
              <ul className="space-y-1">
                {analysis.missing_requirements.map((req, i) => (
                  <li key={i} className="text-xs text-gray-600 flex items-start gap-2">
                    <span className="text-yellow-500 mt-0.5">⚠</span>
                    {req}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {!analysis && !loading && !error && (
        <div className="text-center py-8 text-gray-400">
          <p className="text-3xl mb-2">🤖</p>
          <p className="text-sm">Click &quot;Run Analysis&quot; to get AI insights about this proposal</p>
        </div>
      )}
    </div>
  );
}
