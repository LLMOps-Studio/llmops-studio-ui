# Changelog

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
