# Changelog

## 1.1.0

Version 1.0.1 has no release of its own: its changes are part of 1.1.0.

### Added
- **Try models** (`/try`): one question to up to four models, side by side. Choose the best answer and make an agent with it. It finds an Ollama on this computer.
- **Providers**: enter a provider key, add provider models, choose the egress mode and use your own Ollama. No restart is necessary.
- **Judge**: choose a model that reads the answers. You judge some answers first; the page shows if the judge agrees with you.
- **Own check service**: add the address of your program and test it. The secret shows one time.
- **Own gates** on the Suites page: change the limits, see what changes on the last versions, propose, publish.
- **Continue** for a stopped gate, and NO ANSWER when the model does not answer for 2 minutes.
- **Messages** on the Teams page: one channel for each team, and the choice of each project.
- **Labs**: always on, when needed, or off, with the memory of each lab.
- **Settings** (`/settings`): what works at once and where to change it, the limits of runs and the hour of the morning message. The hour of the nightly check is on the Checks page.
- **Input and output** of a node in Workflow Studio: double click a node after a run.
- **Archive** for agents, datasets, corpora, prompts, workflows and teams. The Projects page brings them back.
- Comments: edit, delete, "needs an answer" and "solved". A question shows in the inbox. Ctrl+Enter sends.
- **Pause** and **Resume** for a run or a gate. The same run goes on with the answers it has.
- Workflow Studio: Run, Pause, Resume and Stop are always in the state line. **Edit and run** opens the graph of an old run as a new workflow.
- **Continue in a new run** for a stopped run in Workflow Studio.
- The inbox shows a newer version that failed its gate.
- Each model has a coloured sign: green for this computer, blue for your Ollama on another computer, violet for a cloud provider. The model lists have a group for each.
- Providers: a window with a list chooses the projects that may use a provider. Before, it was a text with commas.
- The top bar and the pages that start a model show the tokens or requests that the project may still use today.
- The audit log has filters for the person, the action and the days.
- **My profile** (`/profile`): your name, your roles and your password.
- **Password link**: an admin sends a link and the user sets the password (`/password/{token}`). The old password works until then. The user sees who made the link and can cancel it. A new user starts in the same way. An admin can sign a user out everywhere.
- Comments on a gate run.
- Models of a server without a key (vLLM, LM Studio). A server on this computer has the green sign.
- Edit an agent (owner, contact, description), a team name and descriptions. Give or take admin rights. Delete a trace file. Switch the nightly check off.
- A page that breaks shows a message and keeps the menu.
- The demo answers with sample data for what needs a server.

### Changed
- An admin does not type passwords any more.
- A live version without a new check is blue (NOT CHECKED) and shows when it last passed. A failed check stays red.
- The light theme: soft green cards on a quieter ground, with no white areas.
- The Operate menu has four entries; the tabs of the page have the rest.

### Fixed
- The list of runs shows every run after a run in Workflow Studio, and follows a run until it ends.
- The first page after the sign-in keeps what you type while the projects load.
- When the last project of a user does not exist any more, the app opens the personal project.
- File upload: the field shows the chosen file, takes a dropped file, and the page says when the upload is done. After an upload, the field is empty again.
- The window "New project" closes when the project is made.
- A long project name does not push the end of the top bar off the page.

### Security
- Security headers (Content-Security-Policy and others). The build takes the exact packages of `package-lock.json`.


## 1.0.1 (part of 1.1.0)

### Added
- **Stop** for a running or queued gate or workflow run, and the state STOPPED. An earlier verdict of the version stays.
- **Roll back to this version** on a version that was in production before. It needs a note.
- Team rule "A roll back needs a gate" on the Teams page, for the team lead. A new team can get its lead at once.
- Access page: deactivate or activate a user, set a new password for a user, change your own password, find a user.
- Pages and a search box on the Fleet, Agents and Gate runs pages. Pages on the Runs page. A verdict filter on the Gate runs page.
- **Inbox** (`/inbox`, with a number in the top bar): what waits for you in the project. A live agent that fails its gate, a candidate to approve, a live agent without a clear gate, a lab or gateway that does not answer. An item goes away when it is done.
- **Change the model** on the agent page: a copy of the live version with another model, a gate against the live version, then one click to make it live and one click to go back. Each model shows if it is local or from a provider.
- Workflow Studio: the reason of a refused connection and a button that puts the missing node between, the nodes that fit after the selected one, connections to nodes that are on the canvas already, **Start with a gate**, **Align**, selection with a box, and what goes in and out of each node.
- A gate page shows the four steps of the gate (rows, answers, checks, verdict) and where it is.
- Workflow Studio: a preview of each node before you add it, and three ways to start (an agent, a gate, an empty canvas).
- **Restore** on the YAML and JSON inputs: it puts the first text back.
- The Lab status page (`/operate/labs`): which labs answer, and the command that starts a lab.
- The demo plays four recorded runs from the first click to the verdict. Each sample gate opens as a graph in Workflow Studio.

### Changed
- The agent page has tabs (Overview, Versions, Gates, Datasets, Settings, Comments), a version picker and a line with the state of the version and its next step. The tab is in the address.
- Fleet is a table, with the agents that need a person at the top.
- The Suites page is now **Gate catalog**: a picture of each check, what it reads, when it passes and fails, the order of a gate and how to add a suite.
- The Teams page shows one team at a time, with tabs for members, projects, invite links and rules, and a table of what each role may do.
- The documentation has folders and pages with examples to try.
- Each page has the same parts: the path, the title, a line with the state and the next step, then tables.
- The Access page is now **People**. The Operate, Data and lab pages have tabs.
- The labs show the input on the left and the result on the right. The menu opens a lab directly.
- The light theme has a light green background, not white.

### Fixed
- Workflow Studio: an input that takes more than one connection (the rates of a gate node) accepts the second one.
- The Gate runs page showed only the newest 100 gates and the Runs page only the newest 200 runs.
- Workflow Studio: the steps Try and Live show the real state. Before, they were always open.
- Workflow Studio: a run or a version that does not exist shows an error, not an empty canvas.

## 1.0.0 (2026-12-22)

### Changed
- Renamed to Evenbeam: the repository and the npm package are `evenbeam-ui` (was `llmops-studio-ui`). The Evenbeam mark and favicon replace the old icon. Browser storage keys start with `evenbeam.` (was `llmops.`), so the saved project choice and the studio draft start again one time.
- Under 1280 px the menu groups go into a menu button. Wide forms use two columns on narrow screens.
- The sign-in page tells a person without an account to ask the team lead for an invite link.

### Added
- New design: a top bar with menu groups, dark theme (default) and light theme, an animated sign-in page, card layouts, a ? help button for each page and ? icons on the terms.
- Turkish text. The EN / TR button changes the language; the browser language sets the first one.
- A demo with sample data on GitHub Pages (`VITE_DEMO=1`). The sign-in page of the demo has an **Open the demo** button.
- Invite links on the Teams page and the sign-up page `/join/<token>`.

### Removed
- The unused `axios` dependency.

## 0.4.0 (Stage 4: fleet, run queue and project quotas)

### Added
- Gate runs page: the **Nightly** tab with the affected versions, the checks and their reports. An admin can start a check.
- Gate page: the trigger (`manual`, `ci`, `nightly`) and the changed inputs. A waiting gate shows its place in the queue.
- Runs page: the queue card and the place of each queued run.
- Projects page: the model-use panel (requests and tokens today, daily limits). An admin edits the limits.
- Fleet page: filters for project, agent type and verdict, and pages.
- Gate settings: "Official, else latest" uses the dataset by name.
- Playwright: `e2e/stage4.spec.ts` (S10, S15-3, S16, queue, quota).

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
