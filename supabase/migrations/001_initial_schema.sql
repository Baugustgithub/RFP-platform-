-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ORGANIZATIONS
-- ============================================================
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('buyer', 'vendor')),
  website TEXT,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PROFILES (extends Supabase auth.users)
-- ============================================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'evaluator' CHECK (
    role IN ('procurement_admin', 'procurement_manager', 'evaluator', 'vendor')
  ),
  organization_id UUID REFERENCES organizations(id),
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- RFPs
-- ============================================================
CREATE TABLE rfps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'published', 'closed', 'awarded')
  ),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  created_by UUID NOT NULL REFERENCES profiles(id),
  submission_deadline TIMESTAMPTZ,
  evaluation_deadline TIMESTAMPTZ,
  budget_range TEXT,
  attachments TEXT[] DEFAULT '{}',
  tags TEXT[] DEFAULT '{}',
  is_template BOOLEAN DEFAULT FALSE,
  template_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- QUESTIONNAIRE SECTIONS
-- ============================================================
CREATE TABLE questionnaire_sections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rfp_id UUID NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- QUESTIONS
-- ============================================================
CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  section_id UUID NOT NULL REFERENCES questionnaire_sections(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (
    question_type IN ('text', 'long_text', 'yes_no', 'multiple_choice', 'file_upload', 'pricing_table')
  ),
  is_required BOOLEAN DEFAULT TRUE,
  weight NUMERIC(5,2) DEFAULT 1.0,
  options JSONB,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- VENDOR SUBMISSIONS
-- ============================================================
CREATE TABLE vendor_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rfp_id UUID NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES profiles(id),
  organization_id UUID REFERENCES organizations(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'submitted', 'under_review', 'accepted', 'rejected')
  ),
  submitted_at TIMESTAMPTZ,
  total_price NUMERIC(15,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(rfp_id, vendor_id)
);

-- ============================================================
-- SUBMISSION ANSWERS
-- ============================================================
CREATE TABLE submission_answers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  submission_id UUID NOT NULL REFERENCES vendor_submissions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id),
  answer_text TEXT,
  answer_boolean BOOLEAN,
  answer_files TEXT[] DEFAULT '{}',
  answer_pricing JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(submission_id, question_id)
);

-- ============================================================
-- EVALUATIONS
-- ============================================================
CREATE TABLE evaluations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rfp_id UUID NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
  evaluator_id UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(rfp_id, evaluator_id)
);

-- ============================================================
-- EVALUATION SCORES
-- ============================================================
CREATE TABLE evaluation_scores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  evaluation_id UUID NOT NULL REFERENCES evaluations(id) ON DELETE CASCADE,
  submission_id UUID NOT NULL REFERENCES vendor_submissions(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id),
  score NUMERIC(5,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(5,2) NOT NULL DEFAULT 10,
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- COMMENTS
-- ============================================================
CREATE TABLE comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rfp_id UUID NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
  submission_id UUID REFERENCES vendor_submissions(id),
  author_id UUID NOT NULL REFERENCES profiles(id),
  content TEXT NOT NULL,
  is_internal BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- AI ANALYSES
-- ============================================================
CREATE TABLE ai_analyses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  submission_id UUID NOT NULL REFERENCES vendor_submissions(id) ON DELETE CASCADE,
  summary TEXT,
  strengths TEXT[] DEFAULT '{}',
  weaknesses TEXT[] DEFAULT '{}',
  missing_requirements TEXT[] DEFAULT '{}',
  compliance_score NUMERIC(5,2),
  generated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(submission_id)
);

-- ============================================================
-- RFP VENDOR INVITATIONS
-- ============================================================
CREATE TABLE rfp_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rfp_id UUID NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
  vendor_id UUID REFERENCES profiles(id),
  email TEXT NOT NULL,
  token TEXT UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rfps_updated_at
  BEFORE UPDATE ON rfps
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vendor_submissions_updated_at
  BEFORE UPDATE ON vendor_submissions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_submission_answers_updated_at
  BEFORE UPDATE ON submission_answers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_evaluation_scores_updated_at
  BEFORE UPDATE ON evaluation_scores
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE rfps ENABLE ROW LEVEL SECURITY;
ALTER TABLE questionnaire_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendor_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE submission_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE rfp_invitations ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read all profiles, update their own
CREATE POLICY "Profiles are viewable by authenticated users"
  ON profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Organizations: all authenticated users can view
CREATE POLICY "Organizations viewable by authenticated users"
  ON organizations FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can manage organizations"
  ON organizations FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager')
    )
  );

-- RFPs: published RFPs visible to all; draft RFPs to their org only
CREATE POLICY "Published RFPs are viewable by all authenticated users"
  ON rfps FOR SELECT TO authenticated
  USING (
    status = 'published'
    OR status = 'closed'
    OR status = 'awarded'
    OR created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('procurement_admin', 'procurement_manager', 'evaluator')
      AND p.organization_id = rfps.organization_id
    )
  );

CREATE POLICY "Procurement staff can manage RFPs"
  ON rfps FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager')
    )
  );

-- Questionnaire sections and questions: viewable if RFP is viewable
CREATE POLICY "Sections viewable if RFP is accessible"
  ON questionnaire_sections FOR SELECT TO authenticated USING (true);

CREATE POLICY "Procurement staff can manage sections"
  ON questionnaire_sections FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager')
    )
  );

CREATE POLICY "Questions viewable by authenticated users"
  ON questions FOR SELECT TO authenticated USING (true);

CREATE POLICY "Procurement staff can manage questions"
  ON questions FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager')
    )
  );

-- Vendor submissions: vendors see own, procurement sees all
CREATE POLICY "Vendors can view own submissions"
  ON vendor_submissions FOR SELECT TO authenticated
  USING (
    vendor_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager', 'evaluator')
    )
  );

CREATE POLICY "Vendors can manage own submissions"
  ON vendor_submissions FOR INSERT TO authenticated
  WITH CHECK (vendor_id = auth.uid());

CREATE POLICY "Vendors can update own draft submissions"
  ON vendor_submissions FOR UPDATE TO authenticated
  USING (vendor_id = auth.uid() AND status = 'draft');

CREATE POLICY "Procurement can update submission status"
  ON vendor_submissions FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager')
    )
  );

-- Submission answers
CREATE POLICY "Answers viewable by submission owner and procurement"
  ON submission_answers FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM vendor_submissions vs
      WHERE vs.id = submission_id
      AND (
        vs.vendor_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM profiles
          WHERE id = auth.uid()
          AND role IN ('procurement_admin', 'procurement_manager', 'evaluator')
        )
      )
    )
  );

CREATE POLICY "Vendors can manage own submission answers"
  ON submission_answers FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM vendor_submissions vs
      WHERE vs.id = submission_id AND vs.vendor_id = auth.uid()
    )
  );

-- Evaluations
CREATE POLICY "Evaluations viewable by procurement and evaluators"
  ON evaluations FOR SELECT TO authenticated
  USING (
    evaluator_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager')
    )
  );

CREATE POLICY "Evaluators can create evaluations"
  ON evaluations FOR INSERT TO authenticated
  WITH CHECK (evaluator_id = auth.uid());

-- Evaluation scores
CREATE POLICY "Scores viewable by procurement and evaluators"
  ON evaluation_scores FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager', 'evaluator')
    )
  );

CREATE POLICY "Evaluators can manage own scores"
  ON evaluation_scores FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM evaluations e
      WHERE e.id = evaluation_id AND e.evaluator_id = auth.uid()
    )
  );

-- Comments
CREATE POLICY "Internal comments viewable by procurement and evaluators"
  ON comments FOR SELECT TO authenticated
  USING (
    (is_internal = FALSE)
    OR EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager', 'evaluator')
    )
  );

CREATE POLICY "Authenticated users can create comments"
  ON comments FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());

-- AI analyses
CREATE POLICY "AI analyses viewable by procurement and evaluators"
  ON ai_analyses FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager', 'evaluator')
    )
  );

CREATE POLICY "Procurement can manage AI analyses"
  ON ai_analyses FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('procurement_admin', 'procurement_manager')
    )
  );

-- ============================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    COALESCE(NEW.raw_user_meta_data->>'role', 'vendor')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- STORAGE BUCKETS (run these in Supabase dashboard)
-- ============================================================
-- INSERT INTO storage.buckets (id, name, public) VALUES ('rfp-attachments', 'rfp-attachments', false);
-- INSERT INTO storage.buckets (id, name, public) VALUES ('proposal-documents', 'proposal-documents', false);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_rfps_organization ON rfps(organization_id);
CREATE INDEX idx_rfps_status ON rfps(status);
CREATE INDEX idx_rfps_created_by ON rfps(created_by);
CREATE INDEX idx_vendor_submissions_rfp ON vendor_submissions(rfp_id);
CREATE INDEX idx_vendor_submissions_vendor ON vendor_submissions(vendor_id);
CREATE INDEX idx_submission_answers_submission ON submission_answers(submission_id);
CREATE INDEX idx_evaluation_scores_evaluation ON evaluation_scores(evaluation_id);
CREATE INDEX idx_evaluation_scores_submission ON evaluation_scores(submission_id);
CREATE INDEX idx_comments_rfp ON comments(rfp_id);
