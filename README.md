# TalentLens — Resume Evaluator Prototype

An evidence-led resume evaluation workspace built with Node.js, Express, and a dark-mode UI.

## Features
- **Job Description & Role Snapshot**: Automatically extracts the target role title, seniority, years of experience, required/nice-to-have skills, and key responsibilities.
- **Multi-Resume Upload**: Drag-and-drop or browse up to 50 PDF, DOCX, or TXT resumes (up to 10 MB each).
- **Evidence-Led Scoring**: Ranks candidates with overall match %, sub-scores (Skills, Experience, Role Relevance), matched vs. missing skills, and extracted evidence quotes from each resume.
- **Needs Review Tracking**: Flags unreadable or scanned/empty files separately.
- **1-Click Sample Data**: Click **Try sample data** in the `01 / INPUT` card to test the full workflow immediately.
- **Optional LLM Mode**: Works out of the box using the built-in local evaluation engine, or click **Private session** in the header to supply an OpenAI API key for `gpt-4o-mini` scoring.

## Run Locally
```bash
npm install
npm start
```
Then open `http://localhost:3000`.
