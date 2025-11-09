import { NextRequest, NextResponse } from "next/server";
import { runWorkflow } from "@/lib/n8n";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const body = await request.json().catch(() => ({}));
    const payload =
      body && typeof body === "object" && !Array.isArray(body) && body.payload
        ? (body.payload as Record<string, unknown>)
        : {};
    const execution = await runWorkflow(id, payload);
    return NextResponse.json({ execution });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to reach n8n API.";
    return NextResponse.json(
      { error: message ?? "Failed to run workflow." },
      { status: 500 }
    );
  }
}
