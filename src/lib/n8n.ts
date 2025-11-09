import "server-only";

import { headers } from "next/headers";
import type { N8nExecution, N8nWorkflowSummary } from "@/types/n8n";

const DEFAULT_TIMEOUT_MS = 20_000;

type RequestOptions = RequestInit & {
  searchParams?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
};

const getBaseUrl = () => {
  const base = process.env.N8N_BASE_URL;
  if (!base) {
    throw new Error(
      "N8N_BASE_URL is not set. Please configure it in your environment."
    );
  }

  return base.replace(/\/+$/, "");
};

const getApiKey = () => {
  const token = process.env.N8N_API_KEY;
  if (!token) {
    throw new Error(
      "N8N_API_KEY is not set. Please configure it in your environment."
    );
  }

  return token;
};

const buildUrl = (path: string, searchParams?: RequestOptions["searchParams"]) => {
  const base = getBaseUrl();
  const url = new URL(path.replace(/^\//, ""), `${base}/`);
  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => {
      if (value === undefined) return;
      url.searchParams.set(key, String(value));
    });
  }

  return url;
};

const buildHeaders = () => {
  const apiKey = getApiKey();
  const headerBag = new Headers();
  headerBag.set("Content-Type", "application/json");
  headerBag.set("X-N8N-API-KEY", apiKey);

  return headerBag;
};

const abortableTimeout = (timeoutMs: number) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return { controller, timeout };
};

export async function n8nFetch<T>(
  path: string,
  { searchParams, timeoutMs = DEFAULT_TIMEOUT_MS, ...init }: RequestOptions = {}
): Promise<T> {
  const url = buildUrl(path, searchParams);
  const { controller, timeout } = abortableTimeout(timeoutMs);
  const mergedHeaders = buildHeaders();

  if (init.headers) {
    const incomingHeaders = new Headers(init.headers as HeadersInit);
    incomingHeaders.forEach((value, key) => mergedHeaders.set(key, value));
  }

  const requestHeaders = headers() as unknown;
  type HeaderLike = { get(name: string): string | null };
  if (requestHeaders && typeof (requestHeaders as Promise<HeaderLike>).then === "function") {
    try {
      const resolved = await (requestHeaders as Promise<HeaderLike>);
      const requestId = resolved.get("x-request-id");
      if (requestId) mergedHeaders.set("x-request-id", requestId);
    } catch {
      // ignore resolution errors
    }
  } else if (
    requestHeaders &&
    typeof (requestHeaders as HeaderLike | undefined)?.get === "function"
  ) {
    const resolved = requestHeaders as HeaderLike;
    const requestId = resolved.get("x-request-id");
    if (requestId) mergedHeaders.set("x-request-id", requestId);
  }

  try {
    const response = await fetch(url, {
      ...init,
      headers: mergedHeaders,
      signal: controller.signal,
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(
        `n8n request failed with ${response.status} ${response.statusText}: ${message}`
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

const normaliseCollection = <T>(payload: unknown): T[] => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload as T[];
  if (typeof payload === "object" && "data" in (payload as Record<string, unknown>)) {
    const data = (payload as Record<string, unknown>).data;
    if (Array.isArray(data)) {
      return data as T[];
    }
  }

  return [];
};

export async function listWorkflows(): Promise<N8nWorkflowSummary[]> {
  const data = await n8nFetch<unknown>("/rest/workflows");
  return normaliseCollection<N8nWorkflowSummary>(data);
}

export async function getWorkflowExecutions(
  workflowId: string,
  limit = 10
): Promise<N8nExecution[]> {
  const data = await n8nFetch<unknown>("/rest/executions", {
    searchParams: { workflowId, limit },
  });
  return normaliseCollection<N8nExecution>(data);
}

export async function runWorkflow(
  workflowId: string,
  payload: Record<string, unknown>
): Promise<{ executionId?: string; startedAt?: string }> {
  try {
    return await n8nFetch<{ executionId?: string; startedAt?: string }>(
      `/rest/workflows/${workflowId}/run`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/404/.test(message)) {
      throw error;
    }

    return await n8nFetch<{ executionId?: string; startedAt?: string }>(
      `/rest/workflows/run`,
      {
        method: "POST",
        body: JSON.stringify({ workflowId, ...payload }),
      }
    );
  }
}
