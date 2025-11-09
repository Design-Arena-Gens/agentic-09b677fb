import { NextRequest, NextResponse } from "next/server";
import { getWorkflowExecutions } from "@/lib/n8n";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const url = new URL(request.url);
    const limitParam = url.searchParams.get("limit");
    const limit = limitParam ? Number.parseInt(limitParam, 10) : 10;
    const executions = await getWorkflowExecutions(id, Number.isNaN(limit) ? 10 : limit);
    return NextResponse.json({ executions });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to reach n8n API.";
    return NextResponse.json(
      { error: message ?? "Failed to load executions." },
      { status: 500 }
    );
  }
}
