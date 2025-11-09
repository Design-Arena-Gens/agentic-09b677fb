export type N8nWorkflow = {
  id: string;
  name: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
  tags?: { id: string; name: string }[];
  nodes?: unknown[];
  connections?: Record<string, unknown>;
  settings?: Record<string, unknown>;
  staticData?: Record<string, unknown>;
  [key: string]: unknown;
};

export type N8nExecution = {
  id: string;
  finished: boolean;
  mode: string;
  status?: string;
  startedAt?: string;
  stoppedAt?: string;
  workflowId: string;
  waitTill?: string | null;
  retryOf?: string | null;
  lastNodeExecuted?: string | null;
  [key: string]: unknown;
};

export type N8nWorkflowSummary = Pick<
  N8nWorkflow,
  "id" | "name" | "active" | "createdAt" | "updatedAt" | "tags"
>;
