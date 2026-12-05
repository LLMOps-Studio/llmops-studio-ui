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
export type GateSummary = Schemas['GateSummary'];
export type RateSummary = Schemas['RateSummary'];
export type CheckSummary = Schemas['CheckSummary'];
export type FleetEntry = Schemas['FleetEntry'];
export type SuiteDetail = Schemas['SuiteDetail'];
export type SystemStatus = Schemas['SystemStatus'];
export type NodeDescription = Schemas['NodeDescription'];
export type PortSpec = Schemas['Port'];
export type Workflow = Schemas['Workflow'];
export type ValidationIssue = Schemas['ValidationIssue'];
export type ValidationResult = Schemas['ValidationResult'];
