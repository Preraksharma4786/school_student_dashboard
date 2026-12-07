import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  FileSpreadsheet,
  Sparkles,
  FileBarChart2,
  Settings,
  Lock,
  Plus,
  ShieldAlert,
  Menu,
  X,
} from 'lucide-react';
import { api, setUnauthorizedHandler } from './api/client';
import type {
  AuthStatus,
  StudentSummary,
  Subject,
  TeacherSettings,
  TestPaper,
  TestRecord,
} from './types';
import { LoginScreen } from './components/LoginScreen';
import { DashboardTab } from './components/DashboardTab';
import { StudentsTab } from './components/StudentsTab';
import { TestsAndPapersTab } from './components/TestsAndPapersTab';
import { AICoachTab } from './components/AICoachTab';
import { ReportsTab } from './components/ReportsTab';
import { SettingsTab } from './components/SettingsTab';
import { TestEntryModal } from './components/TestEntryModal';

type TabKey = 'dashboard' | 'students' | 'tests' | 'ai' | 'reports' | 'settings';

export function App() {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tests, setTests] = useState<TestRecord[]>([]);
  const [papers, setPapers] = useState<TestPaper[]>([]);
  const [settings, setSettings] = useState<TeacherSettings | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Test Entry Modal
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<TestRecord | null>(null);
  const [defaultStudentId, setDefaultStudentId] = useState<number | undefined>(undefined);

  const checkAuth = useCallback(async () => {
    try {
      const status = await api.authStatus();
      setAuth(status);
    } catch {
      setAuth({ authenticated: false });
    }
  }, []);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [stRes, subRes, testRes, paperRes, setRes] = await Promise.all([
        api.getStudents(true),
        api.getSubjects(),
        api.getTests(),
        api.getPapers(),
        api.getSettings(),
      ]);
      setStudents(stRes.students);
      setSubjects(subRes.subjects);
      setTests(testRes.tests);
      setPapers(paperRes.papers);
      setSettings(setRes.settings);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuth({ authenticated: false });
    });
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (auth?.authenticated) {
      loadAllData();
    }
  }, [auth?.authenticated, loadAllData]);

  const handleLockDesk = async () => {
    await api.logout();
    setStudents([]);
    setTests([]);
    setPapers([]);
    setAuth({ authenticated: false });
  };

  const openNewTestModal = (studentId?: number) => {
    setEditingTest(null);
    setDefaultStudentId(studentId);
    setTestModalOpen(true);
  };

  const openEditTestModal = (test: TestRecord) => {
    setEditingTest(test);
    setDefaultStudentId(undefined);
    setTestModalOpen(true);
  };

  if (auth === null) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300 text-sm">
        Checking private session...
      </div>
    );
  }

  if (!auth.authenticated) {
    return (
      <LoginScreen
        onUnlocked={() => {
          checkAuth();
        }}
      />
    );
  }

  const navItems: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'dashboard', label: 'Daily Desk', icon: LayoutDashboard },
    { key: 'students', label: 'Students & Subjects', icon: Users },
    { key: 'tests', label: 'Tests & Papers', icon: FileSpreadsheet },
    { key: 'ai', label: 'AI Academic Coach', icon: Sparkles },
    { key: 'reports', label: 'HOD & Director Reports', icon: FileBarChart2 },
    { key: 'settings', label: 'Privacy & Settings', icon: Settings },
  ];

  const activeTabLabel = navItems.find((n) => n.key === activeTab)?.label || 'BoardTrack';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden no-print"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-950 text-slate-100 flex flex-col transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-base font-extrabold tracking-tight text-white">BoardTrack 10</div>
            <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
              {settings?.institution_name || auth.institution_name}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ key, label, icon: Icon }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveTab(key);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="text-[11px] text-slate-400">
            Signed in as{' '}
            <span className="font-semibold text-slate-200 block truncate">
              {settings?.teacher_name || auth.teacher_name}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLockDesk}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" /> Lock Private Desk
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-300 text-slate-700"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-extrabold text-slate-900">{activeTabLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {loadingData && (
              <span className="text-[11px] text-slate-500 hidden sm:inline">Syncing...</span>
            )}
            <button
              type="button"
              onClick={() => openNewTestModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow-2xs cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Log Daily Test
            </button>
          </div>
        </header>

        {/* Default PIN Security Reminder */}
        {auth.using_default_pin && (
          <div className="no-print bg-slate-900 text-slate-100 px-4 sm:px-6 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
              <span>
                You are currently using the initial default PIN (<code>202610</code>). Set a
                personal teacher PIN in Settings to secure hostel student records.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="text-amber-300 font-semibold underline cursor-pointer"
            >
              Change PIN now
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {settings && (
            <>
              {activeTab === 'dashboard' && (
                <DashboardTab
                  students={students}
                  tests={tests}
                  settings={settings}
                  onOpenNewTest={() => openNewTestModal()}
                  onNavigate={(tab) => setActiveTab(tab)}
                  onRefresh={loadAllData}
                />
              )}

              {activeTab === 'students' && (
                <StudentsTab
                  students={students}
                  subjects={subjects}
                  lowScoreThreshold={settings.low_score_threshold}
                  onRefresh={loadAllData}
                  onLogTestForStudent={(sid) => openNewTestModal(sid)}
                />
              )}

              {activeTab === 'tests' && (
                <TestsAndPapersTab
                  students={students}
                  subjects={subjects}
                  papers={papers}
                  lowScoreThreshold={settings.low_score_threshold}
                  onEditTest={openEditTestModal}
                  onOpenNewTest={() => openNewTestModal()}
                  onRefresh={loadAllData}
                />
              )}

              {activeTab === 'ai' && (
                <AICoachTab
                  students={students}
                  subjects={subjects}
                  tests={tests}
                  settings={settings}
                  onGoSettings={() => setActiveTab('settings')}
                />
              )}

              {activeTab === 'reports' && <ReportsTab students={students} />}

              {activeTab === 'settings' && (
                <SettingsTab settings={settings} onRefresh={() => { loadAllData(); checkAuth(); }} />
              )}
            </>
          )}
        </main>
      </div>

      <TestEntryModal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        onSaved={loadAllData}
        students={students}
        subjects={subjects}
        papers={papers}
        editingTest={editingTest}
        defaultStudentId={defaultStudentId}
      />
    </div>
  );
}

export default App;
