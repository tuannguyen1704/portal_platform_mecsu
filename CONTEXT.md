# VARIN Dashboard - Architectural Specification & Engineering Guide

**Version:** 1.0  
**Last Updated:** 2026-03-24

---

## 1.0 Architectural Principles

This document specifies the architecture and engineering standards for the VARIN Sales Dashboard. It serves as the single source of truth (SSoT) for technical decisions, aiming to ensure consistency, scalability, and streamlined developer onboarding.

Our core architectural philosophy is built on three pillars:

1.  **Centralized Data, Decentralized State:** We employ a centralized, read-only data fetching strategy to ensure data consistency across the application, while component-level UI state is kept local and ephemeral. This minimizes unnecessary re-renders and simplifies state management.
2.  **Component-Driven Development:** The UI is constructed from a library of reusable, composable, and single-purpose components. This promotes consistency, reduces code duplication, and accelerates development.
3.  **Performance by Design:** Decisions from the data pipeline (in-memory caching) to the frontend (virtualization, memoization where necessary) are made with performance as a primary consideration.

---

## 2.0 System Architecture

### 2.1 Data Pipeline

The data pipeline consists of four distinct stages, transforming raw JSON files into interactive visualizations.

1.  **Stage 1: Ingestion**
    - **Source:** A collection of static JSON files (`backend/data/output.*.json`).
    - **Process:** The API layer reads all matching files upon initialization.

2.  **Stage 2: Processing & Enrichment**
    - **Location:** `app/api/orders/route.ts` (executed once at startup).
    - **Process:** Raw data records are merged into a single dataset. Each record is then enriched with critical computed fields:
        - `FirstOrderDate`: The timestamp of the customer's first-ever order, used for cohort analysis.
        - `ComputedLine`: A classification of the order type (New, Returning, etc.), crucial for retention metrics.

3.  **Stage 3: Caching**
    - **Mechanism:** The fully processed dataset is cached in-memory as a global singleton (`globalThis.__ordersCache`).
    - **Strategy:** Time-to-Live (TTL) of 24 hours. This serves as a performant in-memory database, eliminating redundant file I/O and processing for all subsequent user sessions within the TTL window.

4.  **Stage 4: Presentation**
    - **Interface:** The `useDashboardData` hook is the sole access point for frontend components to retrieve data. It abstracts away the fetching logic and provides both the raw data and globally filtered views.

### 2.2 Frontend Architecture

- **Framework:** Next.js 14 (App Router) with TypeScript.
- **Styling:** Tailwind CSS, following a utility-first methodology. Global styles and CSS variables are defined in `app/globals.css`.
- **Visualization:** `Chart.js` v4, wrapped in `react-chartjs-2`. A standardized theme and options are provided via `components/Charts.tsx` to ensure visual consistency.

### 2.3 State Management Strategy

- **Global Data State:** Managed exclusively by the `useDashboardData` hook. This includes the master dataset and global filter states (`mode`, `filterPk`). Components consume this state as read-only.
- **Local UI State:** Component-level state (e.g., modal visibility, input values, pagination) is managed via `React.useState` and remains encapsulated within its component scope. This strategy prevents prop-drilling and follows the principle of Colocation of State.

---

## 3.0 User Roles & Interaction Patterns

### 3.1 Role-Based Access Control (RBAC)

- **`Guest` (Unauthenticated):**
    - **Permissions:** Restricted to the `/login` route exclusively.
    - **Enforcement:** The `AuthGuard` component intercepts all routing requests. Any attempt to access a protected route results in a redirect to `/login`.
- **`Authenticated User`:**
    - **Permissions:** Full access to all application routes and data visualizations post-authentication.
    - **Note:** The current implementation does not feature fine-grained permissions (e.g., `Admin`, `Manager`). All authenticated users share the same permission level.

### 3.2 Core User Journeys

1.  **Authentication Journey:** User authenticates via `/login`. Upon success, a session is established (e.g., `localStorage`), and the user is granted access to the dashboard, typically redirected to the root (`/`) or their original intended destination.
2.  **Exploratory Analysis Journey:** User navigates to a high-level dashboard (e.g., `/`, `/products`). They interact with global filters (`mode`, `filterPk`) to manipulate the time-series data. All visual components on the page react to these state changes.
3.  **Drill-Down Journey:** A multi-level analysis pattern:
    - User clicks a data point on a primary visualization (e.g., a cohort percentage).
    - The `CohortDrilldownModal` (`z-950`) opens, presenting a filtered subset of data.
    - User selects a specific entity (e.g., a customer) within this modal.
    - The first modal closes, and the `CustomerDetailModal` (`z-960`) opens, presenting the most granular view of the selected entity. This pattern maintains context while allowing for deep analysis.

---

## 4.0 Engineering Standards & Protocols

### 4.1 Code Style & Conventions

- **Formatting:** Enforced by Prettier (configuration assumed).
- **Naming:**
    - Components: `PascalCase` (e.g., `ExpandableChartCard`).
    - Hooks: `useCamelCase` (e.g., `useDashboardData`).
    - Utility Functions: `camelCase` (e.g., `numericShortVi`).
- **Imports:** Use absolute paths with aliases (`@/components/...`) for improved readability and refactorability.

### 4.2 Git Workflow

- **Branching:** Adhere to a Git-Flow-like model.
    - `main`: Represents the stable, production-ready version. Direct commits are prohibited.
    - `feature/<name>`: All new features or bugfixes must be developed in a dedicated feature branch, branched off `main`.
- **Pull Requests (PRs):** Changes are merged into `main` exclusively through Pull Requests. PRs require at least one approval from a team member.
- **Commits:** Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification (e.g., `feat:`, `fix:`, `docs:`, `refactor:`).

### 4.3 Technical Mandates

1.  **Color Palette:** Adherence to the established color scheme is mandatory for brand consistency. Primary bar elements **must** use `#6366f1`. Line elements **must** use `#0d9488`. Refer to `CONTEXT.md` section 6 for the full palette.
2.  **Chart Canvas:** To ensure responsive behavior, Chart.js `<canvas>` elements with `maintainAspectRatio: false` **must** be wrapped in a container `div` with explicit height and width (e.g., `h-full w-full`).
3.  **Data Formatting:** All monetary values displayed to the user **must** be processed through `numericShortVi()`. All other countable units (orders, customers) **must** be formatted as integers.
4.  **Modal Z-Index:** A strict z-index hierarchy must be maintained: `CustomerDetailModal` at `z-[960]` and `CohortDrilldownModal` at `z-[950]`.

---

*This document should be considered living. Update it to reflect any significant architectural changes.*
