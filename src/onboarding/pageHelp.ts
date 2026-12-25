import { t } from '../i18n';

/** One short explanation per page, for "Explain this page" in the ? menu. */
export class PageHelp {
  private static readonly PAGES: [prefix: string, title: string, text: string][] = [
    ['/fleet', 'Fleet', 'The agents of the project with their production version and the figures of their latest gate. The agents that need you are at the top.'],
    ['/inbox', 'Inbox', 'What waits for you: a live agent that fails, a candidate to approve, a part that does not answer. An item goes away when it is done.'],
    ['/agents/', 'Agent', 'The release flow of one agent: register, version, gate, candidate, production. Run a gate on a version; a lead promotes a version with a PASS gate.'],
    ['/agents', 'Agents', 'The agents of the project. Open an agent to push a version and run its gate.'],
    ['/gates/', 'Gate run', 'The verdict of one gate. PASS needs the lower bound of the 95% interval over the threshold; with few items the interval is wide.'],
    ['/gates', 'Gate runs', 'Every gate of the project: by hand, from CI and from the nightly check. The bar shows the 95% interval and the red line the threshold.'],
    ['/datasets', 'Datasets', 'Golden sets and corpora. Each edit makes a new version with its own sha256, so a gate always names the exact data it used.'],
    ['/suites', 'Suites', 'The checks that a gate runs for each agent type, with their thresholds.'],
    ['/prompts', 'Prompts', 'Versioned prompt templates. A version shows the agent versions that use it.'],
    ['/studio', 'Workflow Studio', 'Connect data, models, labs and checks as nodes, then run the workflow. Save it to keep its versions and runs.'],
    ['/runs', 'Runs', 'The workflow runs of the project and the queue. Choose two runs to compare their settings and results.'],
    ['/labs', 'Labs', 'Each lab is a service of its own. Use it here, or add it to a workflow as a node.'],
    ['/observability', 'Observability', 'Every model call goes through the gateway. Latency, tokens, rejections and the queue.'],
    ['/projects', 'Projects', 'Your role in each project, its members and its model use today.'],
    ['/teams', 'Teams', 'Members of each team and their roles. A role gives the same rights in every project of the team.'],
    ['/operate/labs', 'Lab status', 'Which labs run. Gates and workflows that use a stopped lab end with an error.'],
    ['/access', 'People', 'API keys for CI and scripts. A key has a role and works only in its projects.'],
    ['/profile', 'My profile', 'Your name, your roles and your password.'],
    ['/providers', 'Providers', 'The model providers of the gateway, their keys and prices, and the projects that may use them.'],
    ['/checks', 'System', 'The nightly check of the live versions, the run limits and the state of each service.'],
    ['/settings', 'Settings', 'Where each setting is, who may change it and when it takes effect.'],
    ['/try', 'Try models', 'One question to several models at the same time. Compare the answers and the time, then make an agent from the best one.'],
    ['/audit', 'Audit log', 'Who changed what, and when.'],
  ];

  static of(path: string): { title: string; text: string } | null {
    const found = PageHelp.PAGES.find(([prefix]) => path.startsWith(prefix));
    return found ? { title: t(found[1]), text: t(found[2]) } : null;
  }
}
