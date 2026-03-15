# AI RFP Platform

A modern, AI-native Request for Proposal (RFP) platform built with Next.js, Supabase, and Vercel. Inspired by Bonfire/Euna and Scout RFP, optimized for non-technical teams.

## Features

- **RFP Creation** — Build RFPs with custom questionnaires, evaluation criteria, deadlines, and reusable templates
- **Questionnaire Builder** — 6 question types: text, long response, yes/no, multiple choice, file upload, pricing table
- **Vendor Portal** — Vendors submit structured proposals and respond to questionnaires
- **Evaluation Workspace** — Evaluators score proposals with weighted criteria
- **Vendor Comparison Dashboard** — Side-by-side comparison with CSV export
- **AI Analysis** — Summarize proposals, extract strengths/weaknesses, identify gaps (OpenAI or Claude)
- **Role-Based Access** — Procurement Admin, Manager, Evaluator, Vendor

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend & Backend | Next.js 14 (App Router) |
| Database | Supabase PostgreSQL |
| Auth | Supabase Auth |
| Storage | Supabase Storage |
| Hosting | Vercel |
| AI | OpenAI GPT-4o-mini or Anthropic Claude |

---

## Getting Started (Local Development)

### Step 1: Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a free account
2. Click **New Project**
3. Name it `ai-rfp-platform`
4. Save your database password somewhere safe
5. Wait for the project to spin up (~2 minutes)

### Step 2: Set Up the Database

1. In your Supabase project, go to **SQL Editor**
2. Click **New query**
3. Copy the entire contents of `supabase/migrations/001_initial_schema.sql`
4. Paste it into the SQL editor and click **Run**
5. You should see "Success" — all tables are now created

### Step 3: Set Up Storage Buckets

In Supabase SQL Editor, run:
```sql
INSERT INTO storage.buckets (id, name, public) VALUES ('rfp-attachments', 'rfp-attachments', false);
INSERT INTO storage.buckets (id, name, public) VALUES ('proposal-documents', 'proposal-documents', false);
```

### Step 4: Get Your API Keys

1. In Supabase, go to **Settings → API**
2. Copy:
   - **Project URL** (starts with `https://`)
   - **anon/public key** (safe to expose in browser)
   - **service_role key** (keep secret — server only)

### Step 5: Clone and Configure

```bash
# Clone the repo
git clone <your-repo-url>
cd ai-rfp-platform

# Install dependencies
npm install

# Copy the example env file
cp .env.local.example .env.local
```

Now edit `.env.local` with your values:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Optional: Add at least one AI key for AI analysis
ANTHROPIC_API_KEY=sk-ant-...
# OR
OPENAI_API_KEY=sk-...

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Step 6: Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Deploying to Vercel

### Step 1: Push to GitHub

If you haven't already:
```bash
git add .
git commit -m "Initial commit"
git push origin main
```

### Step 2: Connect to Vercel

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub
2. Click **Add New → Project**
3. Select your `ai-rfp-platform` repository
4. Click **Import**

### Step 3: Add Environment Variables

Before deploying, add your environment variables in Vercel:

1. In the Vercel project setup screen, expand **Environment Variables**
2. Add each variable from your `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ANTHROPIC_API_KEY` (optional)
   - `OPENAI_API_KEY` (optional)
   - `NEXT_PUBLIC_APP_URL` = your Vercel URL (e.g., `https://your-app.vercel.app`)

### Step 4: Deploy

Click **Deploy**. Vercel will build and deploy your app in ~2 minutes.

Your app will be live at `https://your-app.vercel.app`.

---

## User Roles

| Role | What They Can Do |
|------|-----------------|
| **Procurement Admin** | Create/manage RFPs, view all submissions, manage users |
| **Procurement Manager** | Create/manage RFPs, view submissions, run AI analysis |
| **Evaluator** | Score vendor proposals, view comparison dashboard |
| **Vendor** | View published RFPs, submit proposals |

---

## Project Structure

```
/app
  /login          — Sign in page
  /signup         — Create account page
  /dashboard      — Main dashboard
  /rfps
    /new          — Create new RFP (multi-step form)
    /[id]         — RFP detail page
    /[id]/edit    — Edit RFP
    /[id]/evaluate — Evaluation workspace
    /[id]/compare — Vendor comparison dashboard
  /vendors
    /portal       — Vendor proposal submission
  /evaluations    — Evaluator's overview
  /api
    /rfps         — REST API for RFPs
    /ai/analyze   — AI analysis endpoint

/components
  /ui             — Shared UI (Sidebar, etc.)
  /rfp            — RFP-specific components
  /evaluation     — AI analysis panel

/lib
  /supabase       — Supabase client (browser + server)
  /ai             — AI analysis utilities
  /utils.ts       — Shared utilities

/types
  /database.ts    — TypeScript types for all DB tables

/supabase
  /migrations     — SQL schema
```

---

## AI Analysis Setup

The platform supports two AI providers. Add at least one API key:

**Option A: Anthropic Claude (Recommended)**
1. Go to [console.anthropic.com](https://console.anthropic.com)
2. Create an API key
3. Add `ANTHROPIC_API_KEY=sk-ant-...` to your env

**Option B: OpenAI**
1. Go to [platform.openai.com](https://platform.openai.com)
2. Create an API key
3. Add `OPENAI_API_KEY=sk-...` to your env

Without an AI key, the platform works fully — AI analysis will show a placeholder message.

---

## Customization

### Adding a new question type
Edit `app/rfps/new/page.tsx` and add to the `QUESTION_TYPES` array.

### Changing the color scheme
Edit `tailwind.config.ts` and update the `primary` color values.

### Adding email notifications
Integrate [Resend](https://resend.com) or Supabase Edge Functions for email.

---

## Support

For questions or issues, open a GitHub Issue in this repository.
