/**
 * AI Analysis utilities for vendor proposals
 * Supports both OpenAI and Anthropic Claude
 */

interface ProposalData {
  rfpTitle: string;
  rfpDescription: string;
  vendorName: string;
  answers: Array<{
    question: string;
    answer: string;
    required: boolean;
  }>;
}

interface AIAnalysisResult {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missing_requirements: string[];
  compliance_score: number;
}

function buildPrompt(proposal: ProposalData): string {
  const answersText = proposal.answers
    .map(
      (a) =>
        `Q: ${a.question}${a.required ? ' (Required)' : ''}\nA: ${a.answer || '[Not answered]'}`
    )
    .join('\n\n');

  return `You are an expert procurement analyst reviewing a vendor proposal.

RFP Title: ${proposal.rfpTitle}
RFP Description: ${proposal.rfpDescription}

Vendor: ${proposal.vendorName}

Proposal Responses:
${answersText}

Please analyze this proposal and provide a JSON response with:
1. summary: A 2-3 sentence executive summary of the proposal
2. strengths: Array of 3-5 key strengths (short bullet points)
3. weaknesses: Array of 3-5 areas of concern or weaknesses
4. missing_requirements: Array of required questions that were not answered or inadequately addressed
5. compliance_score: A score from 0-100 based on how well the vendor addressed all requirements

Respond ONLY with valid JSON matching this structure:
{
  "summary": "string",
  "strengths": ["string"],
  "weaknesses": ["string"],
  "missing_requirements": ["string"],
  "compliance_score": number
}`;
}

export async function analyzeProposalWithOpenAI(
  proposal: ProposalData
): Promise<AIAnalysisResult> {
  const response = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ proposal, provider: 'openai' }),
  });

  if (!response.ok) {
    throw new Error('Failed to analyze proposal');
  }

  return response.json();
}

export async function analyzeProposalWithClaude(
  proposal: ProposalData
): Promise<AIAnalysisResult> {
  const response = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ proposal, provider: 'anthropic' }),
  });

  if (!response.ok) {
    throw new Error('Failed to analyze proposal');
  }

  return response.json();
}

export async function analyzeProposal(proposal: ProposalData): Promise<AIAnalysisResult> {
  // Use whichever AI provider is configured
  if (process.env.NEXT_PUBLIC_AI_PROVIDER === 'anthropic') {
    return analyzeProposalWithClaude(proposal);
  }
  return analyzeProposalWithOpenAI(proposal);
}

export { buildPrompt };
export type { ProposalData, AIAnalysisResult };
