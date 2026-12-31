# Requirements for phases 3 to 7

Condensed from the owner's original specification. Phases 1 and 2 are built, so their
requirements are left out. "Section" numbers refer to the original.

## Constraints that always apply

1. No paid AI. Don't use the Anthropic or OpenAI APIs in the app.
2. Use open models through Ollama (local) or Hugging Face. Hugging Face hosted inference has limited
   free usage, so never depend on it being unlimited.
3. Everything that isn't AI must work with no AI provider. Use deterministic fallbacks.
4. It must deploy on Vercel: no long-running processes, no files kept on disk, no local Ollama.
   Offer a configurable hosted provider or a separately deployed model server.
5. Real features backed by the database. No mock responses, placeholders or dead buttons.
6. Built for one person now, with authorization ready for many users.
7. API keys never reach the browser.
8. If an integration needs credentials the owner lacks, build a documented configuration screen.
9. Loading, error and empty states everywhere. Test each phase before the next, and keep earlier
   features working.

## AI layer (section 2)

Business logic must not change when the provider does. Build: `AIProvider` interface,
`HuggingFaceProvider`, `OllamaProvider`, `EmbeddingService`, `JobMatchingService`,
`ResumeOptimizationService`, `CoverLetterService`, `InterviewPreparationService`, `SkillGapService`.

- Text: Qwen2.5-3B-Instruct, or a similar small instruct model with better availability or licence.
- Embeddings: `sentence-transformers/all-MiniLM-L6-v2`; alternative `BAAI/bge-small-en-v1.5`.
- Settings: `AI_PROVIDER`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `HF_TOKEN`, `HF_MODEL`.
- Needs timeouts, retries, response validation, rate limiting, caching and graceful fallback.

## Phase 3: job matching (section 6)

Compare the resume and preferences with each job, using embeddings and deterministic scoring.
Don't call a language model per job.

| Part | Default weight |
|---|---|
| Technical skills | 35% |
| Experience | 20% |
| Responsibility relevance | 20% |
| Project relevance | 15% |
| Location and work preference | 10% |

- Weights are configurable.
- Semantic similarity catches the same meaning in different words.
- Result: `matchScore`, `matchedSkills`, `missingSkills`, `experienceMatch`, `strengths`,
  `weaknesses`, `recommendation`, `improvementSuggestions`.
- Explain the score. Separate mandatory from preferred qualifications.
- No arbitrary scores, and no claim to predict hiring.
- Cache results; recalculate when the resume, preferences or job changes.
- UI: Recommended Jobs page; match percentage and Analyze button on job cards; sort by match score.

## Phase 4: resume intelligence (sections 7 and 8)

**Resume Studio**
- Upload PDF and DOCX. Keep the original as the master resume.
- Extract personal details, summary, education, experience, skills, projects, certifications and
  achievements into structured JSON. Every section is editable by hand.
- "Tailor My Resume" for a job: analyze the description, extract keywords, find relevant experience and
  projects, rewrite the summary, improve bullets, reorder skills, highlight projects, improve ATS
  readability.
- Accuracy is critical. Never invent experience, companies, skills, certifications, metrics or
  achievements. Ask the user when information is missing.
- Review and edit before download. Professional templates, preview, PDF and DOCX export, version
  history, and job-specific versions linked to their job.

**ATS Analyzer**
- Compare a resume with a job description: relevant keywords, missing skills, technical match,
  experience relevance, education requirements, section completeness, formatting problems, readability.
- Explainable score with actionable advice. Never present it as an employer's real ATS score.

## Phase 5: application management (sections 9 and 10)

**Tracker**
- Statuses: Interested, Saved, Resume Prepared, Applied, Assessment, Interview Scheduled, Interview
  Completed, Offer Received, Rejected, Withdrawn.
- Kanban board with drag and drop, plus manual status changes.
- Each application: company, position, job URL, application date, resume version, cover letter, status,
  recruiter details, notes, interview dates, follow-up date, offered salary.
- Opening an application link must never mark the job as applied.
- Add the Applied Jobs list. Follow-up reminders.

**Cover letters**
- Built from the master resume, job description, company and title.
- Types: full letter, short application message, recruiter outreach, LinkedIn connection message.
- Edit, copy, download, and save to the database. No invented qualifications.

## Phase 6: advanced AI (sections 11 to 14)

**Interview preparation**
- Per job: technical, HR, behavioral, project, missing-skill and role-specific questions, with
  suggested answers based on the real resume.
- Mock interview: one question at a time, take the answer, evaluate it, give strengths, missing points
  and improvements, and track performance. Sessions are saved.

**Skill gap analysis**
- Skills held, skills missing, most requested skills and frameworks, emerging technologies, learning
  resources, and a personal roadmap. Prioritise by real job requirements, not general popularity.

**Company watchlist**
- Follow companies. Company page: name, careers site, open jobs, recent jobs, relevant jobs and
  categories. Notify on new openings.

**Notifications**
- New match, high match, watched company, follow-up reminder, upcoming interview, job closing.
- Configurable score threshold. In-app, email (Resend) and a daily digest.

## Phase 7: analytics and deployment (sections 15, 19 and 21)

- Recharts dashboard: jobs discovered, jobs matching, saved, applications, interviews, offers, rejection
  rate, success rate, most requested skills, applications by company, by location and over time.
  Weekly and monthly filters.
- Security audit, performance work, production error logging, Vercel deployment and guide.
- Tests: unit, integration, API, authentication, database authorization, ingestion, duplicates, AI
  response validation, resume parsing and file export.

## After the core works (section 16)

- **Smart application preparation:** for one job, analyze, tailor the resume, write the cover letter,
  prepare common answers and open the application page. The user reviews and submits.
- **Application intelligence:** most successful resume versions, roles that get interviews, companies
  with repeat openings, and skills that would raise relevance.
- **Browser extension:** design so one could save jobs later. Not required now.

## Design (section 18)

Premium, clean productivity feel, inspired by Linear and Vercel. Light and dark mode, responsive,
collapsible sidebar, subtle animation, skeletons, toasts. Avoid heavy gradients and needless motion.

Sidebar order: Overview, Discover Jobs, Recommended Jobs, Saved Jobs, Resume Studio, ATS Analyzer,
Applications, Interview Preparation, Skill Gap Analysis, Companies, Notifications, Analytics, Settings.
