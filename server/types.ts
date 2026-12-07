export type AIProviderType = 'gemini' | 'openai_compatible' | 'offline_heuristic';

export interface Student {
  id: number;
  name: string;
  roll_no: string;
  target_score: number;
  notes: string;
  archived: number;
  created_at: string;
  updated_at: string;
}

export interface StudentSummary extends Student {
  test_count: number;
  average_percentage: number | null;
  latest_percentage: number | null;
  latest_test_date: string | null;
  highest_percentage: number | null;
  lowest_percentage: number | null;
  subject_breakdown: SubjectStanding[];
}

export interface SubjectStanding {
  subject_id: number;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  test_count: number;
  latest_percentage: number | null;
  latest_marks: string | null;
  latest_date: string | null;
  average_percentage: number | null;
  highest_percentage: number | null;
  lowest_percentage: number | null;
}

export interface Subject {
  id: number;
  name: string;
  code: string;
  color: string;
  max_default_marks: number;
  sort_order: number;
  active: number;
}

export interface TestPaper {
  id: number;
  title: string;
  subject_id: number | null;
  test_date: string;
  topic: string;
  max_marks: number;
  question_text: string;
  file_name: string;
  file_path: string;
  file_mime: string;
  file_size: number;
  extracted_text: string;
  created_at: string;
}

export interface TestRecord {
  id: number;
  student_id: number;
  student_name?: string;
  student_roll_no?: string;
  subject_id: number;
  subject_name?: string;
  subject_code?: string;
  subject_color?: string;
  paper_id: number | null;
  paper_title?: string | null;
  paper_file_name?: string | null;
  paper_file_mime?: string | null;
  paper_question_text?: string | null;
  paper_extracted_text?: string | null;
  test_date: string;
  topic: string;
  marks_obtained: number;
  max_marks: number;
  percentage: number;
  grade: string;
  remarks: string;
  created_at: string;
  updated_at: string;
}

export interface StructuredAIFeedback {
  headline: string;
  performance_snapshot: string;
  likely_weak_areas: string[];
  question_type_or_paper_gaps: string[];
  conceptual_gaps: string[];
  board_readiness_steps: {
    category: string;
    action: string;
  }[];
  revision_schedule: string;
  strengths_and_encouragement: string;
}

export interface AIFeedbackRecord {
  id: number;
  scope_type: 'test' | 'student' | 'subject' | 'batch';
  student_id: number | null;
  subject_id: number | null;
  test_id: number | null;
  date_from: string;
  date_to: string;
  provider_used: string;
  model_used: string;
  summary: string;
  feedback: StructuredAIFeedback;
  created_at: string;
}

export interface TeacherSettings {
  teacher_name: string;
  institution_name: string;
  ai_provider: AIProviderType;
  ai_model: string;
  ai_base_url: string;
  has_api_key: boolean;
  low_score_threshold: number;
  session_timeout_minutes: number;
  sample_seeded: boolean;
}
