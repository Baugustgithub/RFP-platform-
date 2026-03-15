import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export default async function HomePage() {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();

  if (session) {
    redirect('/dashboard');
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-primary-900 via-primary-800 to-primary-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Navigation */}
        <nav className="flex items-center justify-between py-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
              <span className="text-primary-700 font-bold text-sm">RFP</span>
            </div>
            <span className="text-white font-semibold text-lg">AI RFP Platform</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-primary-200 hover:text-white text-sm font-medium transition-colors">
              Sign In
            </Link>
            <Link href="/signup" className="bg-white text-primary-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-50 transition-colors">
              Get Started
            </Link>
          </div>
        </nav>

        {/* Hero */}
        <div className="text-center py-24">
          <div className="inline-flex items-center gap-2 bg-primary-800 border border-primary-600 rounded-full px-4 py-1.5 text-sm text-primary-200 mb-8">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
            AI-Native Procurement Platform
          </div>
          <h1 className="text-5xl sm:text-6xl font-bold text-white mb-6 leading-tight">
            Procurement, <br />
            <span className="text-primary-300">Reimagined with AI</span>
          </h1>
          <p className="text-xl text-primary-200 max-w-3xl mx-auto mb-12 leading-relaxed">
            Create RFPs, collect vendor proposals, evaluate with AI assistance, and make confident
            procurement decisions — all in one platform.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/signup" className="bg-white text-primary-700 px-8 py-4 rounded-xl text-base font-semibold hover:bg-primary-50 transition-colors shadow-lg">
              Start Free Today
            </Link>
            <Link href="/login" className="border border-primary-500 text-white px-8 py-4 rounded-xl text-base font-semibold hover:bg-primary-800 transition-colors">
              Sign In to Dashboard
            </Link>
          </div>
        </div>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-24">
          {[
            {
              icon: '📋',
              title: 'RFP Creation',
              description: 'Build comprehensive RFPs with custom questionnaires, evaluation criteria, and reusable templates.',
            },
            {
              icon: '🤝',
              title: 'Vendor Portal',
              description: 'Vendors submit structured proposals with file uploads, pricing tables, and questionnaire responses.',
            },
            {
              icon: '🤖',
              title: 'AI Analysis',
              description: 'Automatically summarize proposals, identify strengths and weaknesses, and flag missing requirements.',
            },
            {
              icon: '⚖️',
              title: 'Evaluation Workspace',
              description: 'Evaluators score vendors with weighted criteria. Aggregate scores for objective comparison.',
            },
            {
              icon: '📊',
              title: 'Vendor Comparison',
              description: 'Side-by-side comparison dashboard with technical scores, compliance, and pricing.',
            },
            {
              icon: '🔒',
              title: 'Role-Based Access',
              description: 'Granular permissions for admins, managers, evaluators, and vendors. Built on Supabase Auth.',
            },
          ].map((feature) => (
            <div key={feature.title} className="bg-primary-800 bg-opacity-50 border border-primary-700 rounded-xl p-6">
              <div className="text-3xl mb-3">{feature.icon}</div>
              <h3 className="text-white font-semibold text-lg mb-2">{feature.title}</h3>
              <p className="text-primary-300 text-sm leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
