# Stark Learning LMS

**Source repository:** [theostark2019/stark-english](https://github.com/theostark2019/stark-english)  
**Existing production website:** [stark-learning.vercel.app](https://stark-learning.vercel.app)

A modular learning management system for **AgroEnglish**, **Med-English**, and future Stark courses. Teacher assignment, student work, and authentic performance feedback share the same infrastructure.

## Management preview

The `feature/gestao-navegavel` branch opens at `/gestao`: a Portuguese management demonstration with fictional students and CRM records, a verified snapshot of 236 existing learning units across 33 collections/series, course authoring, offers, enrollment, manual payment confirmation and an example student portal. Demo edits stay in the browser and do not write to the operational database. The workspace shares the existing streaming theme and artwork, with horizontal catalog shelves. Existing units link directly to their original lesson players; no lesson bodies are copied into management. Local drafts open only the authoring form. Existing learning routes remain available at `/courses`. See [the management preview guide](docs/MANAGEMENT_PREVIEW.md) for acceptance steps and security limits.

The post-login `/dashboard` aggregates every enrolled course, upcoming work, teacher-review status and current learning KPIs. The management student preview uses the same full-screen dashboard component with explicitly fictional data. Dashboard shortcuts open a streaming library for enrolled courses and a discovery catalog for other courses; preview links keep the selected fictional student and their local access state. See [the student dashboard guide](docs/STUDENT_DASHBOARD.md).

## Teacher workspace

`/teacher` is the personal teacher dashboard: own students, teaching and review KPIs, corrections, messages, overdue activities, class balances and trials. The previous supervision view remains at `/teacher/supervision`. The separately enabled Professor Empreendedor profile shows only the teacher’s own business, with manual receipts/expenses, liquidity and explicit forecasts. Preview both profiles at `/gestao/professor`. See [formulas, access rules and acceptance steps](docs/teacher-dashboard.md).

## Development

The implementation lives on the `feature/reusable-lesson-submissions` branch until it is reviewed.

```bash
npm install
cp .env.example .env.local
# Configure public Supabase URL and publishable key locally
npm run typecheck
npm run build
npm run dev
```

Use the existing Supabase project's public client URL and publishable key. Never commit the service-role key, other secrets, or student data.

## Modules

- `/dashboard`: student dashboard and assigned lessons
- `/lessons/[id]`: green, integrated student lesson with original episode reading/tasks, autosaved answers, voice/file evidence, one-button submission and visible teacher feedback
- `/teacher/reviews`: eligible teacher queue
- `/teacher/reviews/[id]`: claim, assess, request revision, finalize
- `/admin/assignments`: admin teacher registration, teacher group creation, and assignment

Read [Architecture](docs/ARCHITECTURE.md) for the data flow, access control, release blockers and test plan.

> **Release guard:** The feature branch includes a single green lesson workspace that renders the existing `episodes.lesson_body` and writes responses to the shared Supabase submission tables. The separate static Agriculture 101 preview remains an unchanged reference, not the student submission path. The reconstructed app has not replaced the original Stark Learning production project. End-to-end authenticated student/teacher tests must pass before replacing production.
