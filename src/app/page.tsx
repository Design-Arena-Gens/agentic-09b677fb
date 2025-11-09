/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useState } from "react";
import type { N8nExecution, N8nWorkflowSummary } from "@/types/n8n";

type ExecutionState =
  | { type: "idle" }
  | { type: "pending" }
  | { type: "success"; executionId?: string; startedAt?: string }
  | { type: "error"; message: string };

export default function Home() {
  const [workflows, setWorkflows] = useState<N8nWorkflowSummary[]>([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [executions, setExecutions] = useState<N8nExecution[]>([]);
  const [payloadInput, setPayloadInput] = useState<string>("{}");
  const [isLoadingWorkflows, setIsLoadingWorkflows] = useState<boolean>(false);
  const [isLoadingExecutions, setIsLoadingExecutions] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [executionState, setExecutionState] = useState<ExecutionState>({ type: "idle" });
  const [search, setSearch] = useState<string>("");

  useEffect(() => {
    const loadWorkflows = async () => {
      setIsLoadingWorkflows(true);
      setFetchError(null);
      try {
        const response = await fetch("/api/workflows");
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error ?? "Unable to load workflows.");
        }
        setWorkflows(data.workflows ?? []);
        if (data.workflows?.length && !selectedWorkflowId) {
          setSelectedWorkflowId(String(data.workflows[0].id));
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unexpected error loading workflows.";
        setFetchError(message);
      } finally {
        setIsLoadingWorkflows(false);
      }
    };

    loadWorkflows();
  }, [selectedWorkflowId]);

  const filteredWorkflows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return workflows;
    return workflows.filter((workflow) => {
      const tagNames = workflow.tags?.map((tag) => tag.name.toLowerCase()).join(" ") ?? "";
      return (
        workflow.name.toLowerCase().includes(term) ||
        workflow.id.toLowerCase().includes(term) ||
        tagNames.includes(term)
      );
    });
  }, [search, workflows]);

  const selectedWorkflow = useMemo(() => {
    return filteredWorkflows.find((workflow) => workflow.id === selectedWorkflowId) ?? null;
  }, [filteredWorkflows, selectedWorkflowId]);

  useEffect(() => {
    if (!selectedWorkflow) {
      setExecutions([]);
      return;
    }

    const loadExecutions = async () => {
      setIsLoadingExecutions(true);
      try {
        const response = await fetch(
          `/api/workflows/${encodeURIComponent(selectedWorkflow.id)}/executions?limit=20`
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error ?? "Unable to load executions.");
        }
        setExecutions(data.executions ?? []);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unexpected error loading executions.";
        setExecutions([
          {
            id: "error",
            finished: false,
            mode: "manual",
            status: "error",
            startedAt: new Date().toISOString(),
            stoppedAt: new Date().toISOString(),
            workflowId: selectedWorkflow.id,
            lastNodeExecuted: null,
            retryOf: null,
            waitTill: null,
            message,
          } as N8nExecution & { message: string },
        ]);
      } finally {
        setIsLoadingExecutions(false);
      }
    };

    loadExecutions();
  }, [selectedWorkflow]);

  const handleExecute = async () => {
    if (!selectedWorkflow) return;

    let payload: Record<string, unknown> = {};

    if (payloadInput.trim()) {
      try {
        payload = JSON.parse(payloadInput);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Invalid JSON payload.";
        setExecutionState({ type: "error", message: `Payload JSON error: ${message}` });
        return;
      }
    }

    setExecutionState({ type: "pending" });
    try {
      const response = await fetch(
        `/api/workflows/${encodeURIComponent(selectedWorkflow.id)}/run`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ payload }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Workflow execution failed.");
      }
      setExecutionState({
        type: "success",
        executionId: data.execution?.executionId,
        startedAt: data.execution?.startedAt,
      });

      setTimeout(() => {
        void (async () => {
          try {
            const execResponse = await fetch(
              `/api/workflows/${encodeURIComponent(selectedWorkflow.id)}/executions?limit=20`
            );
            const execData = await execResponse.json();
            if (execResponse.ok) {
              setExecutions(execData.executions ?? []);
            }
          } catch {
            // ignore refresh errors
          }
        })();
      }, 1500);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unexpected error running workflow.";
      setExecutionState({ type: "error", message });
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10 lg:flex-row">
        <aside className="w-full rounded-3xl border border-white/10 bg-white/5 backdrop-blur-sm lg:w-80">
          <div className="border-b border-white/10 p-6">
            <div className="mb-4 flex items-center gap-2 text-sm uppercase tracking-wide text-white/60">
              <img src="/n8n.svg" alt="n8n logo" className="h-5 w-5" />
              n8n Agent Console
            </div>
            <h1 className="text-2xl font-semibold">Workflow Navigator</h1>
            <p className="mt-2 text-sm text-white/60">
              Inspect, execute, and monitor your n8n automation workflows through a unified
              control surface.
            </p>
          </div>
          <div className="border-b border-white/10 p-6">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-white/60">
              Search
            </label>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter by name, ID, or tag"
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none focus:ring-2 focus:ring-white/30"
            />
          </div>
          <div className="overflow-hidden">
            <div className="max-h-[460px] space-y-2 overflow-y-auto p-4">
              {isLoadingWorkflows ? (
                <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/60">
                  Loading workflows…
                </p>
              ) : fetchError ? (
                <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
                  {fetchError}
                </p>
              ) : filteredWorkflows.length ? (
                filteredWorkflows.map((workflow) => {
                  const isSelected = workflow.id === selectedWorkflow?.id;
                  return (
                    <button
                      key={workflow.id}
                      type="button"
                      onClick={() => setSelectedWorkflowId(String(workflow.id))}
                      className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                        isSelected
                          ? "border-white/60 bg-white/15 shadow-lg shadow-white/10"
                          : "border-white/10 bg-white/5 hover:border-white/30 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold">{workflow.name}</p>
                        <span
                          className={`text-xs font-medium ${
                            workflow.active ? "text-emerald-300" : "text-white/50"
                          }`}
                        >
                          {workflow.active ? "Active" : "Draft"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-white/60">#{workflow.id}</p>
                      {workflow.tags?.length ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {workflow.tags.map((tag) => (
                            <span
                              key={tag.id ?? tag.name}
                              className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] uppercase tracking-widest text-white/60"
                            >
                              {tag.name}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </button>
                  );
                })
              ) : (
                <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/60">
                  No workflows found. Confirm that your n8n instance is reachable.
                </p>
              )}
            </div>
          </div>
        </aside>
        <main className="flex-1">
          {selectedWorkflow ? (
            <div className="space-y-8">
              <section className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
                <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="text-2xl font-semibold">{selectedWorkflow.name}</h2>
                    <p className="text-sm text-white/60">Workflow ID: {selectedWorkflow.id}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-4 py-1 text-xs font-semibold uppercase tracking-widest ${
                        selectedWorkflow.active
                          ? "bg-emerald-500/15 text-emerald-200"
                          : "bg-white/10 text-white/60"
                      }`}
                    >
                      {selectedWorkflow.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                </header>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-white/10 p-4">
                    <span className="text-xs uppercase tracking-widest text-white/50">
                      Created
                    </span>
                    <p className="mt-1 text-sm font-semibold">
                      {selectedWorkflow.createdAt
                        ? new Intl.DateTimeFormat("en", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(selectedWorkflow.createdAt))
                        : "Unknown"}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/10 p-4">
                    <span className="text-xs uppercase tracking-widest text-white/50">
                      Updated
                    </span>
                    <p className="mt-1 text-sm font-semibold">
                      {selectedWorkflow.updatedAt
                        ? new Intl.DateTimeFormat("en", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(selectedWorkflow.updatedAt))
                        : "Unknown"}
                    </p>
                  </div>
                </div>
              </section>

              <section className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
                <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div>
                      <h3 className="text-lg font-semibold">Manual Execution</h3>
                      <p className="text-xs text-white/60">
                        Provide optional JSON payload for the workflow&apos;s starting node.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPayloadInput("{}")}
                      className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/70 transition hover:border-white/40 hover:text-white"
                    >
                      Reset Body
                    </button>
                  </div>
                  <textarea
                    value={payloadInput}
                    onChange={(event) => setPayloadInput(event.target.value)}
                    spellCheck={false}
                    className="mt-4 h-48 w-full rounded-2xl border border-white/10 bg-black/60 px-4 py-3 font-mono text-sm text-emerald-100 focus:border-white/40 focus:outline-none focus:ring-2 focus:ring-white/30"
                  />
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleExecute}
                      disabled={executionState.type === "pending"}
                      className="rounded-full bg-emerald-500 px-5 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-500/60"
                    >
                      {executionState.type === "pending" ? "Running…" : "Execute Workflow"}
                    </button>
                    {executionState.type === "success" ? (
                      <p className="text-xs text-emerald-200">
                        Triggered execution{" "}
                        <span className="font-semibold">{executionState.executionId ?? "N/A"}</span>{" "}
                        at{" "}
                        {executionState.startedAt
                          ? new Intl.DateTimeFormat("en", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(new Date(executionState.startedAt))
                          : "pending"}
                      </p>
                    ) : null}
                    {executionState.type === "error" ? (
                      <p className="text-xs text-red-200">{executionState.message}</p>
                    ) : null}
                  </div>
                </div>

                <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
                  <div className="border-b border-white/10 pb-4">
                    <h3 className="text-lg font-semibold">Connection Status</h3>
                    <p className="text-xs text-white/60">
                      Configure `N8N_BASE_URL` and `N8N_API_KEY` in your environment to connect.
                    </p>
                  </div>
                  <ul className="mt-4 space-y-3 text-sm">
                    <li className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/10 px-4 py-2">
                      <span className="text-white/70">Base URL</span>
                      <span className="truncate font-mono text-xs text-white/60">
                        {process.env.NEXT_PUBLIC_N8N_BASE_URL ?? "server managed"}
                      </span>
                    </li>
                    <li className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/10 px-4 py-2">
                      <span className="text-white/70">API Key</span>
                      <span className="text-xs text-white/40">Stored securely on the server</span>
                    </li>
                    <li className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/10 px-4 py-2">
                      <span className="text-white/70">Workflow Count</span>
                      <span className="font-semibold">{workflows.length}</span>
                    </li>
                  </ul>
                </div>
              </section>

              <section className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
                <header className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <h3 className="text-lg font-semibold">Recent Executions</h3>
                    <p className="text-xs text-white/60">
                      Historical run metadata synced from n8n&apos;s execution log.
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/60">
                    {isLoadingExecutions ? "Refreshing…" : `${executions.length} entries`}
                  </span>
                </header>
                <div className="mt-4 overflow-hidden rounded-2xl border border-white/10">
                  <table className="min-w-full divide-y divide-white/10 text-left text-sm">
                    <thead className="bg-white/10 text-xs uppercase tracking-widest text-white/60">
                      <tr>
                        <th className="px-4 py-3">Execution</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Started</th>
                        <th className="px-4 py-3">Stopped</th>
                        <th className="px-4 py-3">Mode</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {executions.length ? (
                        executions.map((execution) => (
                          <tr key={execution.id} className="bg-white/5 hover:bg-white/10">
                            <td className="px-4 py-3 font-mono text-xs text-white/70">
                              {execution.id}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                  execution.status === "success" || execution.finished
                                    ? "bg-emerald-500/20 text-emerald-200"
                                    : execution.status === "error"
                                      ? "bg-red-500/20 text-red-200"
                                      : "bg-white/10 text-white/60"
                                }`}
                              >
                                {execution.status ?? (execution.finished ? "success" : "running")}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-white/70">
                              {execution.startedAt
                                ? new Intl.DateTimeFormat("en", {
                                    dateStyle: "short",
                                    timeStyle: "short",
                                  }).format(new Date(execution.startedAt))
                                : "—"}
                            </td>
                            <td className="px-4 py-3 text-xs text-white/70">
                              {execution.stoppedAt
                                ? new Intl.DateTimeFormat("en", {
                                    dateStyle: "short",
                                    timeStyle: "short",
                                  }).format(new Date(execution.stoppedAt))
                                : execution.waitTill
                                  ? `Waiting (${new Intl.DateTimeFormat("en", {
                                      timeStyle: "short",
                                      dateStyle: "short",
                                    }).format(new Date(execution.waitTill))})`
                                  : "—"}
                            </td>
                            <td className="px-4 py-3 text-xs capitalize text-white/70">
                              {execution.mode ?? "unknown"}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-4 py-12 text-center text-sm text-white/60"
                          >
                            No executions recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-10 text-center text-white/60">
              Select a workflow from the navigator to begin.
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
