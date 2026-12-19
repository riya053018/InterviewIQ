import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Send HTTP-only auth cookies on every request
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Phase 1: Health check
export async function checkBackendHealth() {
  const response = await api.get('/api/health');
  return response.data;
}

// Phase 2: Authentication
export async function registerUser(payload) {
  const response = await api.post('/api/auth/register', payload);
  return response.data;
}

export async function loginUser(payload) {
  const response = await api.post('/api/auth/login', payload);
  return response.data;
}

export async function logoutUser() {
  const response = await api.post('/api/auth/logout');
  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get('/api/auth/me');
  return response.data;
}

// Phase 2: Candidate Profile
export async function getProfile() {
  const response = await api.get('/api/profile');
  return response.data;
}

export async function updateProfile(payload) {
  const response = await api.put('/api/profile', payload);
  return response.data;
}

// Phase 3: Resume Upload & AI Analysis
export async function uploadResume(formData, onUploadProgress) {
  const response = await api.post('/api/resume/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
    onUploadProgress,
  });
  return response.data;
}

export async function getResumeData() {
  const response = await api.get('/api/resume');
  return response.data;
}

export async function deleteResume(resumeId) {
  const response = await api.delete(`/api/resume/${resumeId}`);
  return response.data;
}

export async function analyzeResume() {
  const response = await api.post('/api/resume/analyze', {}, { timeout: 60000 });
  return response.data;
}

export async function matchJobDescription(payload) {
  const response = await api.post('/api/resume/match', payload, { timeout: 60000 });
  return response.data;
}

// Phase 4 & 5: Mock Interview & Evaluation
export async function getInterviewsSummary() {
  const response = await api.get('/api/interview');
  return response.data;
}

export async function createInterview(payload) {
  const response = await api.post('/api/interview/create', payload, { timeout: 45000 });
  return response.data;
}

export async function getInterviewDetails(interviewId) {
  const response = await api.get(`/api/interview/${interviewId}`);
  return response.data;
}

export async function getInterviewQuestions(interviewId) {
  const response = await api.get(`/api/interview/${interviewId}/questions`);
  return response.data;
}

export async function submitInterviewAnswer(interviewId, payload) {
  const response = await api.post(`/api/interview/${interviewId}/answer`, payload);
  return response.data;
}

export async function evaluateInterviewAnswer(interviewId, payload) {
  const response = await api.post(`/api/interview/${interviewId}/evaluate`, payload, {
    timeout: 60000,
  });
  return response.data;
}

export async function requestNextQuestion(interviewId, payload) {
  const response = await api.post(`/api/interview/${interviewId}/next-question`, payload, {
    timeout: 60000,
  });
  return response.data;
}

export async function completeInterview(interviewId) {
  const response = await api.post(`/api/interview/${interviewId}/complete`);
  return response.data;
}

export async function transcribeInterviewAudio(interviewId, formData) {
  const response = await api.post(`/api/interview/${interviewId}/transcribe`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 45000,
  });
  return response.data;
}

// Phase 7: Reports, History, Analytics, Roadmap & PDF
export async function getInterviewReport(interviewId) {
  const response = await api.get(`/api/reports/${interviewId}`, { timeout: 45000 });
  return response.data;
}

export async function regenerateInterviewReport(interviewId) {
  const response = await api.post(
    `/api/reports/${interviewId}/generate`,
    {},
    { timeout: 45000 }
  );
  return response.data;
}

export async function downloadInterviewReportPdf(interviewId) {
  const response = await api.get(`/api/reports/${interviewId}/pdf`, {
    responseType: 'blob',
    timeout: 30000,
  });
  return response.data;
}

export async function getInterviewHistory(params = {}) {
  const response = await api.get('/api/interviews/history', { params });
  return response.data;
}

export async function getPerformanceAnalytics() {
  const response = await api.get('/api/analytics/performance');
  return response.data;
}

export async function getLearningRoadmap() {
  const response = await api.get('/api/roadmap', { timeout: 45000 });
  return response.data;
}

export async function generateLearningRoadmap(payload = {}) {
  const response = await api.post('/api/roadmap/generate', payload, {
    timeout: 45000,
  });
  return response.data;
}

export async function updateRoadmapTopicProgress(topicId, status) {
  const response = await api.patch(`/api/roadmap/topics/${topicId}/progress`, {
    status,
  });
  return response.data;
}

// Settings Module
export async function getSettings() {
  const response = await api.get('/api/settings');
  return response.data;
}

export async function updateSettings(payload) {
  const response = await api.put('/api/settings', payload);
  return response.data;
}

export async function updateSettingsAccount(payload) {
  const response = await api.put('/api/settings/account', payload);
  return response.data;
}

export async function updateSettingsProfile(payload) {
  const response = await api.put('/api/settings/profile', payload);
  return response.data;
}

export async function getUserPreferences() {
  const response = await api.get('/api/settings/preferences');
  return response.data;
}

export async function updateUserPreferences(payload) {
  const response = await api.put('/api/settings/preferences', payload);
  return response.data;
}

export async function changeAccountPassword(payload) {
  const response = await api.put('/api/settings/password', payload);
  return response.data;
}

export async function exportPersonalData() {
  const response = await api.get('/api/settings/export', { responseType: 'blob' });
  return response.data;
}

export async function deleteUserAccount(payload) {
  const response = await api.delete('/api/settings/account', { data: payload });
  return response.data;
}

export default api;
