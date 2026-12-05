import type { components } from './schema';

type Schemas = components['schemas'];

export type Me = Schemas['MeResponse'];
export type User = Schemas['UserRecord'];
export type Team = Schemas['TeamRecord'];
export type Role = Schemas['Role'];
export type Agent = Schemas['AgentRecord'];
export type AgentType = Schemas['AgentType'];
export type Version = Schemas['VersionRecord'];
export type Stage = Schemas['Stage'];
export type GateRun = Schemas['GateRunRecord'];
export type ApiKey = Schemas['ApiKeyRecord'];
export type ApiKeyCreated = Schemas['ApiKeyCreated'];
export type AuditEntry = Schemas['AuditEntry'];
export type Run = Schemas['RunRecord'];
export type NodeRun = Schemas['NodeRunRecord'];
