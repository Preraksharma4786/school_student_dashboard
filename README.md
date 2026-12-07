# BoardTrack 10 — Class 10 Hostel Test & AI Academic Desk

A private, full-stack web application built for a Class 10 Board hostel tuition teacher to log daily tests, attach test papers (PDF, images, or pasted question text), generate on-demand Class 10 Board diagnostic AI feedback, and export structured reports for the HOD and Director.

## Key Features

1. **Private Single-Teacher Access**
   - All student, test, paper, AI, and report API routes are protected by signed HTTP-only session cookies and scrypt-hashed PIN/passkey verification.
   - Instant **Lock Private Desk** button in the sidebar and configurable inactivity session timeout.
   - Default first-run PIN: `202610` (change anytime in **Privacy & Settings** or via `.env`).

2. **Student & Subject Management**
   - Add, edit, archive, restore, and inspect Class 10 hostel students (Name, Roll/ID, Board Target %, Notes).
   - Manage Class 10 subjects (Mathematics, Science, Social Science, English, Hindi/Second Language — plus ability to add/edit/disable subjects).
   - Overall and subject-wise performance summary per student (latest score, average, highest, lowest, test count).

3. **Rapid Daily Test Logging & Test Paper Attachment**
   - Log a test for **one student** or a **whole hostel batch** at once.
   - Auto-calculates percentage and CBSE Class 10 positional grade (`A1`–`E`).
   - Upload PDFs (with automatic text extraction), question-paper images, or pasted question text, and reuse papers across students in a batch.
   - Filter test history by student, subject, date range, or topic/remarks search.

4. **On-Demand AI Academic Coach (Modular)**
   - Trigger AI feedback whenever needed for a **single test**, **single student**, **subject/topic**, or **overall batch**.
   - Works immediately out of the box with the **Built-in Class 10 Diagnostic Engine**, or connect your own **Google Gemini API** (`gemini-3.8-flash` / `gemini-4-argon` with multimodal PDF & image reading) or **OpenAI-compatible / Local LLM** (OpenAI, Groq, OpenRouter, Ollama) inside **Privacy & Settings** or `.env`.

5. **HOD & Director Reporting Module**
   - Generate batch-wide or student-specific reports filtered by date range.
   - Includes KPIs, score trend chart, subject-wise standing, student risk classification (`On Track`, `Watch`, `Needs Intervention`), low-score alerts, and AI remediation plans.
   - One-click **Copy Summary**, **Export CSV**, and **Print / Save PDF**.

---

## Setup & Running Locally

### Prerequisites
- Node.js 22+ and npm

### 1. Install dependencies
```bash
npm install
```

### 2. Optional environment configuration
Copy `.env.example` to `.env` if you want to customize the port, initial teacher PIN, or pre-configure an AI provider key:
```bash
cp .env.example .env
```
*(You can also configure your AI provider and PIN directly inside the web UI under **Privacy & Settings**.)*

### 3. Start in development mode
```bash
npm run dev
```
- UI runs on `http://localhost:5173` (proxying `/api` to `http://localhost:3001`).
- Unlock with initial default PIN: `202610`.
- Sample Class 10 hostel students, subjects, papers, and tests are pre-loaded so you can test every feature immediately. Click **Clear Sample Data for Real Students** on the Dashboard or in Settings when ready for live hostel data.

### 4. Production build & run
```bash
npm run build
npm start
```
The compiled single-server app runs on `http://localhost:3001`.

### 5. Run automated tests
```bash
npm test
```

## Storage & Architecture
- **Backend**: Node.js + Express + TypeScript (`server/`)
- **Database**: Persistent SQLite via `sql.js` saved to `server/data/boardtrack.sqlite`
- **File Uploads**: Stored privately in `server/uploads/` and served only behind authenticated routes
- **Frontend**: React + TypeScript + Vite + Tailwind CSS (`src/`)

### Deploying to Vercel with Supabase
- Vercel serves the built Vite app and the Express API; PostgreSQL and private paper-file storage are provided by Supabase.
- Configure `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_AUTHORIZATION_JWT`, `VITE_SUPABASE_URL`, and a strong `TEACHER_DEFAULT_PIN` in Vercel. Keep both Supabase credentials and the database URL server-only. Storage sends the secret key in `apikey` and a service-role JWT in `Authorization`.
- The PostgreSQL schema is initialized on the first API request. The private `boardtrack-papers` Storage bucket is checked and initialized when a paper file is uploaded; paper-file operations require both the Supabase secret API key and a valid service-role JWT.
- Vercel starts with an empty student/test dataset rather than demo records; the local SQLite database currently has no student, test, paper, or feedback records to transfer.
- Import the repository in Vercel with the root directory set to the repository root. The included `vercel.json` configures the Vite output and API function.
- To copy the current local SQLite records and paper files, set `SOURCE_SQLITE_PATH` (optional), `SOURCE_UPLOADS_DIR` (optional), `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `SUPABASE_AUTHORIZATION_JWT` in your local shell, then run `npm run migrate:supabase`. PIN/session secrets and saved AI API keys are intentionally excluded.
