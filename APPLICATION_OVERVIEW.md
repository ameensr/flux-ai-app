# Qub.ai (Qub AI Engine) — Application Overview

**Qub.ai** (`Qub AI Engine`, package `flux-ai-webapp`) is an **enterprise Quality Assurance (QA) Operations, AI Productivity, and Executive Reporting SaaS platform**. It centralizes daily QA execution, release and support issue tracking, OpenProject ticket synchronization, AI-assisted testing workflows, automated timesheet generation, and executive boardroom reporting into a single web application.

---

## What Is This Application For?

Software QA and engineering teams typically juggle spreadsheets, issue trackers (such as OpenProject), daily status logs, weekly client/leadership reports, and manual timesheets across disconnected tools. **Qub.ai** solves this by providing:

1. **Unified QA Operations Tracking** — Track support issues, release testing tasks, effort/time logs, and OpenProject-forwarded tickets with full audit history and project-scoped permissions.
2. **Automated Daily & Weekly QA Reporting** — Capture daily support and release testing updates with customizable dynamic columns, import them directly into structured Weekly QA Reports, and present them in a dedicated executive `/report-preview` dashboard (including an interactive 3D Boardroom presentation).
3. **AI-Assisted QA Productivity** — Speed up bug reporting, test case generation, technical writing, and contextual assistance with multi-provider AI tooling.
4. **Project, Team & Enterprise Governance** — Manage projects, team memberships, per-project dropdown/boardroom configurations, role-based access control (RBAC), announcements, storage analytics, and maintenance controls.

---

## Core Modules & Features

### 1. QA Operations Hub
- **Ticket Bowl (`/ticket-bowl`)**: Synchronizes work packages and forwarding activity history from **OpenProject** (`src/services/openproject.ts`, `src/services/ticketbowl-service.ts`), tracks repeat-forwarded tickets and QA-missed counts, supports incremental cursor-based background syncing, and exports selected tickets directly into the Release or Support trackers.
- **Support Issue Tracker (`/support-tracker`)**: Full register for support issues (`SUP-*`) with blocked-period tracking, cumulative time logs, estimation locking, history audit trail, Excel/CSV import/export, and a **Manager Live Dashboard** (`Recharts` analytics).
- **Release Task Tracker (`/release-tracker`)**: Manages release-level QA tasks (`REL-*`), priorities, multi-phase testing estimations (Test Design, Data Prep, Functional Testing, Retesting), cumulative time logs, and release progress analytics.
- **What's the Bug Status? (`/bug-status`)**: Parses uploaded bug sheets/reports and visualizes defect status breakdowns and metrics.

### 2. Reporting & Executive Presentation
- **Daily Update Report (`/daily-report`)**: Dual-table daily QA log (**Support & Exception Log** and **Release Testing Log**) with project-level and organization-level **Dynamic / Customize Columns**, validation tooltips, and debounced Supabase sync.
- **QA Weekly Report (`/qa-report`) & Report Preview (`/report-preview`)**:
  - Builds weekly QA reports by importing rows from Daily Update Reports, Support/Release trackers, and uploaded defect/task spreadsheets (including **Release Bug Status** and **Parent-Wise Status Breakdown**).
  - Launches an executive **Soft Modern Fintech** `/report-preview` dashboard with interactive KPI modals, animated charts, **Next Week Priorities** carousel, Markdown/HTML export, and an optional **3D Cinematic Boardroom** intro (`Three.js` WebGL scene with per-project ON/OFF configuration).

### 3. AI Productivity Suite
- **AI Bug Refiner (`/bug-refiner`)**: Converts rough QA notes into structured, bug-tracker-ready defect reports.
- **Test Case Architect (`/test-generator`)**: Generates structured test cases from requirements or feature descriptions.
- **Writing Assistant (`/writing-assistant`)**: Assists with professional QA summaries, release notes, and stakeholder communication.
- **Hybrid AI Copilot**: Contextual floating assistant gated by RBAC (`hybrid-copilot`).
- **AI News (`/ai-news`)**: Curated updates and AI/QA intelligence feed.

### 4. Operations, Utilities & Command Center
- **Dashboard (`/dashboard`)**: Role-aware command center showing **Database Storage Analytics** (for `admin` / `super_admin`), **Project Pulse** risk & health summaries (for delivery/QA roles), and **Announcements**.
- **Timesheet (`/timesheet`)**: Automated monthly timesheet drafting, validation, task-ID tracking, reference matching, and styled Excel export (`xlsx` / `xlsx-js-style`).
- **MarkDown File Gen (`/markdown-file-gen`)**: Converts documents (`.docx`, `.pdf`, `.txt`, etc., powered by `mammoth` and `pdfjs-dist`) into clean Markdown with live inline preview and download.
- **Project Hub (`/project-hub`, `/project-hub/:projectId`)**: Project directory, member management, OpenProject configuration, centralized project dropdown settings, data archiving, and per-project Boardroom Animation toggle.

### 5. Administration & Governance
- **Admin & Enterprise Admin (`/admin`, `/admin/enterprise/*`)**: User and role management, granular module-permission matrices, audit logs, AI provider configuration, announcements management, Lazy Panda mascot & idle-detection settings, team management, and app/maintenance configuration.
- **Settings (`/settings`) & Authentication (`/login`, `/signup`, `/reset-password`)**: Theme switching (Light & Dark modes), PIN/password recovery flow, idle session timeout warning, and the interactive **Lazy Panda** authentication mascot.

---

## Roles & Access Control (RBAC)

Access across routes, actions (`can_view`, `can_create`, `can_edit`, `can_delete`, `can_export`, `can_import`, `can_generate_ai`, etc.), and project scopes is enforced through Supabase RLS policies and frontend RBAC (`src/lib/rbac.ts`):

- `super_admin` & `admin` — Full system, user, role, AI provider, maintenance, and storage governance.
- `manager` & `qa_lead` — Project delivery oversight, dashboards, report approvals, and team tracking.
- `qa_engineer`, `developer`, `pro`, `standard`, `free`, `guest` — Scoped operational, reporting, and AI access based on role permissions and project membership.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8 (`@vitejs/plugin-react-swc`), React Router 7 |
| **State & Styling** | Zustand 5, Tailwind CSS v4, Framer Motion, Lucide React, Radix UI |
| **Data Visualization & 3D** | Recharts 3, Three.js (`BoardroomScene`, `DottedHorizonGlobe`) |
| **Document & Spreadsheet Processing** | `xlsx` / `xlsx-js-style`, `pdfjs-dist`, `mammoth`, `dompurify` |
| **Backend & Database** | Supabase (PostgreSQL, Auth, Storage, Realtime, 117 SQL migrations in `supabase/migrations/`) |
| **Integrations** | OpenProject REST API synchronization, multi-provider AI gateway (`src/services/ai/ai-service.ts`) |
| **Testing & Deployment** | Vitest, Vercel (`vercel.json` SPA rewrites & asset cache headers) |
