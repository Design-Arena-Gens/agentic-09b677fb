import { NextResponse } from "next/server";
import { listWorkflows } from "@/lib/n8n";

export async function GET() {
  try {
    const workflows = await listWorkflows();
    return NextResponse.json({ workflows });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to reach n8n API.";
    return NextResponse.json(
      { error: message ?? "Failed to load workflows." },
      { status: 500 }
    );
  }
}
