import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const cookieStore = cookies();
  const supabase = createRouteHandlerClient({ cookies: () => cookieStore });

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { submissionId, rfpId } = await req.json();
  if (!submissionId || !rfpId) {
    return NextResponse.json({ error: 'Missing submissionId or rfpId' }, { status: 400 });
  }

  // Load submission data
  const { data: submission } = await supabase
    .from('vendor_submissions')
    .select(`
      *,
      profiles(full_name),
      organizations(name),
      submission_answers(
        answer_text,
        answer_boolean,
        questions(text, is_required)
      )
    `)
    .eq('id', submissionId)
    .single();

  const { data: rfp } = await supabase
    .from('rfps')
    .select('title, description')
    .eq('id', rfpId)
    .single();

  if (!submission || !rfp) {
    return NextResponse.json({ error: 'Data not found' }, { status: 404 });
  }

  const answers = (submission.submission_answers || []).map((a: {
    questions?: { text?: string; is_required?: boolean };
    answer_text?: string | null;
    answer_boolean?: boolean | null;
  }) => ({
    question: a.questions?.text || 'Unknown question',
    answer: a.answer_text || (a.answer_boolean !== null ? (a.answer_boolean ? 'Yes' : 'No') : '[No response]'),
    required: a.questions?.is_required || false,
  }));

  const prompt = `You are an expert procurement analyst reviewing a vendor proposal.

RFP Title: ${rfp.title}
RFP Description: ${rfp.description}

Vendor: ${(submission as { profiles?: { full_name?: string } }).profiles?.full_name || 'Unknown'}
Organization: ${(submission as { organizations?: { name?: string } }).organizations?.name || 'Unknown'}

Proposal Responses:
${answers.map((a: { question: string; required: boolean; answer: string }) => `Q: ${a.question}${a.required ? ' (Required)' : ''}\nA: ${a.answer}`).join('\n\n')}

Analyze this proposal and respond ONLY with valid JSON:
{
  "summary": "2-3 sentence executive summary",
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "weaknesses": ["weakness 1", "weakness 2"],
  "missing_requirements": ["missing item 1"],
  "compliance_score": 75
}`;

  let analysisResult;

  try {
    // Try Anthropic Claude first
    if (process.env.ANTHROPIC_API_KEY) {
      const anthropicResponse = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          max_tokens: 1024,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (anthropicResponse.ok) {
        const data = await anthropicResponse.json();
        const text = data.content?.[0]?.text || '';
        analysisResult = JSON.parse(text);
      }
    }

    // Fallback to OpenAI
    if (!analysisResult && process.env.OPENAI_API_KEY) {
      const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: 'You are an expert procurement analyst. Always respond with valid JSON only.' },
            { role: 'user', content: prompt },
          ],
          response_format: { type: 'json_object' },
        }),
      });

      if (openaiResponse.ok) {
        const data = await openaiResponse.json();
        analysisResult = JSON.parse(data.choices[0]?.message?.content || '{}');
      }
    }

    if (!analysisResult) {
      // Mock analysis if no AI keys configured
      analysisResult = {
        summary: 'AI analysis requires an API key. Configure ANTHROPIC_API_KEY or OPENAI_API_KEY in your environment variables.',
        strengths: ['Configure AI API key to see AI-generated strengths'],
        weaknesses: ['Configure AI API key to see AI-generated weaknesses'],
        missing_requirements: [],
        compliance_score: 0,
      };
    }

    // Save to database
    await supabase
      .from('ai_analyses')
      .upsert({
        submission_id: submissionId,
        summary: analysisResult.summary,
        strengths: analysisResult.strengths,
        weaknesses: analysisResult.weaknesses,
        missing_requirements: analysisResult.missing_requirements,
        compliance_score: analysisResult.compliance_score,
        generated_at: new Date().toISOString(),
      }, { onConflict: 'submission_id' });

    return NextResponse.json(analysisResult);
  } catch (error) {
    console.error('AI analysis error:', error);
    return NextResponse.json(
      { error: 'Failed to analyze proposal. Check AI API key configuration.' },
      { status: 500 }
    );
  }
}
