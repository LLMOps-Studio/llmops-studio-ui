# Changelog

## 0.3.0 (Stage 3: teams, projects and project roles)

### Added
- Projects page: your role in each project, a members panel and an activity panel. A project with no role for you shows a message and cannot be selected.
- Access page: an API key for one project, with a role.
- Providers page: the projects that can use each provider.
- Datasets page: the official version of a golden set (badge, "Make official", "Clear").
- Agent page: notes on the agent and on the selected version.
- Gate settings: the margin vs production.
- Playwright: `e2e/stage3.spec.ts` (S3, S5, S8, S11, S12, S17, S19, S20).

### Changed
- The buttons and forms use the role in the project (`project_permissions` of `/me`).
- The lab pages call the labs through the studio, with the selected project.
- The project picker shows only the projects with a role. The model pickers show only the models that the project can use.

## 0.2.0 (Stage 2: one person, more projects and agents)

### Added
- Project picker in the header (search, All projects, New project). The URL holds `?project=`, so a reload or a shared link opens the same project.
- Projects page: list with counts, create, rename, archive.
- The forms show the project that they save to.
- Agent page: Datasets card (dataset versions of the gates, sha256, last verdict; a new golden set).
- Datasets page: Import traces (upload, map with a preview, review, accept).
- Teams page: a team with no lead shows "no lead".
- Playwright: `e2e/stage2.spec.ts` (N1 to N6) and `e2e/screenshots.spec.ts`.

### Fixed
- The gate settings, the corpus and the saved prompt of a version list only the items of the agent's project.

## 0.1.0 (Stage 1: one person, one agent)

### Added
- Datasets and corpora pages: upload, versions, row edit. Prompts page with versions and diff.
- Gate settings card; baseline choice; gate and run comparison; decision notes; export card.
- Studio: save and open workflows, versions, undo and redo, runs list.
- Providers page (admin). Speed and tokens on the gate page; tokens and cost in the run log.
- Labs that are not installed are hidden in the menu, Help and the Studio palette.
- The first sign-in in a browser opens How to use.
- Agent type `code`; labels for security recall and finding precision.
- Playwright: `e2e/acceptance.spec.ts` for the Stage 1 scenarios.

### Changed
- The hallucination rate is marked experimental.
