import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

export async function PATCH(request: Request) {
  const token = process.env.NOTION_API_KEY;
  if (!token) return NextResponse.json({ error: "Notion connection is not configured." }, { status: 500 });

  try {
    const input = await request.json() as { recordId?: string; agentId?: string; entity?: "property" | "lead" | "viewing" };
    if (!input.recordId || !["property", "lead", "viewing"].includes(input.entity ?? "")) {
      return NextResponse.json({ error: "A record, entity type and agent assignment are required." }, { status: 400 });
    }

    const databaseId = input.entity === "property" ? process.env.NOTION_PROPERTIES_DB_ID : input.entity === "viewing" ? process.env.NOTION_VIEWINGS_DB_ID : process.env.NOTION_LEADS_DB_ID;
    if (!databaseId) return NextResponse.json({ error: "The selected Notion database is not configured." }, { status: 500 });

    const headers = { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
    const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, { headers, cache: "no-store" });
    if (!dbResponse.ok) return NextResponse.json({ error: "Could not read the Notion database schema." }, { status: 502 });
    const database = await dbResponse.json();
    const schema = (database.properties ?? {}) as Record<string, { type: string }>;
    const relation = Object.entries(schema).find(([name, property]) =>
      ["assignedagent", "agent", "assignedto"].includes(normalize(name)) && property.type === "relation"
    );
    if (!relation) return NextResponse.json({ error: "Add an Agent relation property to this Notion database first." }, { status: 400 });

    const value = input.agentId ? { relation: [{ id: input.agentId }] } : { relation: [] };
    const update = await fetch(`https://api.notion.com/v1/pages/${input.recordId}`, {
      method: "PATCH", headers, body: JSON.stringify({ properties: { [relation[0]]: value } }), cache: "no-store"
    });
    const result = await update.json();
    if (!update.ok) {
      console.error("Notion agent assignment failed:", result);
      return NextResponse.json({ error: "Notion could not save this agent assignment. Check the relation between the databases." }, { status: 502 });
    }
    return NextResponse.json({ success: true, id: result.id, agentId: input.agentId ?? null });
  } catch (error) {
    console.error("Agent assignment failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to save the agent assignment." }, { status: 500 });
  }
}
