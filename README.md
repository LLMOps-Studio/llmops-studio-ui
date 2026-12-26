<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/evenbeam/evenbeam/main/docs/brand/evenbeam-logo-dark.svg">
    <img alt="Evenbeam" src="https://raw.githubusercontent.com/evenbeam/evenbeam/main/docs/brand/evenbeam-logo.svg" height="48">
  </picture>
</p>

# Evenbeam UI

> Part of **[Evenbeam](https://github.com/evenbeam/evenbeam)**: open-source platform to build, evaluate and safely ship LLM agents.

_Formerly LLMOps Studio._

**The web interface: the fleet of agent versions, release gates with their statistics, and a workflow canvas.**

> This README uses ASD-STE100 Simplified Technical English.

## Contents

- [Highlights](#highlights)
- [Pages](#pages)
- [Quick start](#quick-start)
- [API client](#api-client)
- [Workflow Studio](#workflow-studio)
- [Configuration](#configuration)
- [Tests](#tests)
- [End-to-end demo](#end-to-end-demo)
- [Demo on GitHub Pages](#demo-on-github-pages)
- [Languages](#languages)
- [Project structure](#project-structure)
- [Known limitations](#known-limitations)

## Highlights

| Area | Function |
|---|---|
| Fleet | A table of the agents with their state, the Wilson 95% interval and the latency of the latest gate. The agents that need a person are at the top. A search box, filters and pages of 25 for a large fleet. |
| Nightly check | The versions that the next check will run, with the changed inputs, and a report of each check: which gate ran and why. |
| Queue and quotas | A waiting run shows its place in the queue. A project shows its model use today against its daily limits; an admin sets the limits. |
| Release gates | Start a gate, follow its nodes live (SSE), read each check with its interval and threshold, download a Markdown report. |
| Promotion | Stage changes in the limits of the team role. The API refuses a promotion without a `PASS` gate. The agent page shows the next step of a version. |
| Inbox | What waits for you: a live agent that fails, a candidate to approve, a part that does not answer. The page calculates it from the state of the project, so an item goes away when it is done. |
| Change of model | A copy of the live version with another model, a gate against the live version, then live in one click and back in one click. |
| Workflow Studio | A canvas with a palette from the node catalog, typed ports, config forms from JSON Schema, live validation, runs with live status, and YAML import and export. |
| Labs | One frame for the five labs: the Studio node, the standalone mode, the API docs. Each lab does one job with a model from the gateway. |
| Help | A ? button in the top bar with help for the page (also the ? key), ? icons on the statistical terms, a getting-started checklist that ticks steps from real data, and documentation in folders with examples to try. |
| Access | Sign-in with a session cookie and CSRF protection. Sign-up with a team invite link. API keys. Users, teams and the audit log for admins. |
| Layout | A top bar with menu groups, dark theme (default) and light theme. Under 1280 px the menu groups go into a menu button. |
| Typed API | The client types come from the OpenAPI document of studio-core. |

## Pages

| Path | Page | Function |
|---|---|---|
| `/login`, `/join/{token}` | Sign in, sign up | Sign in with a username and a password. An invite link opens `/join/{token}`: pick a username and a password and join the team. |
| `/fleet` | Fleet | The state of each agent and the figures of its latest gate, the worst first. The home page. |
| `/inbox` | Inbox | What waits for you in the project. |
| `/agents`, `/agents/{project}/{agent}` | Agents | The agent list and a form to register an agent. An agent page has a version picker, the state and the next step of the version, and tabs (`?tab=`): the spec next to the production spec, the versions, the gates, the datasets, the settings and the comments. |
| `/agents/{project}/{agent}/model` | Change the model | Copy the live version with another model, run its gate, make it live or go back. |
| `/gates`, `/gates/{id}` | Gate runs | The newest gate runs. The **Nightly** tab (`/gates?tab=nightly`) shows the affected versions and the reports of the nightly checks; an admin can start a check. A gate page shows the verdict in words, the trigger, the changed inputs, the checks, the workflow nodes, the report and a re-run. A gate that waits shows its place in the queue. **Pause** holds a gate and **Resume** goes on with its answers. **Stop** ends it; an earlier verdict stays. |
| `/suites` | Gate catalog | The order of a gate and the checks of each suite: what a check asks, what it needs, when it fails and its limit. |
| `/datasets` | Datasets | The dataset files with item count, content hash and the suites that read them, and sample rows. |
| `/prompts` | Prompts | The prompts of the agent versions, with variables and the versions that use them. |
| `/studio` | Workflow Studio | The canvas. Run, Pause, Resume and Stop are in the state line. `/studio?run={id}` shows the graph of a run with its node status; **Edit and run** makes a new workflow from it. `/studio?add={node type}` adds a node. |
| `/projects` | Projects | The projects that you see, with your role. The model-use panel shows the requests and tokens of today against the daily limits. A team project has a members panel (the lead adds and removes members and changes roles) and an activity panel (who did what, with filters for user and kind). A project with no role for you shows its name only. |
| `/labs/{lab}` | Labs | The lab calls go through the studio (`/api/v1/labs/{lab}`), which checks your role in the selected project. RAG (upload, grid, trade-off), Prompt (sandbox, diff, leaderboard), Schema (schema builder, empty-input probe), Memory (chat, feedback, consistency), Review (findings by line, agent steps). |
| `/observability` | Observability | Gateway latency percentiles with n, overhead, rejections and queue wait, per key and model. |
| `/checks`, `/operate/labs`, `/providers`, `/access`, `/audit`, `/teams` | Operate | The nightly checks, the state of the labs, the providers, People (users and API keys, for all your projects or for one project with a role), the audit log with filters for person, action and days, teams and their invite links. An admin can switch the nightly check off. The Providers page also sets the projects that can use each provider. |
| `/profile` | My profile | Your name, your roles and your password. The password links that an admin made for you. |
| `/password/{token}` | Set a password | A link of an admin opens it. You set your own password. The old password works until you save. |
| `/help/{topic}` | Documentation | Folders with one page for each topic, with examples to try. |

The top bar shows the project, the gateway status and the egress mode.

## Quick start

The platform stack serves the UI on `http://localhost:5173`:

```bash
cd ../evenbeam-platform
make up
```

Development mode:

```bash
npm install
STUDIO_API_PROXY=http://localhost:8000 npm run dev   # http://localhost:3000
```

The dev server sends `/api` to studio-core, thus the session cookie stays on one origin. Start studio-core first. See the [studio README](https://github.com/evenbeam/evenbeam#quick-start).

| Command | Function |
|---|---|
| `npm run dev` | Dev server on port 3000. |
| `npm run build` | Production build to `dist/`. |
| `npm run lint` | Type check (`strict`). |
| `npm test` | Unit and component tests (Vitest). |
| `npm run e2e` | The demo flow in a browser (Playwright). |
| `npm run gen:api` | Generate `src/api/schema.d.ts` from `api/openapi.json`. |

## API client

`src/api/client.ts` makes one typed client with `openapi-fetch`. It sends the CSRF token on unsafe methods and changes an error status into an `ApiError`. `src/api/queries.ts` holds the TanStack Query hooks and their keys. Lists poll while a gate in them runs. `src/api/runEvents.ts` follows a run over SSE.

When the API of studio-core changes, update the types:

```bash
cd ../evenbeam && python -m evenbeam.openapi ../evenbeam-ui/api/openapi.json
cd ../evenbeam-ui && npm run gen:api
```

## Workflow Studio

- The palette comes from `GET /api/v1/nodes`. Click a node type or drag it to the canvas.
- A connection is possible only from an output to a free input of the same port type. The colour of a port shows its type. A refused connection shows the reason and, when one node type solves it, a button that puts it between.
- The canvas shows the nodes that fit after the selected node, and the nodes on the canvas that can take its output. A line that ends on the empty canvas shows the nodes that fit there.
- An empty canvas has three ways to start: an agent, a gate, or your own nodes. A node shows a preview before you add it.
- The steps at the top show how far the work is: agent, try, build, gate, live.
- **Start with a gate** puts the nodes of a gate on an empty canvas. **Align** puts the nodes in columns.
- Hold Shift and drag to select many nodes, or use the hand button. Move or delete them together.
- The inspector makes the config form from the JSON Schema of the node config: text, numbers, booleans, enums, lists (one item for each line) and JSON for other shapes.
- `POST /api/v1/workflows/validate` checks the graph 400 ms after each change. The issues show on their nodes.
- **Run** starts the workflow. The nodes show their status, and the log shows the events.
- **Export YAML** writes the file format of the `evenbeam` CLI. **Import YAML** reads it and puts the nodes in columns by their depth.
- The browser keeps the last workflow between visits.

## Configuration

| Variable | Where | Default | Function |
|---|---|---|---|
| `STUDIO_API_PROXY` | dev server | `http://localhost:8000` | studio-core for `/api`. |
| `STUDIO_CORE_UPSTREAM` | container | `http://studio-core:8000` | studio-core for `/api` in nginx. |
| `RAG_LAB_URL`, `PROMPTOPS_LAB_URL`, `SCHEMA_LAB_URL`, `REVIEW_LAB_URL`, `MEMORY_LAB_URL` | container | `http://localhost:800x` | URLs of the lab services for the lab pages. |

In development, the `VITE_*_LAB_URL` variables in `.env` set the lab URLs.

## Tests

```bash
npm test
```

The tests use jsdom and a fetch stub (`src/test/render.tsx`). They need no backend.

## End-to-end demo

`e2e/demo.spec.ts` runs the demo script of [evenbeam-platform/docs/demo.md](https://github.com/evenbeam/evenbeam-platform/blob/main/docs/demo.md) in a browser:

1. Sign in as the admin; the getting-started list and the help page.
2. The team with its lead and viewer; register an agent and create a version.
3. One job in each lab: Prompt, Schema, Memory, Review, RAG.
4. The Datasets and Prompts pages.
5. As the lead: the `chat` gate of `refund-bot` v1 and v2, the workflow of the gate in the studio, and the promotion of each version. Only a version with a `PASS` goes to production.
6. As the viewer: the Observability page, and no action buttons.

`e2e/stage3.spec.ts` checks the team scenarios: project roles, a member with no project role, a viewer and the labs, a project of the same team, an admin override with a reason, a user who changes team, and provider access per project. Run it after `demo.spec.ts`. One scenario needs a real model.

`e2e/stage4.spec.ts` checks the nightly check, the run queue and the project quota: a new corpus version of one project runs the gate of that project only, a version with no changed input is skipped, the Nightly tab shows why a gate ran, and a project over its daily limit gets HTTP 429. Run it after `demo.spec.ts`. A new Ollama digest needs a new model download, so the unit tests of studio-core check it.

`e2e/v11.spec.ts` checks the changes that need no restart: a password link, a server that an admin adds, pause and resume of a gate, a gate of a project, the nightly switch, the archive and the filters of the audit log. Run it after `demo.spec.ts`.

The test needs the full stack with the demo data:

```bash
cd ../evenbeam-platform && make up && make demo
cd ../evenbeam-ui
npx playwright install chromium
E2E_BASE_URL=http://localhost:5173 E2E_REAL=1 \
  E2E_PASSWORD=$(sed -n 's/^STUDIO_ADMIN_PASSWORD=//p' ../evenbeam-platform/secrets/studio.env) \
  npm run e2e
```

| Variable | Default | Function |
|---|---|---|
| `E2E_BASE_URL` | `http://localhost:3000` | The UI. |
| `E2E_USERNAME`, `E2E_PASSWORD` | `admin`, none | A platform admin. Without a password, the test does not run. |
| `E2E_DEMO_PASSWORD` | `demo-password-1` | The password of the demo users (`lena`, `vic` and the team personas). |
| `E2E_MODEL` | `llama3.2:3b` | The model of the labs and of the new version. |
| `E2E_REAL` | none | `1`: the gate of v1 must `FAIL` and of v2 must `PASS`. Only a real llama3.2:3b gives these verdicts. |
| `E2E_GATE_TIMEOUT_S`, `E2E_LAB_TIMEOUT_S` | `600`, `300` | The longest time for one gate and for one lab call. |

## Demo on GitHub Pages

The workflow `.github/workflows/pages.yml` builds the UI with sample data and publishes it on GitHub Pages. The demo needs no server: `src/demo/DemoApi.ts` answers the API calls in the browser. Reads work. A change gets HTTP 403 with a short note. No model runs. The sign-in page has an **Open the demo** button: the demo needs no username or password.

To build the demo on your computer:

```bash
VITE_DEMO=1 npx vite build --base /evenbeam-ui/
npx vite preview --base /evenbeam-ui/
```

To publish it, set **Settings → Pages → Source** to **GitHub Actions** in the repository. Each push to `main` then updates the demo.

## Languages

The UI has English and Turkish text. The browser language sets the first language. The **EN / TR** button in the top bar and on the sign-in page changes it, and the page loads again.

The English text is the key: `t('Fleet')` shows the Turkish text from `src/i18n/tr.ts`, or the English text when the dictionary has no entry. Values go in order: `t('Edit {0}', name)`.

## Project structure

```
src/
├── agent/        # parts of the agent page: state line, next step, forms
├── api/          # typed client, query hooks, SSE run events
├── app/          # router, query client
├── auth/         # session hooks, Access (permissions from /me)
├── demo/         # sample data and the in-browser API of the Pages demo
├── i18n/         # I18n class, Turkish dictionary, EN / TR button
├── components/
│   ├── ui/       # Button, Card, Field, Table, Badge, Toast, states
│   └── release/  # interval bar, check table, KPI, rate cell
├── fleet/        # the state of an agent, the fleet table
├── gates/        # the four steps of a gate, the check texts
├── help/         # documentation topics and their examples
├── inbox/        # what waits for the user
├── labs/         # lab frame, lab API client, the five lab pages
├── onboarding/   # getting-started checklist, help icons, page help
├── layout/       # app shell, top bar, system status
├── lib/          # formatting, gate report
├── pages/        # one module for each route
├── studio/       # canvas: graph model, wiring rules, node card, palette, inspector, schema form
├── teams/        # the tabs of the Teams page
└── test/         # test helpers and fixtures
e2e/              # Playwright demo flow
api/openapi.json  # API document of studio-core
```

## Known limitations

- The "API docs" link of a lab page opens the lab at its own port. The lab calls of the page go through the studio.
- The workflow file has no node positions. An imported graph gets an automatic layout.
- The canvas keeps one draft, in the browser.

## License

Evenbeam is licensed under the Apache License 2.0. Versions released before 2026-12-21 were published under the MIT License. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
