'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { formatCurrency, downloadCSV } from '@/lib/utils';
import AIAnalysisPanel from '@/components/evaluation/AIAnalysisPanel';

interface VendorSummary {
  id: string;
  vendorName: string;
  organization: string;
  status: string;
  totalPrice: number | null;
  technicalScore: number;
  complianceScore: number | null;
  totalScore: number;
  submissionId: string;
}

export default function VendorComparisonPage() {
  const params = useParams();
  const rfpId = params.id as string;
  const supabase = createClient();

  const [vendors, setVendors] = useState<VendorSummary[]>([]);
  const [rfpTitle, setRfpTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedForAI, setSelectedForAI] = useState<string | null>(null);

  useEffect(() => {
    loadComparison();
  }, [rfpId]);

  const loadComparison = async () => {
    const { data: rfp } = await supabase
      .from('rfps')
      .select('title')
      .eq('id', rfpId)
      .single();
    setRfpTitle(rfp?.title || '');

    // Load submissions with scores
    const { data: submissions } = await supabase
      .from('vendor_submissions')
      .select(`
        *,
        profiles(*),
        organizations(*),
        evaluation_scores(score, max_score, evaluation_id)
      `)
      .eq('rfp_id', rfpId)
      .in('status', ['submitted', 'under_review', 'accepted', 'rejected']);

    // Load AI analyses
    const { data: analyses } = await supabase
      .from('ai_analyses')
      .select('submission_id, compliance_score')
      .in('submission_id', (submissions || []).map((s) => s.id));

    const summaries: VendorSummary[] = (submissions || []).map((sub) => {
      const scores = sub.evaluation_scores || [];
      const totalWeight = scores.reduce(
        (sum: number, s: { score: number; max_score: number }) => sum + s.max_score,
        0
      );
      const weightedSum = scores.reduce(
        (sum: number, s: { score: number; max_score: number }) => sum + s.score,
        0
      );
      const technicalScore = totalWeight > 0
        ? Math.round((weightedSum / totalWeight) * 100)
        : 0;

      const analysis = analyses?.find((a) => a.submission_id === sub.id);

      return {
        id: sub.vendor_id,
        vendorName: sub.profiles?.full_name || 'Unknown',
        organization: sub.organizations?.name || '—',
        status: sub.status,
        totalPrice: sub.total_price,
        technicalScore,
        complianceScore: analysis?.compliance_score || null,
        totalScore: Math.round((technicalScore + (analysis?.compliance_score || 0)) / (analysis ? 2 : 1)),
        submissionId: sub.id,
      };
    });

    summaries.sort((a, b) => b.totalScore - a.totalScore);
    setVendors(summaries);
    setLoading(false);
  };

  const handleExportCSV = () => {
    const data = vendors.map((v, i) => ({
      Rank: i + 1,
      Vendor: v.vendorName,
      Organization: v.organization,
      Status: v.status,
      'Technical Score': `${v.technicalScore}%`,
      'Compliance Score': v.complianceScore ? `${v.complianceScore}%` : 'N/A',
      'Total Score': `${v.totalScore}%`,
      'Price Summary': v.totalPrice ? formatCurrency(v.totalPrice) : 'Not provided',
    }));
    downloadCSV(data, `${rfpTitle}-vendor-comparison.csv`);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-50';
    if (score >= 60) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-gray-400">Loading comparison...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
            <Link href={`/rfps/${rfpId}`} className="hover:text-gray-700">← Back to RFP</Link>
          </div>
          <h1 className="page-title">Vendor Comparison</h1>
          <p className="page-subtitle">{rfpTitle}</p>
        </div>
        <button onClick={handleExportCSV} className="btn-secondary">
          Export CSV
        </button>
      </div>

      {vendors.length === 0 ? (
        <div className="card py-16 text-center">
          <p className="text-4xl mb-3">📊</p>
          <h3 className="font-semibold text-gray-700">No submitted proposals</h3>
          <p className="text-gray-400 text-sm mt-1">Vendor proposals will appear here once submitted.</p>
        </div>
      ) : (
        <>
          {/* Comparison Table */}
          <div className="card overflow-hidden mb-6">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Vendor</th>
                  <th>Technical Score</th>
                  <th>Compliance Score</th>
                  <th>Price Summary</th>
                  <th>Total Score</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {vendors.map((vendor, index) => (
                  <tr key={vendor.id}>
                    <td className="font-semibold text-gray-500">#{index + 1}</td>
                    <td>
                      <div>
                        <p className="font-medium text-gray-900">{vendor.vendorName}</p>
                        <p className="text-xs text-gray-500">{vendor.organization}</p>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${getScoreColor(vendor.technicalScore)}`}>
                        {vendor.technicalScore}%
                      </span>
                    </td>
                    <td>
                      {vendor.complianceScore !== null ? (
                        <span className={`badge ${getScoreColor(vendor.complianceScore)}`}>
                          {vendor.complianceScore}%
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">Not analyzed</span>
                      )}
                    </td>
                    <td className="font-medium">
                      {vendor.totalPrice ? formatCurrency(vendor.totalPrice) : (
                        <span className="text-gray-400 text-xs">Not provided</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge font-bold ${getScoreColor(vendor.totalScore)}`}>
                        {vendor.totalScore}%
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${
                        vendor.status === 'accepted' ? 'bg-green-100 text-green-700' :
                        vendor.status === 'rejected' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {vendor.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex gap-1">
                        <Link
                          href={`/rfps/${rfpId}/evaluate?submission=${vendor.submissionId}`}
                          className="btn-ghost text-xs"
                        >
                          Score
                        </Link>
                        <button
                          onClick={() => setSelectedForAI(
                            selectedForAI === vendor.submissionId ? null : vendor.submissionId
                          )}
                          className="btn-ghost text-xs"
                        >
                          🤖 AI
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* AI Analysis Panel */}
          {selectedForAI && (
            <AIAnalysisPanel
              submissionId={selectedForAI}
              rfpId={rfpId}
              onClose={() => setSelectedForAI(null)}
              onAnalysisComplete={loadComparison}
            />
          )}

          {/* Score visualization */}
          <div className="card p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Score Comparison</h3>
            <div className="space-y-4">
              {vendors.map((vendor) => (
                <div key={vendor.id}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-gray-700">{vendor.vendorName}</span>
                    <span className="text-sm text-gray-500">{vendor.totalScore}%</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        vendor.totalScore >= 80 ? 'bg-green-500' :
                        vendor.totalScore >= 60 ? 'bg-yellow-500' :
                        'bg-red-500'
                      }`}
                      style={{ width: `${vendor.totalScore}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
