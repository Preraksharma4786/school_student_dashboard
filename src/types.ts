export type AIProviderType = 'gemini' | 'openai_compatible' | 'offline_heuristic';

export interface AuthStatus {
  authenticated: boolean;
  teacher_name?: string;
  institution_name?: string;
  using_default_pin?: boolean;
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

export interface StudentSummary {
  id: number;
  name: string;
  roll_no: string;
  target_score: number;
  notes: string;
  archived: number;
  created_at: string;
  updated_at: string;
  test_count: number;
  average_percentage: number | null;
  latest_percentage: number | null;
  latest_test_date: string | null;
  highest_percentage: number | null;
  lowest_percentage: number | null;
  subject_breakdown: SubjectStanding[];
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
  subject_name?: string;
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
  student_name: string;
  student_roll_no: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  paper_id: number | null;
  paper_title: string | null;
  paper_file_name: string | null;
  paper_file_mime: string | null;
  paper_question_text: string | null;
  paper_extracted_text: string | null;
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

export interface AIFeedbackItem {
  id: number;
  scope_type: 'test' | 'student' | 'subject' | 'batch';
  student_id: number | null;
  student_name?: string | null;
  subject_id: number | null;
  subject_name?: string | null;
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

export interface HodReportData {
  generated_at: string;
  scope: 'student' | 'batch';
  selected_student: StudentSummary | null;
  date_from: string;
  date_to: string;
  low_score_threshold: number;
  kpis: {
    total_students: number;
    total_tests: number;
    overall_average_percentage: number | null;
    low_score_count: number;
    students_needing_intervention: number;
  };
  subject_standing: {
    subject_id: number;
    subject_name: string;
    subject_code: string;
    test_count: number;
    average_percentage: number | null;
    highest_percentage: number | null;
    lowest_percentage: number | null;
    below_threshold_count: number;
  }[];
  student_standing: {
    student_id: number;
    name: string;
    roll_no: string;
    target_score: number;
    test_count: number;
    average_percentage: number | null;
    latest_percentage: number | null;
    latest_subject: string | null;
    latest_date: string | null;
    highest_percentage: number | null;
    lowest_percentage: number | null;
    trend_delta: number | null;
    risk_status: 'On Track' | 'Watch' | 'Needs Intervention' | 'No Data';
  }[];
  low_score_alerts: {
    test_id: number;
    student_id: number;
    student_name: string;
    student_roll_no: string;
    subject_id: number;
    subject_name: string;
    test_date: string;
    topic: string;
    marks_obtained: number;
    max_marks: number;
    percentage: number;
    reason: string;
  }[];
  date_trends: {
    date: string;
    average_percentage: number;
    test_count: number;
  }[];
  recent_ai_feedback: AIFeedbackItem[];
  tests: TestRecord[];
}
