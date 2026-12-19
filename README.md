# InterviewIQ – AI-Powered Mock Interview and Candidate Performance Evaluation Platform

## Project Overview

**InterviewIQ** is a full-stack AI-powered mock interview and candidate performance evaluation platform. It helps job seekers and students prepare for technical and behavioral interviews by analyzing their resumes, matching them against target job descriptions, generating role- and resume-aware interview questions, supporting both voice and text answers, evaluating responses using a weighted scoring rubric, and generating detailed performance reports, analytics trends, downloadable PDFs, and personalized learning roadmaps.

---

## Key Features

1. **User Registration & Authentication** — Secure candidate registration and login with `bcrypt` password hashing and HTTP-only JWT cookie sessions.
2. **Candidate Profile Management** — Complete academic, skill, and career interest tracking with live profile completion percentage.
3. **Resume Upload & AI Resume Analysis** — Drag-and-drop PDF upload (5 MB limit), server-side text extraction (`pdf-parse`), and structured Gemini AI analysis of skills, education, projects, strengths, and gaps.
4. **Job Description Matching** — Compares the candidate's uploaded resume against a pasted job description to estimate alignment score, matching skills, missing skills, and study topics.
5. **AI-Generated Interview Questions** — Configurable mock interviews by job role, experience level, difficulty, interview type, question count, duration, and optional resume/JD context, backed by a local fallback question bank.
6. **Interactive Mock Interview Room** — Live countdown timer, progress bar, question cards, and session resume support.
7. **Voice-Based Answer Submission** — Integrated microphone answering inside the Interview Room with live audio-level waveform, recording timer, and editable transcription.
8. **Speech-to-Text Transcription** — Browser Web Speech API (`SpeechRecognition`) live transcription with automatic `MediaRecorder` + Gemini audio transcription fallback for unsupported browsers.
9. **Text-to-Speech Question Narration** — Browser `SpeechSynthesis` question read-aloud with Play/Stop/Repeat controls and configurable voice/speed.
10. **Gemini-Powered Answer Evaluation** — Evaluates answers against a deterministic weighted rubric (35% Technical Accuracy, 25% Conceptual Understanding, 15% Relevance, 15% Communication & Clarity, 10% Completeness) with model sample answers.
11. **Adaptive Follow-Up Questions** — AI engine decides whether to ask a deeper follow-up, clarification, or scenario question (up to 2 per main question) or advance.
12. **Performance Reports** — Executive AI summary, Recharts rubric/category/question charts, and question-wise feedback.
13. **Interview History** — Search by role, filter by difficulty/type, sort by date/score, and resume or review past sessions.
14. **Performance Analytics** — Historical score trends (overall, technical accuracy, communication clarity), highest/lowest/average scores, and improvement tracking.
15. **Personalized Learning Roadmap** — High/Medium/Low priority study topics generated from evaluation gaps with exercises, project ideas, and persistent progress tracking.
16. **PDF Report Downloads** — Multi-page PDF performance reports generated server-side with `pdfkit`.
17. **User Settings & Preferences** — Persistent account, profile, interview defaults, voice/audio preferences, notification preferences, Light/Dark/System theme, personal data JSON export, password change, and verified account deletion.

---

## Technology Stack

### Frontend
- **React.js** (v19) & **Vite** (v6)
- **JavaScript** (ES Modules)
- **Tailwind CSS** (v4)
- **React Router DOM** (v7)
- **Axios**
- **Recharts**
- **Lucide React**
- **Browser Web Speech API** (`SpeechRecognition` & `SpeechSynthesis`) & `MediaRecorder`

### Backend
- **Node.js** & **Express.js**
- **MySQL** (`mysql2/promise`)
- **JWT** (`jsonwebtoken`) & **cookie-parser**
- **bcrypt**
- **Multer**
- **pdf-parse** & **pdfkit**
- **Helmet**, **CORS**, **express-rate-limit**, **dotenv**

### AI
- **Google Gemini API** (`@google/genai` SDK)

### Database
- **MySQL 8**

---

## System Architecture

InterviewIQ follows a three-tier client–server architecture where the React frontend communicates over Axios (with HTTP-only cookies) to the Express REST API, which persists relational data in MySQL and invokes Google Gemini exclusively from the backend.

```mermaid
flowchart LR
  User["Candidate Browser (React + Vite + Web Speech API)"] -->|Axios + HTTP-Only JWT Cookie| API["Express.js REST API (Auth, Rate Limit, Multer)"]
  API -->|mysql2/promise Parameterized SQL| DB[("MySQL Database (interviewiq)")]
  API -->|@google/genai SDK + Server API Key| Gemini["Google Gemini API"]
  API -->|pdfkit Stream| PDF["PDF Report Download"]
```

---

## Project Folder Structure

```text
InterviewIQ/
├── backend/
│   ├── config/
│   │   ├── db.js
│   │   └── initDb.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── healthController.js
│   │   ├── interviewController.js
│   │   ├── profileController.js
│   │   ├── reportController.js
│   │   ├── resumeController.js
│   │   └── settingsController.js
│   ├── middleware/
│   │   ├── audioUploadMiddleware.js
│   │   ├── authMiddleware.js
│   │   ├── errorMiddleware.js
│   │   ├── rateLimitMiddleware.js
│   │   └── uploadMiddleware.js
│   ├── models/
│   │   ├── evaluationModel.js
│   │   ├── interviewModel.js
│   │   ├── reportModel.js
│   │   ├── roadmapModel.js
│   │   └── settingsModel.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── healthRoutes.js
│   │   ├── interviewRoutes.js
│   │   ├── profileRoutes.js
│   │   ├── reportRoutes.js
│   │   ├── resumeRoutes.js
│   │   └── settingsRoutes.js
│   ├── services/
│   │   ├── audioTranscriptionService.js
│   │   ├── evaluationService.js
│   │   ├── fallbackQuestionBank.js
│   │   ├── geminiService.js
│   │   ├── interviewService.js
│   │   ├── pdfReportService.js
│   │   ├── pdfService.js
│   │   ├── questionGenerationService.js
│   │   ├── reportService.js
│   │   └── roadmapService.js
│   ├── uploads/
│   │   └── .gitkeep
│   ├── utils/
│   │   └── validation.js
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   └── server.js
├── database/
│   └── schema.sql
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── settings/
│   │   │   │   ├── ConfirmModal.jsx
│   │   │   │   ├── SettingsSectionCard.jsx
│   │   │   │   └── ToggleSwitch.jsx
│   │   │   ├── AnalysisCard.jsx
│   │   │   ├── ErrorMessage.jsx
│   │   │   ├── EvaluationCard.jsx
│   │   │   ├── FollowUpQuestion.jsx
│   │   │   ├── InterviewConfigurationForm.jsx
│   │   │   ├── InterviewProgress.jsx
│   │   │   ├── InterviewTimer.jsx
│   │   │   ├── LoadingSpinner.jsx
│   │   │   ├── MatchScore.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── QuestionCard.jsx
│   │   │   ├── ResumeUploader.jsx
│   │   │   ├── ScoreBreakdown.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── SkillBadge.jsx
│   │   │   └── VoiceAnswerInput.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── ThemeContext.jsx
│   │   ├── hooks/
│   │   │   ├── useSpeechRecognition.js
│   │   │   └── useSpeechSynthesis.js
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── InterviewFeedback.jsx
│   │   │   ├── InterviewHistory.jsx
│   │   │   ├── InterviewReport.jsx
│   │   │   ├── InterviewRoom.jsx
│   │   │   ├── InterviewSetup.jsx
│   │   │   ├── JobMatcher.jsx
│   │   │   ├── LearningRoadmap.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── PerformanceAnalytics.jsx
│   │   │   ├── Profile.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── Resume.jsx
│   │   │   ├── ResumeAnalysis.jsx
│   │   │   ├── Settings.jsx
│   │   │   └── VoiceInterviewRoom.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

---

## Installation and Setup (Windows PowerShell)

1. **Clone the repository**
   ```powershell
   git clone <your-repository-url>
   cd <repository-folder>
   ```

2. **Install backend dependencies**
   ```powershell
   cd backend
   npm install
   ```

3. **Install frontend dependencies**
   ```powershell
   cd ..\frontend
   npm install
   ```

4. **Create the MySQL database and import the schema**
   Start your local MySQL 8 server and run:
   ```powershell
   cd ..
   mysql -u root -p < database\schema.sql
   ```
   *(The backend also runs `ensureDatabaseTables()` on startup via `CREATE TABLE IF NOT EXISTS`.)*

5. **Configure backend environment variables**
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
   Edit `backend\.env` with your local `DB_PASSWORD`, `JWT_SECRET`, `GEMINI_API_KEY`, and `GEMINI_MODEL` (for example `gemini-3.5-flash-lite`).

6. **Configure frontend environment variables (optional)**
   ```powershell
   Copy-Item frontend\.env.example frontend\.env
   ```

7. **Start the backend server (Terminal 1)**
   ```powershell
   cd backend
   npm run dev
   ```
   Backend runs at `http://localhost:5000`.

8. **Start the frontend development server (Terminal 2)**
   ```powershell
   cd frontend
   npm run dev
   ```
   Frontend runs at `http://localhost:5173`.

9. **Open in browser**
   Visit `http://localhost:5173` (Chrome or Edge recommended for Web Speech API support).

---

## Environment Variables

### `backend/.env` (from `backend/.env.example`)

| Variable | Description |
|---|---|
| `PORT` | Backend Express port (default `5000`) |
| `NODE_ENV` | `development` or `production` |
| `CLIENT_URL` | Allowed CORS origin (`http://localhost:5173`) |
| `DB_HOST` | MySQL host (`localhost`) |
| `DB_PORT` | MySQL port (`3306`) |
| `DB_USER` | MySQL username (`root`) |
| `DB_PASSWORD` | Your local MySQL password |
| `DB_NAME` | Database name (`interviewiq`) |
| `JWT_SECRET` | Long random secret string for signing JWTs |
| `JWT_EXPIRES_IN` | Token expiration duration (`7d`) |
| `GEMINI_API_KEY` | Google Gemini API key (backend only) |
| `GEMINI_MODEL` | Supported Gemini model ID |

### `frontend/.env` (from `frontend/.env.example`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend API base URL (`http://localhost:5000`) |

---

## Application Screenshots

> Add screenshots of your running application to a `docs/screenshots/` folder and embed them below:
> - Dashboard Overview *(placeholder)*
> - Resume Analysis & Job Matcher *(placeholder)*
> - Interactive Voice & Text Interview Room *(placeholder)*
> - Performance Report & Learning Roadmap *(placeholder)*
> - Settings & Dark Mode *(placeholder)*

---

## Future Enhancements

- Email verification and email-based password reset workflow.
- Multi-session token revocation list for "Logout from all devices".
- OCR support for scanned image-only PDF resumes.
- Code editor / syntax-highlighted sandbox for coding interview rounds.

---

## Author

- **GitHub:** [@riya053018](https://github.com/riya053018)
