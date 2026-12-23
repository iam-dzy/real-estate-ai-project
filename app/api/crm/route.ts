import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NOTION_VERSION = "2022-06-28";

const DATABASES = {
  properties: process.env.NOTION_PROPERTIES_DB_ID,
  leads: process.env.NOTION_LEADS_DB_ID,
  conversations: process.env.NOTION_CONVERSATIONS_DB_ID,
  viewings: process.env.NOTION_VIEWINGS_DB_ID,
  agents: process.env.NOTION_AGENTS_DB_ID,
} as const;

type NotionValue = {
  type?: string;
  title?: Array<{ plain_text?: string }>;
  rich_text?: Array<{ plain_text?: string }>;
  number?: number | null;
  select?: { name?: string } | null;
  status?: { name?: string } | null;
  email?: string | null;
  phone_number?: string | null;
  url?: string | null;
  checkbox?: boolean;
  date?: { start?: string; end?: string | null } | null;
  relation?: Array<{ id: string }>;
};

function readValue(value: NotionValue): unknown {
  switch (value.type) {
    case "title":
      return (value.title ?? []).map((part) => part.plain_text ?? "").join("");
    case "rich_text":
      return (value.rich_text ?? []).map((part) => part.plain_text ?? "").join("");
    case "number":
      return value.number ?? null;
    case "select":
      return value.select?.name ?? null;
    case "status":
      return value.status?.name ?? null;
    case "email":
      return value.email ?? null;
    case "phone_number":
      return value.phone_number ?? null;
    case "url":
      return value.url ?? null;
    case "checkbox":
      return value.checkbox ?? false;
    case "date":
      return value.date?.start ?? null;
    case "relation":
      return (value.relation ?? []).map((item) => item.id);
    default:
      return null;
  }
}

async function queryDatabase(databaseId: string, token: string) {
  const response = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ page_size: 100, sorts: [{ timestamp: "created_time", direction: "descending" }] }),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Notion database query failed (${response.status}): ${detail}`);
  }

  const data = await response.json();
  return (data.results ?? []).map((page: { id: string; created_time: string; properties: Record<string, NotionValue> }) => {
    const properties = Object.fromEntries(
      Object.entries(page.properties ?? {}).map(([name, value]) => [name, readValue(value)])
    );
    return { id: page.id, createdAt: page.created_time, ...properties };
  });
}

export async function GET() {
  const token = process.env.NOTION_API_KEY;
  if (!token) {
    return NextResponse.json({ error: "NOTION_API_KEY is not configured." }, { status: 500 });
  }

  const missing = Object.entries(DATABASES).filter(([, id]) => !id).map(([name]) => name);
  if (missing.length) {
    return NextResponse.json({ error: `Missing Notion database IDs: ${missing.join(", ")}` }, { status: 500 });
  }

  try {
    const entries = await Promise.all(
      Object.entries(DATABASES).map(async ([name, id]) => [name, await queryDatabase(id!, token)] as const)
    );
    return NextResponse.json(Object.fromEntries(entries), {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Notion connection error";
    console.error("CRM data fetch failed:", message);
    return NextResponse.json({ error: "Unable to load CRM data from Notion.", detail: message }, { status: 502 });
  }
}
