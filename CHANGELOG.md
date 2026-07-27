# Changelog

All notable changes to **AI Context Optimizer** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Planned
- Automatic workspace indexing on file save with debounced incremental updates
- Incremental dependency graph updates (changed nodes only)
- Direct GitHub Copilot integration via the VS Code Language Model API
- One-click AI workflow: index → pipeline → generate → submit to Copilot
- Marketplace onboarding improvements and guided first-run experience
- Performance optimization for very large monorepos

---

## [1.0.0] — 2026-07-08

Initial public release of AI Context Optimizer.

### Added

#### Semantic Workspace Index
- Full workspace file discovery with language-aware parsing
- Extraction of classes, interfaces, methods, functions, enumerations, imports, and symbols
- Automatic exclusion of `node_modules`, compiled output, lock files, and binary assets
- Token footprint estimation per indexed file

#### Dependency Graph Engine
- Directed dependency graph construction from the semantic index
- **Dependency Query Service** — traverse forward and reverse dependency chains
- **Graph Statistics** — node count, edge count, average connectivity, top-connected nodes
- **Cycle Detection** — identifies circular dependency chains and reports affected nodes
- **Graph Depth Analysis** — computes maximum and average dependency tree depth

#### Candidate Generation Pipeline
- Multi-provider candidate generation engine
- **Relevance Scoring Engine** — composite score combining five independent signal types:
  - **Keyword Scoring** — TF-IDF–style keyword match against prompt terms
  - **Dependency Scoring** — boost for files connected to high-confidence candidates
  - **Symbol Scoring** — direct symbol name and class name match
  - **File Name Scoring** — file path and name alignment with prompt intent
  - **Configuration Scoring** — recognition of configuration and infrastructure files
- Candidate deduplication and confidence-weighted merge across providers

#### Intent Analysis Engine
- Rule-driven intent classification across ten primary intent categories (Bug Fix, Feature Development, Refactoring, Performance, Learning, Code Navigation, Testing, Security, Deployment, and General)
- **Technology Detection** — identifies frameworks and platforms mentioned in the prompt (TypeScript, Angular, React, SignalR, Kubernetes, and more)
- **Operation Detection** — extracts action verbs and operation types from the prompt text
- **Entity Extraction** — recognises class names, method names, and domain terms in the prompt
- **Synonym Expansion** — expands prompt terms using a configurable synonym dictionary
- **Confidence Calculation** — weighted scoring model with per-rule contribution tracking
- Configurable rule engine via `resources/intent-rules.json`

#### Explainability Engine
- Per-file human-readable justifications for every candidate included in the context package
- **Intent Explainability** — explains which intent signals matched the file
- **Dependency Explainability** — explains dependency chain relationships
- **Symbol Explainability** — explains symbol name and type matches
- **Configuration Explainability** — explains why configuration files were selected
- Confidence scores and evidence strings for each explanation item

#### Smart Context Generation
- Token-optimised file content summarisation before context assembly
- **Summary Generation** — produces a compact, high-signal summary of each file
- **Method Selection** — includes the most relevant method signatures and bodies
- **Dependency Selection** — inlines the most relevant import and dependency declarations
- **Namespace Generation** — reconstructs namespace and module context
- **Configuration Context** — preserves key configuration values with explanatory annotations
- Typical token reduction of 30–70% versus raw file content

#### Context Assembly Engine
- Budget-aware assembly of the final context package from ranked, smart-contextualised files
- **Token Budget Management** — hard enforcement of configurable token limit; tracks usage percentage
- Deduplication of overlapping content across primary and supporting sections
- Multi-factor context quality scoring
- **Context Exporters**:
  - **Markdown Export** — structured Markdown suitable for pasting into any AI assistant
  - **JSON Export** — machine-readable structured prompt with all metadata fields

#### Pipeline Validation
- Six independent validators covering every major pipeline stage
- **Health Scoring** — overall pipeline health score (0–100) with label: Excellent / Good / Fair / Poor / Critical
- **Recommendations** — per-issue actionable improvement suggestions prioritised by severity
- **Performance Metrics** — per-stage execution timing, cache hit tracking, and total pipeline duration

#### Copilot Prompt Generator
- Seven production-ready prompt styles:
  - **Balanced** — all sections at moderate depth; suitable for general-purpose tasks
  - **Minimal** — compact output with top files and task description only
  - **Detailed** — full context with all files, explainability, and smart context
  - **Architecture Review** — emphasises dependencies, interfaces, and structural patterns
  - **Code Review** — focuses on correctness, patterns, and best practices
  - **Debug** — includes full pipeline validation data alongside context
  - **Bug Fix** — focuses on error paths, callers, and directly affected files
- Export formats: **Plain Text**, **JSON**, **Markdown**

#### Dashboard
- Live webview dashboard with real-time pipeline visibility
- **Semantic Index View** — file count, language breakdown, symbol totals, last-build timestamp
- **Dependency Graph View** — graph statistics, top-connected nodes, cycle report
- **Pipeline View** — full execution summary with per-stage timing and candidate metrics
- **Smart Context View** — token reduction summary and per-file smart context quality
- **Explainability View** — sortable per-file justification table with confidence scores
- **Copilot Integration View** — generated prompt history with quality scores and export controls

#### Security
- **Sensitive Data Scanner** — detects API keys, OAuth tokens, passwords, database connection strings, private keys, and other secret patterns using a library of high-precision detection rules. Reports line numbers, severity levels, and masking suggestions.
- **Clipboard Safety** — scanner runs a final check before writing to the clipboard; warns if any sensitive patterns remain in the output
- All processing is strictly local — no source code, file contents, or prompt data is ever transmitted to an external server

#### Prompt Quality Analyzer
- Before-and-after quality scoring for every prompt optimization
- Scores clarity, structure, specificity, and context richness
- Surfaces actionable suggestions to improve low-scoring prompts

#### Prompt History
- Persistent cross-session history of all optimizations and generated prompts
- Browse, compare, and replay past prompts via the dashboard
- Quality score trend tracking across history entries
- Configurable via `aiContextOptimizer.enablePromptHistory`

#### Production Hardening
- Comprehensive resource cleanup on extension deactivation
- Cache invalidation and eviction strategy improvements
- Workspace exclusion rules for all common build output, package, and VCS directories
- Regression protection: 206 automated tests covering all pipeline stages

#### Automated Testing
- **206 automated tests** across unit, integration, and regression suites
- Unit tests for every service and pipeline stage
- **Regression suite** verifying all RC2.1 bug fixes remain stable
- **Integration tests** running the full pipeline against the live workspace
- Coverage reporting via `npm run test:coverage`

### Fixed
- Pipeline timing: stage execution times now accurately reflect wall-clock duration rather than CPU time
- Intent classification: "how-to" prompts no longer misclassify as Deployment intent due to keyword overlap
- Method detection: parser correctly identifies methods defined with arrow-function syntax
- Estimated token counts: corrected off-by-one in the token boundary calculation for multi-line strings
- Workspace exclusions: `EXCLUDE_GLOB` pattern corrected to `**/{excluded}/**` form so nested directories are properly filtered
- Pipeline health calculation: optional stages with null results no longer incorrectly reduce the health score below the threshold for Excellent
- Dashboard consistency: section counts now reflect included-only sections, matching the context assembler output
- Dependency statistics: `totalNodes` and `totalEdges` fields now correctly account for all graph mutations performed after initial construction

### Changed
- Architecture: all services use constructor injection with explicit interface contracts; no service locator anti-pattern
- Dependency injection: all pipeline stages accept interfaces, not concrete implementations, enabling full mock substitution in tests
- SOLID compliance: every service has a single, well-defined responsibility; cross-cutting concerns (logging, caching, timing) are handled by decorators
- Caching: all expensive computations (index build, graph construction, intent analysis, explainability) are cached by request hash
- Diagnostics: all services write structured log entries to the VS Code Output panel (AI Context Optimizer channel) for every significant operation
- Dashboard: webview state is now managed by a dedicated `DashboardState` model; all pipeline results are serialised before posting to the webview
- Pipeline validation: validators are registered explicitly, making the validator set deterministic and independently testable
- Security: sensitive data scanner is invoked at both the prompt optimization stage and the clipboard copy stage to close the gap between analysis and output

---

## [Links]

[Unreleased]: https://github.com/mukeshsinha/ai-context-optimizer/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/mukeshsinha/ai-context-optimizer/releases/tag/v1.0.0