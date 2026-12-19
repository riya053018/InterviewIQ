import { useEffect, useState } from 'react';
import { Save, CheckCircle2, User } from 'lucide-react';
import { getProfile, updateProfile } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const EXPERIENCE_LEVELS = [
  'Student / Fresher',
  '0-1 Years',
  '1-3 Years',
  '3-5 Years',
  '5+ Years',
];

export default function Profile() {
  const { refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [completion, setCompletion] = useState(0);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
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

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getProfile();
        if (!active) return;
        setForm({
          fullName: data.profile.fullName || '',
          email: data.profile.email || '',
          phone: data.profile.phone || '',
          education: data.profile.education || '',
          college: data.profile.college || '',
          degree: data.profile.degree || '',
          specialization: data.profile.specialization || '',
          graduationYear: data.profile.graduationYear || '',
          experienceLevel: data.profile.experienceLevel || '',
          technicalSkills: data.profile.technicalSkills || '',
          careerInterests: data.profile.careerInterests || '',
        });
        setCompletion(data.completionPercentage ?? 0);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load candidate profile.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSaving(true);

    try {
      const data = await updateProfile({
        fullName: form.fullName,
        phone: form.phone,
        education: form.education,
        college: form.college,
        degree: form.degree,
        specialization: form.specialization,
        graduationYear: form.graduationYear,
        experienceLevel: form.experienceLevel,
        technicalSkills: form.technicalSkills,
        careerInterests: form.careerInterests,
      });
      setCompletion(data.completionPercentage ?? completion);
      setSuccessMsg('Candidate profile updated successfully.');
      await refreshUser();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading candidate profile..." />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Candidate Profile</h1>
            <p className="text-sm text-slate-500">
              Keep your academic and technical background up to date
            </p>
          </div>
        </div>

        <div className="w-full sm:w-56">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Profile Completion</span>
            <span className="text-blue-600">{completion}%</span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>
      </div>

      <ErrorMessage message={error} />

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Full Name *</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={handleChange('fullName')}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Email Address</label>
            <input
              type="email"
              disabled
              value={form.email}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Phone Number</label>
            <input
              type="text"
              value={form.phone}
              onChange={handleChange('phone')}
              placeholder="+1 555 123 4567"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Experience Level
            </label>
            <select
              value={form.experienceLevel}
              onChange={handleChange('experienceLevel')}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="">Select experience level</option>
              {EXPERIENCE_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Highest Education
            </label>
            <input
              type="text"
              value={form.education}
              onChange={handleChange('education')}
              placeholder="e.g., Bachelor's Degree"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              College / University
            </label>
            <input
              type="text"
              value={form.college}
              onChange={handleChange('college')}
              placeholder="e.g., State University"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Degree</label>
            <input
              type="text"
              value={form.degree}
              onChange={handleChange('degree')}
              placeholder="e.g., B.Tech / B.S."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Branch / Specialization
            </label>
            <input
              type="text"
              value={form.specialization}
              onChange={handleChange('specialization')}
              placeholder="e.g., Computer Science"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Graduation Year
            </label>
            <input
              type="number"
              min="1950"
              max="2040"
              value={form.graduationYear}
              onChange={handleChange('graduationYear')}
              placeholder="e.g., 2026"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Technical Skills
          </label>
          <textarea
            rows={3}
            value={form.technicalSkills}
            onChange={handleChange('technicalSkills')}
            placeholder="e.g., JavaScript, React, Node.js, MySQL, Python, Docker"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Career Interests
          </label>
          <textarea
            rows={2}
            value={form.careerInterests}
            onChange={handleChange('careerInterests')}
            placeholder="e.g., Full-Stack Engineering, Backend Systems, Applied AI"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
