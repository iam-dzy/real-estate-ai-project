import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AgentInput = {
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  location?: string;
  availability?: string;
  specialization?: string;
};

type PropertySchema = {
  type: string;
  select?: { options?: Array<{ name: string }> };
  status?: { options?: Array<{ name: string }> };
};

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

export async function POST(request: Request) {
  const token = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_AGENTS_DB_ID;
  if (!token || !databaseId) {
    return NextResponse.json({ error: "Notion Agents database is not configured." }, { status: 500 });
  }

  try {
    const input = await request.json() as AgentInput;
    const name = String(input.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Agent name is required." }, { status: 400 });

    const headers = {
      Authorization: `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    };
    const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, { headers, cache: "no-store" });
    if (!dbResponse.ok) {
      console.error("Notion Agents schema lookup failed:", await dbResponse.text());
      return NextResponse.json({ error: "Could not read the Notion Agents database schema." }, { status: 502 });
    }

    const database = await dbResponse.json();
    const schema = (database.properties ?? {}) as Record<string, PropertySchema>;
    const properties: Record<string, unknown> = {};
    const titleEntry = Object.entries(schema).find(([, property]) => property.type === "title");
    if (!titleEntry) return NextResponse.json({ error: "The Agents database has no title property." }, { status: 500 });
    properties[titleEntry[0]] = { title: [{ text: { content: name } }] };

    const setText = (candidates: string[], value: string | undefined, type: "rich_text" | "email" | "phone_number") => {
      if (!value?.trim()) return;
      const entry = Object.entries(schema).find(([key, property]) => candidates.includes(normalize(key)) && property.type === type);
      if (!entry) return;
      properties[entry[0]] = type === "rich_text"
        ? { rich_text: [{ text: { content: value.trim() } }] }
        : { [type]: value.trim() };
    };

    setText(["email"], input.email, "email");
    setText(["phonenumber", "phone", "mobile"], input.phone, "phone_number");
    setText(["assignedlocations", "locations"], input.location, "rich_text");
    setText(["specialization"], input.specialization, "rich_text");
    setText(["notes"], input.role, "rich_text");

    const roleEntry = Object.entries(schema).find(([key, property]) => normalize(key) === "role" && property.type === "select");
    if (roleEntry && input.role) {
      const option = roleEntry[1].select?.options?.find(item => item.name.toLowerCase() === input.role!.toLowerCase());
      if (option) properties[roleEntry[0]] = { select: { name: option.name } };
    }

    const availabilityEntry = Object.entries(schema).find(([key, property]) => normalize(key) === "availability" && property.type === "select");
    if (availabilityEntry && input.availability) {
      const option = availabilityEntry[1].select?.options?.find(item => item.name.toLowerCase() === input.availability!.toLowerCase());
      if (option) properties[availabilityEntry[0]] = { select: { name: option.name } };
    }

    const activeEntry = Object.entries(schema).find(([key, property]) => normalize(key) === "active" && property.type === "checkbox");
    if (activeEntry) properties[activeEntry[0]] = { checkbox: true };

    const response = await fetch("https://api.notion.com/v1/pages", {
      method: "POST",
      headers,
      body: JSON.stringify({ parent: { database_id: databaseId }, properties }),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) {
      console.error("Notion agent creation failed:", result);
      return NextResponse.json({ error: "Notion could not save this agent. Check the Agents database properties." }, { status: 502 });
    }
    return NextResponse.json({ success: true, id: result.id, createdAt: result.created_time });
  } catch (error) {
    console.error("Agent creation failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to save the agent. Please try again." }, { status: 500 });
  }
}


export async function PATCH(request: Request) {
  const token = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_AGENTS_DB_ID;
  if (!token || !databaseId) return NextResponse.json({ error: "Notion Agents database is not configured." }, { status: 500 });
  try {
    const input = await request.json() as AgentInput & { id?: string; active?: boolean };
    if (!input.id || !String(input.name ?? "").trim()) return NextResponse.json({ error: "Agent ID and name are required." }, { status: 400 });
    const headers = { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
    const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, { headers, cache: "no-store" });
    if (!dbResponse.ok) return NextResponse.json({ error: "Could not read the Notion Agents database schema." }, { status: 502 });
    const database = await dbResponse.json();
    const schema = (database.properties ?? {}) as Record<string, PropertySchema>;
    const properties: Record<string, unknown> = {};
    const titleEntry = Object.entries(schema).find(([, property]) => property.type === "title");
    if (!titleEntry) return NextResponse.json({ error: "The Agents database has no title property." }, { status: 500 });
    properties[titleEntry[0]] = { title: [{ text: { content: String(input.name).trim() } }] };
    const setText = (candidates: string[], value: string | undefined, type: "rich_text" | "email" | "phone_number") => {
      const entry = Object.entries(schema).find(([key, property]) => candidates.includes(normalize(key)) && property.type === type);
      if (!entry) return;
      properties[entry[0]] = type === "rich_text" ? { rich_text: value?.trim() ? [{ text: { content: value.trim() } }] : [] } : { [type]: value?.trim() || null };
    };
    setText(["email"], input.email, "email");
    setText(["phonenumber", "phone", "mobile"], input.phone, "phone_number");
    setText(["assignedlocations", "locations"], input.location, "rich_text");
    setText(["specialization"], input.specialization, "rich_text");
    setText(["notes"], input.role, "rich_text");
    const roleEntry = Object.entries(schema).find(([key, property]) => normalize(key) === "role" && property.type === "select");
    if (roleEntry && input.role) {
      const option = roleEntry[1].select?.options?.find(item => item.name.toLowerCase() === input.role!.toLowerCase());
      if (option) properties[roleEntry[0]] = { select: { name: option.name } };
    }
    const availabilityEntry = Object.entries(schema).find(([key, property]) => normalize(key) === "availability" && property.type === "select");
    if (availabilityEntry && input.availability) {
      const option = availabilityEntry[1].select?.options?.find(item => item.name.toLowerCase() === input.availability!.toLowerCase());
      if (option) properties[availabilityEntry[0]] = { select: { name: option.name } };
    }
    const activeEntry = Object.entries(schema).find(([key, property]) => normalize(key) === "active" && property.type === "checkbox");
    if (activeEntry && typeof input.active === "boolean") properties[activeEntry[0]] = { checkbox: input.active };
    const response = await fetch(`https://api.notion.com/v1/pages/${input.id}`, { method: "PATCH", headers, body: JSON.stringify({ properties }), cache: "no-store" });
    const result = await response.json();
    if (!response.ok) {
      console.error("Notion agent update failed:", result);
      return NextResponse.json({ error: "Notion could not update this agent. Check the Agents database properties." }, { status: 502 });
    }
    return NextResponse.json({ success: true, id: result.id });
  } catch (error) {
    console.error("Agent update failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to update the agent. Please try again." }, { status: 500 });
  }
}
