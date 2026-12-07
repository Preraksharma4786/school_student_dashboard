import type {
  AIFeedbackItem,
  AuthStatus,
  HodReportData,
  StudentSummary,
  Subject,
  TeacherSettings,
  TestPaper,
  TestRecord,
} from '../types';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = isFormData
    ? {}
    : { 'Content-Type': 'application/json' };

  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 401 && !url.startsWith('/api/auth/')) {
    unauthorizedHandler?.();
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  authStatus: () => request<AuthStatus>('/api/auth/status'),
  login: (pin: string) =>
    request<{ ok: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  changePin: (currentPin: string, newPin: string) =>
    request<{ ok: boolean }>('/api/auth/change-pin', {
      method: 'POST',
      body: JSON.stringify({ currentPin, newPin }),
    }),

  getStudents: (includeArchived = false) =>
    request<{ students: StudentSummary[] }>(
      `/api/students?includeArchived=${includeArchived ? '1' : '0'}`
    ),
  getStudentDetail: (id: number) =>
    request<{ student: StudentSummary; tests: TestRecord[]; feedbacks: AIFeedbackItem[] }>(
      `/api/students/${id}`
    ),
  createStudent: (payload: {
    name: string;
    roll_no: string;
    target_score: number;
    notes: string;
  }) =>
    request<{ student: StudentSummary }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStudent: (
    id: number,
    payload: Partial<{
      name: string;
      roll_no: string;
      target_score: number;
      notes: string;
      archived: boolean;
    }>
  ) =>
    request<{ student: StudentSummary }>(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteStudent: (id: number) =>
    request<{ ok: boolean }>(`/api/students/${id}`, { method: 'DELETE' }),

  getSubjects: () => request<{ subjects: Subject[] }>('/api/subjects'),
  createSubject: (payload: {
    name: string;
    code: string;
    color: string;
    max_default_marks: number;
  }) =>
    request<{ subject: Subject }>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSubject: (
    id: number,
    payload: Partial<{
      name: string;
      code: string;
      color: string;
      max_default_marks: number;
      active: boolean;
    }>
  ) =>
    request<{ subject: Subject }>(`/api/subjects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getTests: (filters?: {
    studentId?: string | number;
    subjectId?: string | number;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.studentId) params.set('studentId', String(filters.studentId));
    if (filters?.subjectId) params.set('subjectId', String(filters.subjectId));
    if (filters?.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params.set('dateTo', filters.dateTo);
    if (filters?.search) params.set('search', filters.search);
    const qs = params.toString();
    return request<{ tests: TestRecord[] }>(`/api/tests${qs ? `?${qs}` : ''}`);
  },
  createTests: (payload: Record<string, unknown>) =>
    request<{ tests: TestRecord[]; count: number }>('/api/tests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTest: (id: number, payload: Record<string, unknown>) =>
    request<{ test: TestRecord }>(`/api/tests/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteTest: (id: number) =>
    request<{ ok: boolean }>(`/api/tests/${id}`, { method: 'DELETE' }),

  getPapers: () => request<{ papers: TestPaper[] }>('/api/papers'),
  uploadPaper: async (formData: FormData) => {
    const file = formData.get('file');
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, '');
    if (file instanceof File && supabaseUrl) {
      const { upload } = await request<{
        upload: { path: string; token: string; bucket: string };
      }>('/api/papers/upload-url', {
        method: 'POST',
        body: JSON.stringify({
          file_name: file.name,
          file_mime: file.type,
          file_size: file.size,
        }),
      });

      const uploadBody = new FormData();
      uploadBody.append('cacheControl', '3600');
      uploadBody.append('', file);
      const uploadResponse = await fetch(
        `${supabaseUrl}/storage/v1/object/upload/sign/${encodeURIComponent(upload.bucket)}/${encodeURIComponent(upload.path)}?token=${encodeURIComponent(upload.token)}`,
        {
          method: 'PUT',
          headers: { 'x-upsert': 'false' },
          body: uploadBody,
        }
      );
      if (!uploadResponse.ok) {
        throw new Error(`Could not upload paper file to Supabase Storage (${uploadResponse.status}).`);
      }

      const metadata: Record<string, string> = {};
      formData.forEach((value, key) => {
        if (key !== 'file' && typeof value === 'string') metadata[key] = value;
      });
      return request<{ paper: TestPaper }>('/api/papers', {
        method: 'POST',
        body: JSON.stringify({
          ...metadata,
          file_path: upload.path,
          file_name: file.name,
          file_mime: file.type,
          file_size: file.size,
        }),
      });
    }

    return request<{ paper: TestPaper }>('/api/papers', {
      method: 'POST',
      body: formData,
    });
  },
  deletePaper: (id: number) =>
    request<{ ok: boolean }>(`/api/papers/${id}`, { method: 'DELETE' }),

  getAiHistory: (studentId?: number) =>
    request<{ items: AIFeedbackItem[] }>(
      `/api/ai/history${studentId ? `?studentId=${studentId}` : ''}`
    ),
  generateAiFeedback: (payload: {
    scope_type: 'test' | 'student' | 'subject' | 'batch';
    test_id?: number;
    student_id?: number;
    subject_id?: number;
    date_from?: string;
    date_to?: string;
    teacher_focus_note?: string;
  }) =>
    request<{ item: AIFeedbackItem }>('/api/ai/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getReportSummary: (filters?: {
    studentId?: string | number;
    dateFrom?: string;
    dateTo?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.studentId) params.set('studentId', String(filters.studentId));
    if (filters?.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params.set('dateTo', filters.dateTo);
    const qs = params.toString();
    return request<{
      report: HodReportData;
      institution_name: string;
      teacher_name: string;
    }>(`/api/reports/summary${qs ? `?${qs}` : ''}`);
  },

  getSettings: () => request<{ settings: TeacherSettings }>('/api/settings'),
  updateSettings: (payload: Record<string, unknown>) =>
    request<{ settings: TeacherSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resetData: () =>
    request<{ ok: boolean; settings: TeacherSettings }>('/api/settings/reset-data', {
      method: 'POST',
    }),
  reseedSample: () =>
    request<{ ok: boolean; settings: TeacherSettings }>('/api/settings/reseed-sample', {
      method: 'POST',
    }),
};
