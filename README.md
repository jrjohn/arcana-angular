# Arcana Angular - Enterprise Angular Application

<div align="center">

![Angular](.github/badges/angular-22-3-4-red-8f8dbaf4.svg)
![TypeScript](.github/badges/typescript-6-0-3-blue-513125ef.svg)
![RxJS](.github/badges/rxjs-7-8-2-purple-43b047ea.svg)
![License](.github/badges/license-mit-green-14dede9c.svg)

**Production-ready Angular application with Clean Architecture, Offline-First capabilities, and Enterprise Security**

[Screenshots](#screenshots) • [Architecture](#architecture-evaluation) • [Features](#features) • [Getting Started](#getting-started) • [Testing](#testing) • [Documentation](#documentation)

</div>

<!-- agent-managed badges START -->
<p align="center">
  <a href="https://arcana.boo/sonarqube/dashboard?id=angular-app"><img src=".github/badges/quality-gate-ok-brightgreen-7365c32e.svg" alt="Quality Gate"></a>
  <a href="https://arcana.boo/jenkins/job/angular-app-pipeline-mb/job/main/"><img src=".github/badges/build-passing-brightgreen-f2a434e1.svg" alt="Build"></a>
</p>
<!-- agent-managed badges END -->
<!-- arch-rank START -->
<p align="center">
  <img src=".github/badges/arch-qube-100-0-100-blue-61d09e06.svg" alt="arch-qube">
  <img src=".github/badges/grade-a-brightgreen-1f1e6c73.svg" alt="Grade">
  <img src=".github/badges/arch-gate-pass-brightgreen-887cab17.svg" alt="Architecture Gate">
</p>
<!-- arch-rank END -->

---

## Start here

| Task | Command / rule |
|---|---|
| AI coding agents (Claude Code, Codex, Cursor, Copilot, Gemini) | Read [`AGENTS.md`](AGENTS.md) first — it is the single source of the layering rules. A task is not done until `tools/arch-check.sh` exits 0. |
| New product | `tools/new-app.sh <app-name> <dest-dir>` — copies the full layered skeleton + `AGENTS.md` + checks and installs the git hooks. Do **not** copy individual folders into a new project: the rules and checks would not come along. |
| New feature | `tools/new-feature.sh <FeatureName>` |
| Fresh clone of this repo | Run `tools/install-hooks.sh` once (git does not install hooks on clone). |
| Architecture check | `tools/arch-check.sh` — needs Docker only; pulls the pinned arch-qube image (version in `tools/arch-qube.version`, kept current by Renovate) from public ghcr.io, no login. No Docker: use the `pipx` command in `AGENTS.md`. |
| No CI server needed | Run `tools/arch-check.sh` before every commit/PR (AI agents must run it before reporting done). If you do have CI, wire the same script in. |

## Table of Contents

- [Screenshots](#screenshots)
- [Architecture Evaluation](#architecture-evaluation)
- [Features](#features)
- [Architecture Overview](#architecture-overview)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Development](#development)
- [Testing](#testing)
- [Security](#security)
- [Performance](#performance)
- [Build & Deployment](#build--deployment)
- [Contributing](#contributing)
- [License](#license)

---

## Screenshots

### Home Page

<div align="center">
  <img src="docs/screen/Home.png" alt="Home Page" width="800" style="max-width: 100%; border: 1px solid #ddd; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);" />
  <p><em>Clean and modern home page with responsive navigation</em></p>
</div>

### User Management

<div align="center">
  <img src="docs/screen/User Manager.png" alt="User Manager" width="800" style="max-width: 100%; border: 1px solid #ddd; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);" />
  <p><em>User list with pagination, filtering, and CRUD operations</em></p>
</div>

---

## Architecture Evaluation

Measured by [arch-qube](https://github.com/jrjohn/arcana-arch-qube) (`--framework angular --no-ai`), run on every CI build — see `tools/arch-check.sh`.
Last measured: **2026-12-10, 98.9/100**. README feature claims are checked against code and tests by arch-qube rule `readme-claims` using [`docs/readme-claims.yaml`](docs/readme-claims.yaml).

> The earlier self-assessed "9.4/10" rating and its per-category table were removed (2026-12-10): they were not produced by any repeatable measurement, and several numbers in it (374 tests, 48% coverage, 21 routes, virtual scrolling) no longer matched the code.

---

## Features

Every item below is mapped to code and tests in [`docs/readme-claims.yaml`](docs/readme-claims.yaml) and checked on every CI build by arch-qube rule `readme-claims`. Items marked *Experimental* exist but are not wired end-to-end or not covered by CI tests.

### 🏗️ Architecture & Design Patterns

- **Clean Architecture (3-Layer)**: presentation (components, ViewModels) → domain (services, entities) → data (repository, DAO, DTOs, caching); only `app.config.ts` binds the `*Impl` classes
- **MVVM with Input/Output/Effect Pattern**: Inputs (user actions) → Outputs (read-only Signals) → Effects (one-time events), e.g. [user-form.view-model.ts](src/app/presentation/features/users/user-form/user-form.view-model.ts)
- **Type-Safe Navigation (NavGraph Pattern)**: typed navigation methods instead of string paths, see [nav-graph.service.ts](src/app/domain/services/nav-graph.service.ts)

### 📦 Data Management

- **4-Layer Offline-First Caching**: memory cache (FIFO, no TTL) → LRU cache with TTL → IndexedDB (Dexie) → API (reqres.in for demo), in `UserRepositoryImpl`
- **DTO/Mapper Pattern**: `snake_case` API DTOs ↔ `camelCase` domain models

### 🔐 Security Hardening

- **Content Security Policy (CSP)**: sent as an HTTP header, with the related security headers, on every response of the production image, including error pages and static assets ([nginx config](deployment/nginx/default.conf)). Scripts have no `'unsafe-inline'` / `'unsafe-eval'`; styles do need `'unsafe-inline'`. CI starts the image and checks the headers and a browser run of the main pages
- **Input Sanitization Service**: the user form uses it to clean text, email addresses and avatar URLs before saving; names are stored as typed (any script) and escaped by Angular when shown. HTML, filename and XSS pattern helpers are included but not used by the app, see [sanitization.service.ts](src/app/domain/services/sanitization.service.ts)
- **HTTP Interceptors**: auth interceptor adds the Bearer token; error interceptor centralizes errors and logs out on 401; retry interceptor repeats failed reads

### 🚀 Performance Optimizations

- **OnPush Change Detection** on the layout shell (header, sidebar, main layout); feature components still use the default strategy
- **Lazy Loading & Code Splitting**: the layout and every feature route load through `loadComponent` / `loadChildren`

### 🌍 Internationalization (i18n)

- **Built-in I18nService** (no @ngx-translate): 6 languages (en, zh, zh-TW, es, fr, de) with Signal-based runtime switching, used by header, sidebar and user list

### 🧪 Testing & Quality

- **992 Unit Tests** (Jasmine + Karma, 86.2% statement coverage — measured 2026-12-30 with `npm run test:coverage`)
- **21 E2E Tests** (Playwright — run locally with `npm run e2e`; not part of CI): home, users, user form, accessibility suites. A separate `e2e-production/` suite does run in CI, against the built image
- **Code Quality Tools**: Prettier (config in `package.json`; no ESLint is configured), TypeScript strict mode, git hooks running `tools/arch-check.sh`

### 📱 Responsive Design & UI Components

- **Bootstrap 5 Integration**: Bootstrap SCSS via `@use`, responsive grid with a collapsible sidebar
- **ng-bootstrap Components**: Modal, Pagination, Tooltip, Dropdown, Nav, Collapse, Alert, Progressbar — see [NG-BOOTSTRAP.md](docs/NG-BOOTSTRAP.md)

---

## Architecture Overview

> **Note**: All architecture diagrams are generated at high resolution (2400px width, 3x scale) for maximum clarity. Images automatically resize to fit the screen while maintaining quality. Click any diagram to view full size.

### Clean Architecture Diagram

![Overall Architecture](docs/diagrams/01-overall-architecture.png)

The application follows Clean Architecture principles with three distinct layers:
- **Presentation Layer**: Components and ViewModels using the Input/Output/Effect pattern
- **Domain Layer**: Business logic, entities, and domain services
- **Data Layer**: Repositories, API clients, DTOs, and caching infrastructure

### Clean Architecture Layers Detail

![Clean Architecture Layers](docs/diagrams/02-clean-architecture-layers.png)

Each layer has clear responsibilities and dependencies flow inward (Presentation → Domain → Data).

### 4-Layer Caching System

![Caching System](docs/diagrams/03-caching-system.png)

The offline-first caching strategy provides:
1. **Memory Cache**: Instant access (~1ms)
2. **LRU Cache**: Fast in-memory with TTL (~2ms)
3. **IndexedDB**: Persistent browser storage (~10ms)
4. **API**: Remote backend fallback (~200ms)

Each cache miss triggers a lookup in the next layer, with write-back population for faster subsequent access.

### Data Flow & State Management

![Data Flow](docs/diagrams/04-data-flow.png)

The data flow follows a clear sequence:
1. **User Interaction** → Component emits events
2. **Component** → Passes events to ViewModel
3. **ViewModel** → Processes inputs, updates signals, triggers effects
4. **Domain Services** → Execute business logic
5. **Repositories** → Fetch data using 4-layer caching
6. **Signals Update** → Component re-renders with OnPush

### Input/Output/Effect Pattern (100% UDF Compliant)

![Input Output Effect Pattern](docs/diagrams/06-input-output-effect-pattern.png)

**MVVM + Input/Output/Effect** architecture implementing **Unidirectional Data Flow (UDF)**:

**ViewModels follow a structured pattern**:
- **INPUTS**: Action methods for state changes (updateFirstName, submit, cancel)
  - Entry point for ALL state mutations
  - Validates data when updating state; the user form cleans it once, before saving
  - Pure, deterministic functions

- **OUTPUTS**: Read-only reactive state using Angular Signals
  - Base state: `firstName.asReadonly()`, `isLoading.asReadonly()`
  - Computed state: `isValid()`, `canSubmit()`, `fullName()`
  - Components can only READ, never WRITE directly

- **EFFECTS**: RxJS Subjects for imperative side effects
  - One-time events: navigation, toasts, analytics, logging
  - Separate from state management
  - Component subscriptions handle effects

**UDF Data Flow**: `View → Input Action → State Mutation → Output Signal → View Re-render`

✅ **Verified 100% UDF Compliant** - See [UDF Pattern Verification](docs/UDF-PATTERN-VERIFICATION.md) for detailed analysis.

### Security Architecture

![Security Architecture](docs/diagrams/05-security-architecture.png)

Security is implemented through multiple layers:
- **HTTP Interceptors**: Auth token injection, error handling and retry of failed reads
- **Input Validation and Output Escaping**: the user form validates what is typed; Angular escapes it when it is shown
- **Defense in Depth**: Multiple validation checkpoints
- **CSP Headers**: Browser-level protection against XSS, sent by the production web server

### Navigation Flow (NavGraph Pattern)

**Route Collection**: the router currently serves **Home** and **Users** (`/home`, `/users`, `/users/new`, `/users/:id`, `/users/:id/edit`).
`NavGraphService` also defines navigation methods for the screens below, but those routes are **not implemented yet** — they fall through to the `**` redirect to `/home`. The diagrams show the planned map.
- **Home & Core** (8 routes): `/home`, `/calendar`, `/messages`, `/documents`, `/profile`, `/settings`, `/notifications`, `/help`
- **Users Module** (4 routes): `/users`, `/users/:id`, `/users/new`, `/users/:id/edit`
- **Projects Module** (3 routes): `/projects`, `/projects/new`, `/projects/archived`
- **Tasks Module** (3 routes): `/tasks/my`, `/tasks/recent`, `/tasks/important`
- **Analytics Module** (3 routes): `/analytics/overview`, `/analytics/reports`, `/analytics/performance`

The application uses a centralized **NavGraphService** for type-safe navigation. Below are detailed flow diagrams for each module:

#### Navigation Overview

![Navigation Overview](docs/diagrams/07a-navigation-overview.png)

High-level view showing the entry point and five main navigation modules.

#### Home & Core Pages (8 routes)

![Home & Core Navigation](docs/diagrams/07b-navigation-home-core.png)

Core application pages accessible from the main navigation.

#### Users Module (4 routes)

![Users Module Navigation](docs/diagrams/07c-navigation-users.png)

User management workflows: List → View Details / Create / Edit

#### Projects Module (3 routes)

![Projects Module Navigation](docs/diagrams/07d-navigation-projects.png)

Project views: Active List / Create New / Archived Projects

#### Tasks Module (3 routes)

![Tasks Module Navigation](docs/diagrams/07e-navigation-tasks.png)

Task filtering options: My Tasks / Recent / Important

#### Analytics Module (3 routes)

![Analytics Module Navigation](docs/diagrams/07f-navigation-analytics.png)

Analytics dashboards: Overview / Reports / Performance Metrics

**NavGraph Benefits**:
- ✅ Type-safe navigation with compile-time checks
- ✅ Single source of truth for all routes
- ✅ Easy to test navigation logic
- ✅ Consistent navigation behavior across modules
- ✅ Built-in analytics/logging support
- ✅ Clear route path organization
- ✅ Centralized route management

For detailed architecture documentation, see [ARCHITECTURE.md](ARCHITECTURE.md).

---

## Technology Stack

### Core Framework

| Technology | Version | Purpose |
|------------|---------|---------|
| Angular | 22.3.2 | Web framework with Signals & standalone components |
| TypeScript | 6.0+ | Type-safe JavaScript with strict mode |
| RxJS | 7.8+ | Reactive programming for async operations |
| Angular Router | 22.0+ | Client-side routing with lazy loading |

### State Management & Reactivity

| Technology | Purpose |
|------------|---------|
| Angular Signals | Fine-grained reactivity for component state |
| RxJS Subjects | One-time effects and event streams |
| Computed Signals | Derived state with automatic memoization |

### Data & Persistence

| Technology | Purpose |
|------------|---------|
| Dexie.js | IndexedDB wrapper for offline storage |
| Custom LRU Cache | In-memory caching with TTL support |
| HTTP Client | Angular's built-in HTTP with interceptors |

### UI & Styling

| Technology | Purpose |
|------------|---------|
| Bootstrap 5 | Responsive CSS framework |
| ng-bootstrap | Native Angular Bootstrap components |
| Sass/SCSS | CSS preprocessor with modules |
| Bootstrap Icons | Icon library |

### Internationalization

| Technology | Purpose |
|------------|---------|
| Custom I18nService | Signal-based runtime i18n, translations in TypeScript |

### Testing

| Technology | Purpose |
|------------|---------|
| Jasmine | Testing framework |
| Karma | Test runner |
| HttpTestingController | HTTP mocking for interceptor tests |

### Code Quality

| Technology | Purpose |
|------------|---------|
| Prettier | Code formatting |
| TypeScript Strict Mode | Maximum type safety |

### Build & Development

| Technology | Purpose |
|------------|---------|
| Angular CLI | Project scaffolding and build tooling |
| Vite/esbuild | Fast build & dev server |
| Proxy Config | CORS bypass for local development |

---

## Project Structure

```
arcana-angular/
├── src/
│   ├── app/
│   │   ├── presentation/          # Presentation Layer
│   │   │   ├── base/              # Base classes (BaseComponent, BaseViewModel)
│   │   │   ├── features/          # Feature modules
│   │   │   │   ├── users/         # User management feature
│   │   │   │   │   ├── user-list/
│   │   │   │   │   │   ├── user-list.component.ts
│   │   │   │   │   │   ├── user-list.view-model.ts
│   │   │   │   │   │   └── user-list.component.spec.ts
│   │   │   │   │   └── user-form/
│   │   │   │   │       ├── user-form.component.ts
│   │   │   │   │       ├── user-form.view-model.ts
│   │   │   │   │       └── user-form.component.spec.ts
│   │   │   │   └── ...
│   │   │   └── shared/            # Shared UI components
│   │   │
│   │   ├── domain/                # Domain Layer (Business Logic)
│   │   │   ├── entities/          # Domain models
│   │   │   │   ├── user.model.ts
│   │   │   │   └── app-error.model.ts
│   │   │   ├── services/          # Business logic services
│   │   │   │   ├── user.service.ts
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── nav-graph.service.ts
│   │   │   │   ├── sanitization.service.ts
│   │   │   │   └── translation.service.ts
│   │   │   └── validators/        # Business validation
│   │   │       └── user.validator.ts
│   │   │
│   │   └── data/                  # Data Layer
│   │       ├── api/               # API communication
│   │       │   └── api.service.ts
│   │       ├── repositories/      # Data access with caching
│   │       │   └── user.repository.ts
│   │       ├── dto/               # Data Transfer Objects
│   │       │   └── user.dto.ts
│   │       ├── mappers/           # DTO ↔ Domain conversion
│   │       │   └── user.mapper.ts
│   │       ├── interceptors/      # HTTP interceptors
│   │       │   ├── auth.interceptor.ts
│   │       │   ├── error.interceptor.ts
│   │       │   └── retry.interceptor.ts
│   │       └── storage/           # Local storage
│   │           ├── indexed-db.service.ts
│   │           └── lru-cache.service.ts
│   │
│   ├── assets/
│   │   ├── i18n/                  # Translation files
│   │   │   ├── en.json
│   │   │   └── zh-TW.json
│   │   └── images/
│   │
│   ├── styles.scss                # Global styles
│   └── index.html                 # Entry point
│
├── docs/                          # Documentation
│   ├── diagrams/                  # Generated PNG diagrams (4.3 MB, high-res)
│   │   ├── 01-overall-architecture.png
│   │   ├── 02-clean-architecture-layers.png
│   │   ├── 03-caching-system.png
│   │   ├── 04-data-flow.png
│   │   ├── 05-security-architecture.png
│   │   ├── 06-input-output-effect-pattern.png
│   │   └── 07*-navigation-*.png   # 7 navigation diagrams
│   ├── mermaid/                   # Mermaid diagram source files
│   │   ├── 01-overall-architecture.mmd
│   │   ├── 02-clean-architecture-layers.mmd
│   │   └── ...                    # 13 .mmd files total
│   ├── screen/                    # Application screenshots
│   │   ├── Home.png               # Home page screenshot
│   │   └── User Manager.png       # User management screenshot
│   ├── test-reports/              # Test coverage reports
│   │   ├── COVERAGE-REPORT.md     # Detailed coverage analysis
│   │   ├── TEST-IMPROVEMENT-SUMMARY.md
│   │   └── README.md
│   ├── compodoc/                  # API documentation (generated)
│   ├── ARCHITECTURE-EVALUATION.md # Historical self-evaluation (superseded by arch-qube)
│   ├── DIAGRAMS.md                # Diagram generation guide
│   ├── DIAGRAMS-GENERATED.md      # Diagram generation report
│   ├── NG-BOOTSTRAP.md            # ng-bootstrap usage guide
│   ├── TEST-REPORT.md             # Test statistics and analysis
│   ├── UDF-PATTERN-VERIFICATION.md # UDF compliance verification
│   ├── README.md                  # Documentation index
│   ├── generate-diagrams-large.sh # High-res diagram generator
│   ├── generate-diagrams.sh       # Standard diagram generator
│   └── generate-diagrams-online.sh # Online diagram generator
│
├── e2e/                           # End-to-end tests (Playwright)
│   ├── tests/                     # E2E test specs (22 tests)
│   └── README.md                  # E2E testing guide
│
├── e2e-production/                # Checks against the built image (run in CI)
├── deployment/nginx/              # Production web server config
├── proxy.conf.json                # Development proxy config
├── tsconfig.json                  # TypeScript configuration (strict mode)
├── angular.json                   # Angular CLI configuration
├── package.json                   # Dependencies
├── ARCHITECTURE.md                # Architecture documentation
├── SECURITY-IMPROVEMENTS.md       # Security documentation
└── README.md                      # This file
```

---

## Getting Started

### Prerequisites

- **Node.js**: 22.22.3+ or 24.15.0+ or 26.0.0+
- **npm**: 9.0+ (comes with Node.js)
- **Angular CLI**: 22.0+ (optional, can use npx)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd arcana-angular
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start development server**
   ```bash
   npm start
   # or
   ng serve
   ```

4. **Open browser**
   ```
   Navigate to http://localhost:4200/
   ```
   The application will automatically reload when you make changes.

### Environment Configuration

The application uses a proxy configuration for API requests to avoid CORS issues during development.

**proxy.conf.json**:
```json
{
  "/api": {
    "target": "https://reqres.in",
    "secure": true,
    "changeOrigin": true,
    "pathRewrite": {
      "^/api": "/api"
    }
  }
}
```

Make sure to start the dev server with the proxy configuration:
```bash
npm start  # Includes --proxy-config proxy.conf.json
```

---

## Development

### Code Scaffolding

Generate new components using Angular CLI:

```bash
# Generate a new component
ng generate component features/my-feature/my-component

# Generate a new service
ng generate service domain/services/my-service

# Generate a new interface
ng generate interface domain/entities/my-model
```

### Development Workflow

1. **Create Feature Branch**
   ```bash
   git checkout -b feature/my-new-feature
   ```

2. **Follow Architecture Layers**
   - Start with domain models (`domain/entities/`)
   - Add business logic (`domain/services/`)
   - Create DTOs and mappers (`data/dto/`, `data/mappers/`)
   - Implement repository with caching (`data/repositories/`)
   - Build ViewModel with Input/Output/Effect pattern (`presentation/features/*/`)
   - Create component with OnPush detection (`presentation/features/*/`)

3. **Write Tests**
   ```bash
   ng test
   # or
   npm test
   ```

4. **Build and Verify**
   ```bash
   npm run build
   ```

### Coding Standards

- **TypeScript Strict Mode**: All code must pass strict type checking
- **No `any` Types**: Use proper types or `unknown` when type is truly unknown
- **OnPush Change Detection**: All components use `ChangeDetectionStrategy.OnPush`
- **Standalone Components**: No NgModules (use Angular 14+ standalone components)
- **Clean Architecture**: Respect layer boundaries (Presentation → Domain → Data)
- **User Input**: Validate it and store it as typed (`SanitizationService.sanitizeText` only removes control characters and outer spaces); never HTML-escape or filter a value before saving it. Angular escapes on display. Use `sanitizeHtml` / `sanitizeUrl` only for markup and links that will be rendered
- **Error Handling**: Use centralized error handling with `AppError` model
- **i18n**: All user-facing strings must use translation keys

---

## Testing

### Unit Tests (Jasmine + Karma)

#### Running Unit Tests

```bash
# Run all unit tests
npm test

# Run tests in headless mode (CI)
npm run test:ci

# Run tests with coverage
npm run test:coverage
```

#### Unit Test Statistics

Measured 2026-12-30 with `npm run test:coverage` (CI runs the same tests with `docker compose -f docker-compose.test.yml run test`):

| Metric | Value |
|--------|-------|
| Tests | 992 (all passing) |
| Statements | 86.21% |
| Branches | 73.22% |
| Functions | 82.52% |
| Lines | 86.16% |

#### Test Reports

- Karma coverage report: `coverage/` (run `npm run test:coverage` first)
- Older snapshot reports in `docs/test-reports/` are historical and do not reflect current numbers.

### E2E Tests (Playwright)

#### Running E2E Tests

```bash
# Once: download the browsers (on Linux add --with-deps for their system libraries)
npx playwright install

# Run all E2E tests
npm run e2e

# Run tests in UI mode (interactive)
npm run e2e:ui

# Run tests in headed mode (visible browser)
npm run e2e:headed

# Debug tests
npm run e2e:debug

# View test report
npm run e2e:report
```

#### E2E Test Suites

Not run in CI — run locally. (`e2e-production/` is separate and runs in CI: see [Content Security Policy](#1-content-security-policy-csp).)

| Suite | Tests |
|-------|-------|
| Home Page | 3 |
| User Management | 6 |
| User Form | 5 |
| Accessibility | 7 |
| **Total** | **21** |

#### Browser Coverage

- ✅ **Chromium** (Desktop & Mobile)
- ✅ **Firefox**
- ✅ **WebKit** (Safari)
- ✅ **Mobile Chrome** (Pixel 5)
- ✅ **Mobile Safari** (iPhone 12)

For detailed E2E testing documentation, see [e2e/README.md](e2e/README.md).

### Testing Best Practices

1. **Use TestBed for DI**: Test components and services with proper dependency injection
2. **Mock HTTP Calls**: Use `HttpTestingController` for all HTTP interceptor tests
3. **Test Signal Updates**: Verify signal state changes in ViewModel tests
4. **Component Integration**: Test component + ViewModel integration
5. **Edge Cases**: Test error paths, empty states, boundary conditions
6. **E2E Critical Paths**: Test complete user journeys end-to-end
7. **Accessibility**: Ensure keyboard navigation, ARIA labels, and screen reader support

---

## Documentation

### API Documentation (Compodoc)

This project uses [Compodoc](https://compodoc.app/) for automatic API documentation generation.

#### Generate Documentation

```bash
# Generate documentation
npm run docs

# Generate and serve documentation
npm run docs:serve

# Generate JSON export
npm run docs:json
```

#### Documentation Coverage

- **Overall Coverage**: 54% (measured 2026-12-26)
- **Components**: 12 documented
- **Services**: 24 documented
- **Interfaces**: 29 documented
- **Directives**: 1 documented

Documentation is generated in `docs/compodoc/` with:
- Interactive component tree
- Dependency graphs
- Route visualization
- Code coverage report

Visit: `http://localhost:8080` after running `npm run docs:serve`

### Architecture Documentation

- [README.md](README.md) - Project overview and quick start
- [ARCHITECTURE.md](ARCHITECTURE.md) - Detailed architecture patterns
- [docs/ARCHITECTURE-EVALUATION.md](docs/ARCHITECTURE-EVALUATION.md) - Historical self-evaluation (superseded by arch-qube)
- [SECURITY-IMPROVEMENTS.md](SECURITY-IMPROVEMENTS.md) - Security features
- [docs/UDF-PATTERN-VERIFICATION.md](docs/UDF-PATTERN-VERIFICATION.md) - UDF compliance verification
- [docs/TEST-REPORT.md](docs/TEST-REPORT.md) - Test coverage analysis
- [docs/DIAGRAMS.md](docs/DIAGRAMS.md) - Architecture diagrams guide
- [e2e/README.md](e2e/README.md) - E2E testing guide

---

## Security

### Security Features

This application implements defense-in-depth security with multiple layers of protection:

#### 1. Content Security Policy (CSP)

The production image (`Dockerfile.ci`) serves the app with [deployment/nginx/default.conf](deployment/nginx/default.conf), which adds these headers to every response, including 304, 4xx and static assets:

```text
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net;
  font-src 'self' https://cdn.jsdelivr.net data:;
  img-src 'self' https: data: blob:;
  connect-src 'self';
  object-src 'none';
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self'
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), geolocation=(), microphone=()
Cross-Origin-Opener-Policy: same-origin
```

**Exception for styles:** `style-src` allows `'unsafe-inline'`, because Angular adds component styles as `<style>` elements and writes template `style=""` attributes. The policy therefore does not stop injected CSS. `cdn.jsdelivr.net` is allowed for styles and fonts because `index.html` loads Bootstrap Icons from it, and `img-src` allows any `https:` host because a user's avatar can be any https URL.

**Adapting it:** `connect-src 'self'` fits the app as shipped, which only calls `/api` on its own origin; add your API's origin if it is on another host.

**Not covered:** there is no CSP `<meta>` tag, so `ng serve`, or a web server that does not use this config, sends no policy. HSTS is not sent, because the image serves plain HTTP; set it where you terminate TLS.

`tools/production-image-check.sh` starts the built image and runs [e2e-production/](e2e-production/) against it: exact header values on 200, 304, 400, 404 and 405 responses, then the home, user list, detail, create and edit pages in Chromium with zero CSP violations. The `/api` answers in that run are test data. Jenkins runs it in the "Production Image Check" stage. To run it locally:

```bash
docker compose -f docker-compose.ci.yml build
tools/production-image-check.sh
```

#### 2. Input Sanitization

Names and other plain text are validated, stored as typed and escaped by Angular when they are shown. `O'Brien` and `王小明` reach the API unchanged; a name containing markup is refused by the form, and one that comes from the API is shown as text and does not run ([user-form.save-path.spec.ts](src/app/presentation/features/users/user-form/user-form.save-path.spec.ts)).

Helpers in [SanitizationService](src/app/domain/services/sanitization.service.ts); the user form uses the text, email and URL ones, the others are there for your own features:

- **Text Cleaning**: Removes control characters and outer spaces, nothing else
- **HTML Sanitization**: Removes `<script>`, `<iframe>`, event handlers
- **URL Sanitization**: Marks `javascript:` URLs as `unsafe:`
- **Email Validation**: Same rule as the form validator; trims and lowercases
- **Filename Sanitization**: Removes path separators and leading dots (`../../../etc/passwd` becomes `etcpasswd`)
- **SQL Injection Prevention**: Removes quotes, semicolons, SQL comments
- **XSS Detection**: Pattern-based XSS detection with validation

**Example Usage**:
```typescript
constructor(private sanitizationService: SanitizationService) {}

onInputChange(value: string): void {
  // Keep what was typed and tell the user when it is not acceptable
  this.nameSignal.set(value);
  this.nameErrorSignal.set(UserValidator.validateFirstName(value));
}

save(): void {
  const name = this.sanitizationService.sanitizeText(this.nameSignal());
  // ...
}
```

#### 3. HTTP Interceptors

- **Auth Interceptor**: Auto-injects Bearer tokens, skips public endpoints
- **Error Interceptor**: Centralized error handling, 401 auto-logout, analytics tracking
- **Retry Interceptor**: Repeats a GET after a network error or 502/503/504, up to 3 times with a pause of 1, 2 and 4 seconds; follows `Retry-After` up to 10 seconds, and repeats 429 only with that header. Writes are sent once

For detailed security documentation, see [SECURITY-IMPROVEMENTS.md](SECURITY-IMPROVEMENTS.md).

### Security Checklist

- ✅ CSP, clickjacking (`frame-ancestors`, `X-Frame-Options`) and MIME-sniffing headers sent by the production image
- ✅ Input validation in the user form ViewModel, output escaping by Angular templates
- ⚠️ HTTPS and HSTS: must be configured where you terminate TLS (not included)
- ⚠️ Tokens are kept in browser storage by `AuthService`; use HTTP-only cookies for production

---

## Performance

### Performance Optimizations

#### 1. Change Detection Strategy

The layout shell (header, sidebar, main layout) uses `ChangeDetectionStrategy.OnPush`; feature components use the default strategy.

#### 2. Lazy Loading

Route-based code splitting:

```typescript
{
  path: 'users',
  loadComponent: () => import('./features/users/user-list/user-list.component')
    .then(m => m.UserListComponent)
}
```

#### 3. 4-Layer Caching

- **Memory Cache**: ~1ms access time
- **LRU Cache**: ~2ms access time
- **IndexedDB**: ~10ms access time
- **API**: ~200ms+ access time

> The access times above are order-of-magnitude design targets, not measurements. No Lighthouse/Web Vitals numbers are published because none are measured in CI.

---

## Build & Deployment

### Build for Production

```bash
# Build with production configuration
npm run build
# or
ng build --configuration production
```

Build artifacts will be stored in the `dist/` directory.

### Build Optimization

The production build includes:

- **Ahead-of-Time (AOT) Compilation**: Faster rendering
- **Tree Shaking**: Remove unused code
- **Minification**: Reduce bundle size
- **Source Maps**: Optional (disable for production)
- **Service Worker**: Optional PWA support

### Build Output

```
dist/arcana-angular/
├── browser/
│   ├── index.html
│   ├── main-[hash].js         # Main application bundle
│   ├── polyfills-[hash].js    # Browser polyfills
│   ├── styles-[hash].css      # Compiled styles
│   └── assets/                # Static assets
└── server/                    # SSR files (if enabled)
```

### Deployment

#### Deploy to Netlify

```bash
npm run build
# Upload dist/arcana-angular/browser/ to Netlify
```

#### Deploy to Vercel

```bash
npm run build
vercel --prod
```

#### Deploy to Firebase Hosting

```bash
npm run build
firebase deploy --only hosting
```

### Environment Variables

For production deployments, configure environment-specific settings:

```typescript
// src/environments/environment.prod.ts
export const environment = {
  production: true,
  apiUrl: 'https://api.production.com',
  enableAnalytics: true,
};
```

---

## Contributing

We welcome contributions! Please follow these guidelines:

### Development Process

1. **Fork the repository**
2. **Create feature branch** (`git checkout -b feature/amazing-feature`)
3. **Follow architecture patterns** (Clean Architecture, MVVM)
4. **Write tests** (maintain or increase coverage)
5. **Follow coding standards** (TypeScript strict mode, no `any`)
6. **Commit changes** (`git commit -m 'Add amazing feature'`)
7. **Push to branch** (`git push origin feature/amazing-feature`)
8. **Open Pull Request**

### Code Review Checklist

- [ ] Follows Clean Architecture layer separation
- [ ] Uses Input/Output/Effect pattern for ViewModels
- [ ] Components use OnPush change detection
- [ ] All user inputs are validated, stored as typed and escaped on display
- [ ] Tests written and passing (coverage ≥ 80%)
- [ ] No TypeScript `any` types
- [ ] Translation keys added for user-facing text
- [ ] Documentation updated
- [ ] Build passes without warnings

### Commit Message Guidelines

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add user profile feature
fix: resolve IndexedDB key path error
docs: update architecture diagram
test: add sanitization service tests
refactor: extract common ViewModel logic
```

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## Additional Resources

### Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) - Detailed architecture documentation
- [SECURITY-IMPROVEMENTS.md](SECURITY-IMPROVEMENTS.md) - Security features and implementation
- [Angular Documentation](https://angular.dev) - Official Angular docs
- [RxJS Documentation](https://rxjs.dev) - RxJS operators and patterns

### Related Projects

- [Angular CLI](https://github.com/angular/angular-cli) - Project scaffolding
- [Dexie.js](https://dexie.org) - IndexedDB wrapper
- [Dexie.js](https://dexie.org) - IndexedDB wrapper

### Support

For questions or issues, please:
- Open an issue on GitHub
- Check existing documentation
- Review architecture patterns in ARCHITECTURE.md

---

<div align="center">

**Built with ❤️ using Angular 22 and TypeScript**

[⬆ Back to Top](#arcana-angular---enterprise-angular-application)

</div>

## Deployment Guide

This section explains how to deploy the Arcana Angular application to a production environment, covering three common deployment methods.

### Building the Application

All deployment methods require running a production build first:

```bash
npm run build
```

The build output is located in the `dist/arcana-angular/browser/` directory.

---

### Standalone (Nginx)

**Steps:**

```bash
# 1. Build the application
npm run build

# 2. Copy files to the web root
sudo cp -r dist/arcana-angular/browser/* /var/www/arcana-angular/
```

**Nginx configuration:** use [deployment/nginx/default.conf](deployment/nginx/default.conf), the same file the production image uses. It covers SPA routing, asset caching and the security headers. Copy it, then set `listen`, `server_name` and `root` (`/var/www/arcana-angular`) for your host, and replace the `/api/` block with a `proxy_pass` to your backend.

```bash
sudo cp deployment/nginx/default.conf /etc/nginx/sites-available/arcana-angular
```

```bash
# Enable the site configuration
sudo ln -s /etc/nginx/sites-available/arcana-angular /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

### Docker

[Dockerfile.ci](Dockerfile.ci) builds the app and serves it with [deployment/nginx/default.conf](deployment/nginx/default.conf) on port 8080 as a non-root user. The image contains no backend and answers `/api/` with 404: route `/api` to your backend in front of it (ingress or gateway), or put a `proxy_pass` in the config.

**Build and run:**

```bash
# Build the image
docker build -f Dockerfile.ci -t arcana-angular:latest .

# Run the container
docker run -d -p 8080:8080 --name arcana-angular arcana-angular:latest

# Open in browser: http://localhost:8080
```

**Docker Compose** (save this as `docker-compose.yml`; the repository has none):

```yaml
services:
  arcana-angular:
    build:
      context: .
      dockerfile: Dockerfile.ci
    image: arcana-angular:latest
    container_name: arcana-angular
    ports:
      - "8080:8080"
    restart: unless-stopped
```

```bash
# Start services (after `docker rm -f arcana-angular`, if you ran the container above)
docker compose up -d

# View logs
docker compose logs -f

# Stop services
docker compose down
```

---

### Kubernetes

Create the following YAML file (`k8s-arcana-angular.yaml`):

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: arcana-angular
  labels:
    app: arcana-angular
spec:
  replicas: 3
  selector:
    matchLabels:
      app: arcana-angular
  template:
    metadata:
      labels:
        app: arcana-angular
    spec:
      containers:
        - name: arcana-angular
          image: arcana-angular:latest
          ports:
            - containerPort: 8080
          resources:
            requests:
              memory: "64Mi"
              cpu: "50m"
            limits:
              memory: "128Mi"
              cpu: "200m"
          readinessProbe:
            httpGet:
              path: /
              port: 8080
            initialDelaySeconds: 5
            periodSeconds: 10

---
apiVersion: v1
kind: Service
metadata:
  name: arcana-angular-service
spec:
  selector:
    app: arcana-angular
  ports:
    - protocol: TCP
      port: 80
      targetPort: 8080
  type: LoadBalancer
```

**Deploy commands:**

```bash
# Apply configuration
kubectl apply -f k8s-arcana-angular.yaml

# Check deployment status
kubectl get deployments
kubectl get pods
kubectl get services

# View Pod logs
kubectl logs -l app=arcana-angular

# Update image version
kubectl set image deployment/arcana-angular \
  arcana-angular=arcana-angular:v2.0.0

# Delete deployment
kubectl delete -f k8s-arcana-angular.yaml
```

---
