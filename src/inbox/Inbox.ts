import type { FleetEntry, SystemStatus } from '../api/types';
import type { Access } from '../auth/access';
import { AgentRelease } from '../fleet/AgentRelease';
import { t } from '../i18n';

export interface InboxItem {
  key: string;
  kind: 'fails' | 'approve' | 'unchecked' | 'system';
  title: string;
  detail: string;
  to: string;
  action: string;
  /** The state in one word. */
  state: string;
  /** The version that the item is about; a system item has none. */
  version?: FleetEntry;
}

const ORDER: InboxItem['kind'][] = ['system', 'fails', 'approve', 'unchecked'];

/**
 * What waits for this user. It is computed from the state of the system, so
 * an item goes away when the thing is done; there is no read or unread.
 */
export class Inbox {
  /** Without an access: what waits for anyone of the team. */
  static of(fleet: FleetEntry[], system: SystemStatus | undefined, access: Access | null): InboxItem[] {
    const items = [...Inbox.ofSystem(system), ...AgentRelease.fromFleet(fleet).flatMap((agent) => Inbox.ofAgent(agent, access))];
    return items.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  }

  private static ofSystem(system: SystemStatus | undefined): InboxItem[] {
    if (!system) return [];
    const items: InboxItem[] = [];
    if (!system.gateway.reachable) {
      items.push({ key: 'gateway', kind: 'system', title: t('The gateway does not answer'), detail: t('No model answers, so gates and runs end with an error.'), to: '/observability', action: t('Look'), state: t('DOWN') });
    }
    for (const lab of system.labs ?? []) {
      if (lab.installed && !lab.healthy) {
        items.push({ key: `lab-${lab.name}`, kind: 'system', title: t('The {0} lab does not answer', lab.name), detail: t('Workflows and gates that use it end with an error.'), to: '/operate/labs', action: t('Look'), state: t('DOWN') });
      }
    }
    return items;
  }

  private static ofAgent(agent: AgentRelease, access: Access | null): InboxItem[] {
    const { head, candidate } = agent;
    const items: InboxItem[] = [];
    const page = `/agents/${head.project}/${head.agent}`;
    const can = (permission: string) => !access || access.canIn(permission, head.team, head.project);
    if (agent.state === 'fails' && head.gate && can('gate.run')) {
      items.push({ key: `${agent.key}-fails`, kind: 'fails', title: t('{0} is live and fails its gate', head.agent), detail: `${head.ref} · ${t('gate #')}${head.gate.id}`, to: `/gates/${head.gate.id}`, action: t('See why'), state: t('LIVE FAILS'), version: head });
    }
    if (agent.state === 'unchecked' && can('gate.run')) {
      items.push({
        key: `${agent.key}-unchecked`,
        kind: 'unchecked',
        title: t('{0} is live without a clear gate', head.agent),
        detail: head.gate ? t('Its last gate gave no answer.') : t('No gate ran on this version.'),
        to: head.gate ? `/gates/${head.gate.id}` : `${page}?v=${head.number}&tab=gates`,
        action: head.gate ? t('See why') : t('Run gate'),
        state: t('NOT CHECKED'),
        version: head,
      });
    }
    const waiting = candidate ?? (head.stage === 'candidate' ? head : undefined);
    if (waiting?.gate?.verdict === 'PASS' && can('version.promote')) {
      items.push({ key: `${agent.key}-approve`, kind: 'approve', title: t('{0} v{1} waits for your approval', waiting.agent, waiting.number), detail: t('Its gate passed. It is a candidate.'), to: `${page}?v=${waiting.number}`, action: t('Open'), state: t('TO APPROVE'), version: waiting });
    }
    return items;
  }
}
