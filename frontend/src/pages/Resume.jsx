import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import {
  getResumeData,
  uploadResume,
  deleteResume,
  analyzeResume,
} from '../services/api.js';
import ResumeUploader from '../components/ResumeUploader.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function Resume() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [resume, setResume] = useState(null);
  const [hasAnalysis, setHasAnalysis] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadResume = async () => {
    try {
      const data = await getResumeData();
      setResume(data.resume || null);
      setHasAnalysis(Boolean(data.latestAnalysis));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load resume data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResume();
  }, []);

  const handleUpload = async (file) => {
    setError('');
    setSuccessMsg('');
    setUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('resume', file);

    try {
      const data = await uploadResume(formData, (progressEvent) => {
        if (progressEvent.total) {
          const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(pct);
        }
      });
      setResume(data.resume);
      setHasAnalysis(false);
      setSuccessMsg('Resume uploaded and text extracted successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload resume.');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async (resumeId) => {
    setError('');
    setSuccessMsg('');
    try {
      await deleteResume(resumeId);
      setResume(null);
      setHasAnalysis(false);
      setSuccessMsg('Resume deleted successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete resume.');
    }
  };

  const handleRunAnalysis = async () => {
    setError('');
    setAnalyzing(true);
    try {
      await analyzeResume();
      navigate('/resume-analysis');
    } catch (err) {
      setError(err.response?.data?.message || 'AI resume analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading resume workspace..." />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Resume Upload & Extraction</h1>
            <p className="mt-1 text-sm text-slate-500">
              Upload your PDF resume to extract text securely and unlock Gemini AI resume
              analysis and job description matching.
            </p>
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

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <ResumeUploader
          existingResume={resume}
          onUpload={handleUpload}
          onDelete={handleDelete}
          uploading={uploading}
          uploadProgress={uploadProgress}
        />

        <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-blue-600" />
          <span>
            Your resume is stored privately for your account only. Scanned image-only PDFs
            are not supported yet (OCR is not enabled).
          </span>
        </div>
      </div>

      {resume && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Ready for AI Resume Intelligence
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Analyze extracted skills, strengths, gaps, and recommended roles using Gemini AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {hasAnalysis && (
              <Link
                to="/resume-analysis"
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
              >
                View Last Analysis <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={analyzing}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {analyzing ? 'Analyzing with Gemini...' : 'Analyze Resume with AI'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
