import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Briefcase,
  Sliders,
  Volume2,
  Bell,
  Palette,
  Shield,
  Lock,
  Save,
  Download,
  Trash2,
  LogOut,
  Eye,
  EyeOff,
  CheckCircle2,
  Info,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import {
  getSettings,
  updateSettings,
  updateSettingsAccount,
  updateSettingsProfile,
  changeAccountPassword,
  exportPersonalData,
  deleteUserAccount,
} from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import SettingsSectionCard from '../components/settings/SettingsSectionCard.jsx';
import ToggleSwitch from '../components/settings/ToggleSwitch.jsx';
import ConfirmModal from '../components/settings/ConfirmModal.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const JOB_ROLES = [
  'Software Developer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Data Analyst',
  'Data Scientist',
  'Machine Learning Engineer',
  'AI Engineer',
  'Java Developer',
  'Python Developer',
  'DevOps Engineer',
  'QA Engineer',
];

const EXPERIENCE_LEVELS = [
  'Student / Fresher',
  '0-1 Years',
  '1-3 Years',
  '3-5 Years',
  '5+ Years',
];

const INTERVIEW_TYPES = [
  'Technical Interview',
  'HR Interview',
  'Coding Interview',
  'Project-Based Interview',
  'Mixed Interview',
];

const SPEECH_LANGUAGES = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-IN', label: 'English (India)' },
  { value: 'en-GB', label: 'English (UK)' },
];

export default function Settings() {
  const { logout, refreshUser } = useAuth();
  const { setTheme } = useTheme();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [account, setAccount] = useState({
    fullName: '',
    email: '',
    createdAt: '',
    status: 'Active',
  });

  const [profile, setProfile] = useState({
    fullName: '',
    phone: '',
    education: '',
    college: '',
    degree: '',
    specialization: '',
    graduationYear: '',
    experienceLevel: '',
    technicalSkills: '',
    careerInterests: '',
  });

  const [dataOverview, setDataOverview] = useState({
    resumesCount: 0,
    interviewsCount: 0,
    reportsCount: 0,
  });

  const [settings, setSettings] = useState({
    preferredDifficulty: 'Medium',
    preferredInterviewType: 'Technical Interview',
    preferredQuestionCount: 5,
    preferredDuration: 15,
    preferredJobRole: 'Full Stack Developer',
    enableResumeQuestions: true,
    enableJdQuestions: false,
    enableFollowUpQuestions: true,
    voiceEnabled: true,
    autoReadQuestions: false,
    enableQuestionReadAloud: true,
    speechLanguage: 'en-US',
    preferredVoice: '',
    speechRate: 1.0,
    manualTypingFallback: true,
    theme: 'light',
    notificationPreferences: {
      interviewCompletion: true,
      performanceReports: true,
      roadmapReminders: true,
      productUpdates: false,
    },
  });

  // Browser speech capabilities
  const hasSpeechRecognition =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const hasSpeechSynthesis =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [availableVoices, setAvailableVoices] = useState([]);

  // Section save states
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Password form
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [showPw, setShowPw] = useState(false);

  // Delete account modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    if (!hasSpeechSynthesis) return undefined;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      setAvailableVoices(list.filter((v) => v.lang.startsWith('en')));
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [hasSpeechSynthesis]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getSettings();
        if (!active) return;
        setAccount(data.account);
        setProfile(data.profile);
        setDataOverview(data.dataOverview);
        setSettings(data.settings);
        if (data.settings?.theme) {
          setTheme(data.settings.theme);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load settings.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [setTheme]);

  const showBannerSuccess = (msg) => {
    setError('');
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (savingAccount) return;
    setSavingAccount(true);
    setError('');
    try {
      const res = await updateSettingsAccount({ fullName: account.fullName });
      setAccount(res.account);
      setProfile((prev) => ({ ...prev, fullName: res.account.fullName }));
      await refreshUser();
      showBannerSuccess('Account details updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update account details.');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    setError('');
    try {
      const res = await updateSettingsProfile(profile);
      setProfile(res.profile);
      setAccount((prev) => ({ ...prev, fullName: res.profile.fullName }));
      await refreshUser();
      showBannerSuccess('Candidate profile updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update candidate profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSettings = async (overrideSettings = null, customMsg = null) => {
    if (savingPrefs) return;
    setSavingPrefs(true);
    setError('');
    const payload = overrideSettings || settings;
    try {
      const res = await updateSettings(payload);
      setSettings(res.settings);
      if (res.settings?.theme) {
        setTheme(res.settings.theme);
      }
      showBannerSuccess(customMsg || 'Preferences and settings saved successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save settings.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleThemeSelect = (mode) => {
    setTheme(mode);
    const next = { ...settings, theme: mode };
    setSettings(next);
    handleSaveSettings(next, `Appearance updated to ${mode} mode.`);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (savingPassword) return;
    setError('');
    setSavingPassword(true);
    try {
      const res = await changeAccountPassword(pwForm);
      setPwForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      showBannerSuccess(res.message || 'Password updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExportData = async () => {
    if (exporting) return;
    setExporting(true);
    setError('');
    try {
      const blob = await exportPersonalData();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `InterviewIQ_Personal_Data.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showBannerSuccess('Personal data export downloaded.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to export personal data.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deletingAccount) return;
    setDeletingAccount(true);
    setError('');
    try {
      await deleteUserAccount({
        confirmation: deleteConfirmText,
        password: deletePassword,
      });
      await logout();
      navigate('/login', {
        replace: true,
        state: { message: 'Your account has been permanently deleted.' },
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete account.');
      setDeletingAccount(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (loading) {
    return <LoadingSpinner label="Loading your InterviewIQ settings..." />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your InterviewIQ account, candidate profile, interview defaults, voice
          preferences, appearance, privacy, and security.
        </p>
      </div>

      <ErrorMessage message={error} />

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 1. Account Settings */}
      <SettingsSectionCard
        id="account"
        title="Account Settings"
        description="Manage your registered candidate account details"
        icon={User}
      >
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Candidate Name
              </label>
              <input
                type="text"
                required
                value={account.fullName}
                onChange={(e) =>
                  setAccount((prev) => ({ ...prev, fullName: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Registered Email (Verified / Read-Only)
              </label>
              <input
                type="email"
                disabled
                value={account.email}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Email changes require verification and cannot be edited directly.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Account Created
              </label>
              <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                {account.createdAt
                  ? new Date(account.createdAt).toLocaleDateString()
                  : '—'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Account Status
              </label>
              <span className="mt-1.5 inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                {account.status}
              </span>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingAccount}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingAccount ? 'Saving...' : 'Save Account'}
            </button>
          </div>
        </form>
      </SettingsSectionCard>

      {/* 2. Profile Settings */}
      <SettingsSectionCard
        id="profile"
        title="Profile Settings"
        description="Synchronized with your candidate profile, resume analysis, and interview setup"
        icon={Briefcase}
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                required
                value={profile.fullName}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, fullName: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Phone Number
              </label>
              <input
                type="text"
                value={profile.phone}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="+1 555 123 4567"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Current Education
              </label>
              <input
                type="text"
                value={profile.education}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, education: e.target.value }))
                }
                placeholder="e.g., Bachelor's Degree"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                College / University
              </label>
              <input
                type="text"
                value={profile.college}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, college: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Graduation Year
              </label>
              <input
                type="number"
                min="1950"
                max="2040"
                value={profile.graduationYear}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, graduationYear: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Experience Level
              </label>
              <select
                value={profile.experienceLevel}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, experienceLevel: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              >
                <option value="">Select experience level</option>
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Technical Skills
            </label>
            <input
              type="text"
              value={profile.technicalSkills}
              onChange={(e) =>
                setProfile((prev) => ({ ...prev, technicalSkills: e.target.value }))
              }
              placeholder="e.g., React, Node.js, MySQL, Python"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Career Interests / Target Focus
            </label>
            <input
              type="text"
              value={profile.careerInterests}
              onChange={(e) =>
                setProfile((prev) => ({ ...prev, careerInterests: e.target.value }))
              }
              placeholder="e.g., Full-Stack Engineering, AI Applications"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </SettingsSectionCard>

      {/* 3. Interview Preferences */}
      <SettingsSectionCard
        id="interview-preferences"
        title="Interview Preferences"
        description="Default values automatically populate the Configure Mock Interview page"
        icon={Sliders}
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Job Role
              </label>
              <select
                value={
                  JOB_ROLES.includes(settings.preferredJobRole)
                    ? settings.preferredJobRole
                    : 'Full Stack Developer'
                }
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    preferredJobRole: e.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              >
                {JOB_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Difficulty
              </label>
              <select
                value={settings.preferredDifficulty}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    preferredDifficulty: e.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              >
                {['Easy', 'Medium', 'Hard'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Interview Type
              </label>
              <select
                value={settings.preferredInterviewType}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    preferredInterviewType: e.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              >
                {INTERVIEW_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Number of Questions
              </label>
              <select
                value={settings.preferredQuestionCount}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    preferredQuestionCount: Number(e.target.value),
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              >
                {[5, 10, 15, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} questions
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Default Interview Duration (minutes)
              </label>
              <input
                type="number"
                min="5"
                max="180"
                value={settings.preferredDuration}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    preferredDuration: Number(e.target.value),
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4 py-2 dark:divide-slate-800 dark:border-slate-800">
            <ToggleSwitch
              id="pref-resume-q"
              label="Enable Resume-Based Questions"
              description="Tailor interview questions using your uploaded PDF resume"
              checked={settings.enableResumeQuestions}
              onChange={(val) =>
                setSettings((prev) => ({ ...prev, enableResumeQuestions: val }))
              }
            />
            <ToggleSwitch
              id="pref-jd-q"
              label="Enable Job-Description-Based Questions"
              description="Align interview questions with your target job description"
              checked={settings.enableJdQuestions}
              onChange={(val) =>
                setSettings((prev) => ({ ...prev, enableJdQuestions: val }))
              }
            />
            <ToggleSwitch
              id="pref-followup-q"
              label="Enable Adaptive Follow-Up Questions"
              description="Allow Gemini AI to ask up to 2 adaptive follow-ups per main question"
              checked={settings.enableFollowUpQuestions}
              onChange={(val) =>
                setSettings((prev) => ({ ...prev, enableFollowUpQuestions: val }))
              }
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingPrefs}
              onClick={() => handleSaveSettings()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingPrefs ? 'Saving...' : 'Save Interview Preferences'}
            </button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* 4. Voice & Audio Settings */}
      <SettingsSectionCard
        id="voice-audio"
        title="Voice & Audio Settings"
        description="Configure speech recognition and question narration for the Interview Room"
        icon={Volume2}
      >
        <div className="space-y-4">
          {(!hasSpeechRecognition || !hasSpeechSynthesis) && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Browser Compatibility:{' '}
                {!hasSpeechRecognition
                  ? 'Live Web SpeechRecognition is not supported in this browser (MediaRecorder fallback or manual typing will be used). '
                  : ''}
                {!hasSpeechSynthesis
                  ? 'SpeechSynthesis question narration is not supported in this browser.'
                  : ''}
              </span>
            </div>
          )}

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4 py-2 dark:divide-slate-800 dark:border-slate-800">
            <ToggleSwitch
              id="voice-mode"
              label="Enable Voice Interview Mode by Default"
              description="Default to microphone answering in the Interview Room"
              checked={settings.voiceEnabled}
              onChange={(val) =>
                setSettings((prev) => ({ ...prev, voiceEnabled: val }))
              }
            />
            <ToggleSwitch
              id="voice-read-aloud"
              label="Enable Question Read-Aloud Controls"
              description={
                hasSpeechSynthesis
                  ? 'Show Read Question Aloud controls in the Interview Room'
                  : 'Unavailable: browser does not support SpeechSynthesis'
              }
              disabled={!hasSpeechSynthesis}
              checked={hasSpeechSynthesis && settings.enableQuestionReadAloud}
              onChange={(val) =>
                setSettings((prev) => ({ ...prev, enableQuestionReadAloud: val }))
              }
            />
            <ToggleSwitch
              id="voice-auto-read"
              label="Automatically Narrate New Questions"
              description="Read each interview question aloud automatically when it appears"
              disabled={!hasSpeechSynthesis || !settings.enableQuestionReadAloud}
              checked={
                hasSpeechSynthesis &&
                settings.enableQuestionReadAloud &&
                settings.autoReadQuestions
              }
              onChange={(val) =>
                setSettings((prev) => ({ ...prev, autoReadQuestions: val }))
              }
            />
            <ToggleSwitch
              id="voice-manual-fallback"
              label="Allow Manual Text-Answer Fallback"
              description="Allow switching between voice and typed answers inside the Interview Room"
              checked={settings.manualTypingFallback}
              onChange={(val) =>
                setSettings((prev) => ({ ...prev, manualTypingFallback: val }))
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Speech Recognition Language
              </label>
              <select
                value={settings.speechLanguage}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    speechLanguage: e.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
              >
                {SPEECH_LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Narration Voice
              </label>
              <select
                disabled={!hasSpeechSynthesis || availableVoices.length === 0}
                value={settings.preferredVoice}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    preferredVoice: e.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 disabled:opacity-50"
              >
                <option value="">Browser Default Voice</option>
                {availableVoices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Speech Playback Speed ({settings.speechRate}x)
              </label>
              <input
                type="range"
                min="0.75"
                max="1.5"
                step="0.05"
                disabled={!hasSpeechSynthesis}
                value={settings.speechRate}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    speechRate: Number(e.target.value),
                  }))
                }
                className="mt-3 w-full accent-blue-600"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingPrefs}
              onClick={() => handleSaveSettings()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingPrefs ? 'Saving...' : 'Save Voice Settings'}
            </button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* 5. Notification Preferences */}
      <SettingsSectionCard
        id="notifications"
        title="Notification Preferences"
        description="Save your in-app alert preferences (email delivery is not enabled in this environment)"
        icon={Bell}
      >
        <div className="space-y-4">
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4 py-2 dark:divide-slate-800 dark:border-slate-800">
            <ToggleSwitch
              id="notif-completion"
              label="Interview Completion Notifications"
              description="Show completion alerts when an interview session finishes"
              checked={settings.notificationPreferences.interviewCompletion}
              onChange={(val) =>
                setSettings((prev) => ({
                  ...prev,
                  notificationPreferences: {
                    ...prev.notificationPreferences,
                    interviewCompletion: val,
                  },
                }))
              }
            />
            <ToggleSwitch
              id="notif-reports"
              label="Performance Report Notifications"
              description="Notify when new evaluation reports are ready to review"
              checked={settings.notificationPreferences.performanceReports}
              onChange={(val) =>
                setSettings((prev) => ({
                  ...prev,
                  notificationPreferences: {
                    ...prev.notificationPreferences,
                    performanceReports: val,
                  },
                }))
              }
            />
            <ToggleSwitch
              id="notif-roadmap"
              label="Learning Roadmap Reminders"
              description="Remind you about pending High-priority study topics"
              checked={settings.notificationPreferences.roadmapReminders}
              onChange={(val) =>
                setSettings((prev) => ({
                  ...prev,
                  notificationPreferences: {
                    ...prev.notificationPreferences,
                    roadmapReminders: val,
                  },
                }))
              }
            />
            <ToggleSwitch
              id="notif-updates"
              label="Product Updates"
              description="Receive announcements about new InterviewIQ features"
              checked={settings.notificationPreferences.productUpdates}
              onChange={(val) =>
                setSettings((prev) => ({
                  ...prev,
                  notificationPreferences: {
                    ...prev.notificationPreferences,
                    productUpdates: val,
                  },
                }))
              }
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingPrefs}
              onClick={() => handleSaveSettings()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingPrefs ? 'Saving...' : 'Save Notifications'}
            </button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* 6. Appearance Settings */}
      <SettingsSectionCard
        id="appearance"
        title="Appearance Settings"
        description="Choose how InterviewIQ looks across all pages and components"
        icon={Palette}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { value: 'light', label: 'Light Mode', icon: Sun },
            { value: 'dark', label: 'Dark Mode', icon: Moon },
            { value: 'system', label: 'System Default', icon: Monitor },
          ].map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => handleThemeSelect(value)}
              className={`flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                settings.theme === value
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </SettingsSectionCard>

      {/* 7. Privacy & Data */}
      <SettingsSectionCard
        id="privacy"
        title="Privacy & Data"
        description="Review stored candidate data, export your records, or delete your account"
        icon={Shield}
      >
        <div className="space-y-4">
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div>
              <span className="text-slate-500">Uploaded Resumes</span>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {dataOverview.resumesCount}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Mock Interviews</span>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {dataOverview.interviewsCount}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Saved Reports</span>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {dataOverview.reportsCount}
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            InterviewIQ stores your account profile, uploaded PDF resume text, interview
            questions, written/transcribed answers, AI evaluations, and learning roadmap
            strictly for your private workspace. Raw microphone audio is not stored
            permanently.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleExportData}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Preparing Export...' : 'Download Personal Data (JSON)'}
            </button>

            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Account
            </button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* 8. Security Settings */}
      <SettingsSectionCard
        id="security"
        title="Security Settings"
        description="Update your password and manage your active session"
        icon={Lock}
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Current Password
              </label>
              <input
                type={showPw ? 'text' : 'password'}
                required
                value={pwForm.currentPassword}
                onChange={(e) =>
                  setPwForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                New Password
              </label>
              <input
                type={showPw ? 'text' : 'password'}
                required
                value={pwForm.newPassword}
                onChange={(e) =>
                  setPwForm((prev) => ({ ...prev, newPassword: e.target.value }))
                }
                placeholder="Min 8 chars, upper, lower & number"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Confirm New Password
              </label>
              <input
                type={showPw ? 'text' : 'password'}
                required
                value={pwForm.confirmNewPassword}
                onChange={(e) =>
                  setPwForm((prev) => ({
                    ...prev,
                    confirmNewPassword: e.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowPw((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400"
            >
              {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPw ? 'Hide passwords' : 'Show passwords'}
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout Current Session
              </button>

              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                {savingPassword ? 'Updating...' : 'Change Password'}
              </button>
            </div>
          </div>
        </form>
      </SettingsSectionCard>

      {/* Delete Account Confirmation Modal */}
      <ConfirmModal
        open={deleteModalOpen}
        title="Delete InterviewIQ Account"
        description="This action is permanent and will delete your profile, uploaded resumes, mock interviews, evaluations, reports, and learning roadmap."
        confirmLabel="Permanently Delete Account"
        loading={deletingAccount}
        confirmDisabled={deleteConfirmText !== 'DELETE' || !deletePassword}
        onCancel={() => {
          setDeleteModalOpen(false);
          setDeleteConfirmText('');
          setDeletePassword('');
        }}
        onConfirm={handleDeleteAccount}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Type <span className="font-mono text-red-600">DELETE</span> to confirm
            </label>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-red-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Enter your password
            </label>
            <input
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Current password"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-red-500"
            />
          </div>
        </div>
      </ConfirmModal>
    </div>
  );
}
