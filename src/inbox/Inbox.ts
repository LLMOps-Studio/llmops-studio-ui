import type { FleetEntry, NoteRecord, OutboundHost, OwnSuite, SystemStatus } from '../api/types';
import type { Access } from '../auth/access';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';

export interface InboxItem {
  key: string;
  kind: 'fails' | 'rejected' | 'approve' | 'unchecked' | 'system' | 'question' | 'proposal' | 'address';
  title: string;
  detail: string;
  to: string;
  action: string;
  /** The state in one word. */
  state: string;
  /** The version that the item is about; a system item has none. */
  version?: FleetEntry;
}

/** What waits besides the versions: notes, own gates and addresses. */
export interface OpenThings {
  notes: NoteRecord[];
  suites: OwnSuite[];
  hosts: OutboundHost[];
  /** The team of a project, for the rights of the user. */
  teamOf: (project: string) => string | null;
}

const ORDER: InboxItem['kind'][] = ['system', 'fails', 'approve', 'unchecked', 'rejected', 'proposal', 'address', 'question'];

/**
 * What waits for this user. It is computed from the state of the system, so
 * an item goes away when the thing is done; there is no read or unread.
 */
export class Inbox {
  /** Without an access: what waits for anyone of the team. */
  static of(fleet: FleetEntry[], system: SystemStatus | undefined, access: Access | null, open?: OpenThings): InboxItem[] {
    const items = [...Inbox.ofSystem(system), ...(open ? Inbox.ofOpen(open, access) : []), ...AgentRelease.fromFleet(fleet).flatMap((agent) => Inbox.ofAgent(agent, access))];
    return items.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  }

  private static ofSystem(system: SystemStatus | undefined): InboxItem[] {
    if (!system) return [];
    const items: InboxItem[] = [];
    if (!system.gateway.reachable) {
      items.push({
        key: 'gateway',
        kind: 'system',
        title: t('The gateway does not answer'),
        detail: t('No model answers, so gates and runs end with an error.'),
        to: '/observability',
        action: t('Look'),
        state: t('DOWN'),
      });
    }
    for (const lab of system.labs ?? []) {
      if (lab.installed && !lab.healthy) {
        items.push({
          key: `lab-${lab.name}`,
          kind: 'system',
          title: t('The {0} lab does not answer', lab.name),
          detail: t('Workflows and gates that use it end with an error.'),
          to: '/operate/labs',
          action: t('Look'),
          state: t('DOWN'),
        });
      }
    }
    return items;
  }

  private static ofOpen(open: OpenThings, access: Access | null): InboxItem[] {
    const can = (permission: string, project: string) => !access || access.canIn(permission, open.teamOf(project), project);
    const hosts = open.hosts
      .filter((host) => host.state === 'asked')
      .map((host): InboxItem => ({
        key: `host-${host.host}`,
        kind: 'address',
        title: host.host,
        detail: t('{0} asks for this address: {1}', host.asked_by ?? t('a removed user'), host.purpose),
        to: '/providers',
        action: t('Decide'),
        state: t('ADDRESS ASKED'),
      }));
    const suites = open.suites
      .filter((suite) => suite.state === 'proposed' && can('agent.update', suite.project))
      .map((suite): InboxItem => ({
        key: `suite-${suite.project}/${suite.name}`,
        kind: 'proposal',
        title: suite.name,
        detail: t('{0} proposes this gate in {1}', suite.changed_by ?? t('a removed user'), suite.project),
        to: `/suites/${suite.project}/${suite.name}`,
        action: t('Review'),
        state: t('GATE PROPOSED'),
      }));
    const notes = open.notes
      .filter((note) => note.needs_answer && !note.solved_at && can('note.write', note.project))
      .map((note): InboxItem => ({
        key: `note-${note.id}`,
        kind: 'question',
        title: `${note.project}/${note.target}`,
        detail: `${note.author ?? t('a removed user')}: ${note.body.length > 120 ? `${note.body.slice(0, 120)}…` : note.body}`,
        to: Inbox.pageOf(note),
        action: t('Answer'),
        state: t('NEEDS AN ANSWER'),
      }));
    return [...hosts, ...suites, ...notes];
  }

  private static pageOf(note: NoteRecord): string {
    const [name, number] = note.target.split('@');
    if (note.target_kind === 'gate') return `/gates/${note.target}`;
    if (note.target_kind === 'suite') return `/suites/${note.project}/${note.target}`;
    if (note.target_kind === 'dataset_version') return '/datasets';
    return `/agents/${note.project}/${name}?tab=comments${number ? `&v=${number}` : ''}`;
  }

  private static ofAgent(agent: AgentRelease, access: Access | null): InboxItem[] {
    const { head, candidate } = agent;
    const items: InboxItem[] = [];
    const page = `/agents/${head.project}/${head.agent}`;
    const can = (permission: string) => !access || access.canIn(permission, head.team, head.project);
    if (agent.state === 'fails' && head.gate && can('gate.run')) {
      items.push({
        key: `${agent.key}-fails`,
        kind: 'fails',
        title: t('{0} is live and fails its gate', head.agent),
        detail: `${head.ref} · ${t('gate #')}${head.gate.id}`,
        to: `/gates/${head.gate.id}`,
        action: t('See why'),
        state: t('LIVE FAILS'),
        version: head,
      });
    }
    if (agent.state === 'unchecked' && can('gate.run')) {
      // An old PASS does not say why the agent is unchecked.
      const reason = head.gate && head.gate.verdict !== 'PASS' ? head.gate : null;
      items.push({
        key: `${agent.key}-unchecked`,
        kind: 'unchecked',
        title: t('{0} is live without a clear gate', head.agent),
        detail: agent.lastPassed ? t('Nobody knows if it still passes: {0}.', agent.lastPassed) : head.gate ? t('Its last gate gave no answer.') : t('No gate ran on this version.'),
        to: reason ? `/gates/${reason.id}` : `${page}?v=${head.number}&tab=gates`,
        action: reason ? t('See why') : t('Run gate'),
        state: t('NOT CHECKED'),
        version: head,
      });
    }
    const failed = agent.failedNewest;
    if (failed && can('version.create')) {
      items.push({
        key: `${agent.key}-rejected`,
        kind: 'rejected',
        title: t('{0} v{1} did not pass its gate', failed.agent, failed.number),
        detail: head.stage === 'production' ? t('v{0} stays live. Read why, then make a new version.', head.number) : t('Read why, then make a new version.'),
        to: `/gates/${failed.gate!.id}`,
        action: t('See why'),
        state: t('GATE FAILED'),
        version: failed,
      });
    }
    const waiting = candidate ?? (head.stage === 'candidate' ? head : undefined);
    if (waiting?.gate?.verdict === 'PASS' && can('version.promote')) {
      items.push({
        key: `${agent.key}-approve`,
        kind: 'approve',
        title: t('{0} v{1} waits for your approval', waiting.agent, waiting.number),
        detail: t('Its gate passed. It is a candidate.'),
        to: `${page}?v=${waiting.number}`,
        action: t('Open'),
        state: t('TO APPROVE'),
        version: waiting,
      });
    }
    return items;
  }
}
