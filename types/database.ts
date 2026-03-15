export type UserRole = 'procurement_admin' | 'procurement_manager' | 'evaluator' | 'vendor';
export type RFPStatus = 'draft' | 'published' | 'closed' | 'awarded';
export type SubmissionStatus = 'draft' | 'submitted' | 'under_review' | 'accepted' | 'rejected';
export type QuestionType = 'text' | 'long_text' | 'yes_no' | 'multiple_choice' | 'file_upload' | 'pricing_table';

export interface Organization {
  id: string;
  name: string;
  type: 'buyer' | 'vendor';
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  organization_id: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
  organizations?: Organization;
}

export interface RFP {
  id: string;
  title: string;
  description: string;
  status: RFPStatus;
  organization_id: string;
  created_by: string;
  submission_deadline: string | null;
  evaluation_deadline: string | null;
  budget_range: string | null;
  attachments: string[];
  tags: string[];
  is_template: boolean;
  template_name: string | null;
  created_at: string;
  updated_at: string;
  organizations?: Organization;
  profiles?: Profile;
  questionnaire_sections?: QuestionnaireSection[];
  vendor_submissions?: VendorSubmission[];
}

export interface QuestionnaireSection {
  id: string;
  rfp_id: string;
  title: string;
  description: string | null;
  order_index: number;
  created_at: string;
  questions?: Question[];
}

export interface Question {
  id: string;
  section_id: string;
  text: string;
  question_type: QuestionType;
  is_required: boolean;
  weight: number;
  options: string[] | null;
  order_index: number;
  created_at: string;
}

export interface VendorSubmission {
  id: string;
  rfp_id: string;
  vendor_id: string;
  organization_id: string | null;
  status: SubmissionStatus;
  submitted_at: string | null;
  total_price: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  organizations?: Organization;
  submission_answers?: SubmissionAnswer[];
  evaluation_scores?: EvaluationScore[];
}

export interface SubmissionAnswer {
  id: string;
  submission_id: string;
  question_id: string;
  answer_text: string | null;
  answer_boolean: boolean | null;
  answer_files: string[];
  answer_pricing: PricingItem[] | null;
  created_at: string;
  updated_at: string;
  questions?: Question;
}

export interface PricingItem {
  item: string;
  quantity: number;
  unit_price: number;
  total: number;
  notes?: string;
}

export interface Evaluation {
  id: string;
  rfp_id: string;
  evaluator_id: string;
  created_at: string;
  profiles?: Profile;
  evaluation_scores?: EvaluationScore[];
}

export interface EvaluationScore {
  id: string;
  evaluation_id: string;
  submission_id: string;
  question_id: string | null;
  score: number;
  max_score: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  questions?: Question;
}

export interface Comment {
  id: string;
  rfp_id: string;
  submission_id: string | null;
  author_id: string;
  content: string;
  is_internal: boolean;
  created_at: string;
  profiles?: Profile;
}

export interface AIAnalysis {
  id: string;
  submission_id: string;
  summary: string | null;
  strengths: string[];
  weaknesses: string[];
  missing_requirements: string[];
  compliance_score: number | null;
  generated_at: string;
}
