import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VERSION = "2022-06-28";
const DB_ID = process.env.NOTION_PROPERTIES_DB_ID;

type Field = { type: string; name: string };
type Input = { id?: string; name?: string; location?: string; price?: number | string; beds?: number | string; baths?: number | string; area?: number | string; status?: string; propertyType?: string; description?: string };

async function notion(path: string, method: string, body?: unknown) {
  const token = process.env.NOTION_API_KEY;
  if (!token || !DB_ID) throw new Error("Notion configuration is incomplete.");
  const response = await fetch(`https://api.notion.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Notion-Version": VERSION, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Notion request failed.");
  return data;
}

async function schema(): Promise<Record<string, Field>> {
  const db = await notion(`databases/${DB_ID}`, "GET");
  return db.properties as Record<string, Field>;
}
function buildProperties(fields: Record<string, Field>, input: Input, partial = false) {
  const result: Record<string, unknown> = {};
  const set = (names: string[], value: unknown, make: (v: any) => unknown) => {
    const name = names.find(n => fields[n]);
    if (name && (!partial || value !== undefined)) result[name] = make(value);
  };
  const titleName = Object.keys(fields).find(n => fields[n].type === "title");
  if (titleName && (!partial || input.name !== undefined)) result[titleName] = { title: [{ text: { content: String(input.name ?? "") } }] };
  set(["Location"], input.location, v => ({ rich_text: [{ text: { content: String(v ?? "") } }] }));
  set(["Description"], input.description, v => ({ rich_text: [{ text: { content: String(v ?? "") } }] }));
  set(["Price"], input.price, v => ({ number: v === "" || v == null ? null : Number(v) }));
  set(["Bedrooms"], input.beds, v => ({ number: v === "" || v == null ? null : Number(v) }));
  set(["Bathrooms"], input.baths, v => ({ number: v === "" || v == null ? null : Number(v) }));
  set(["Area (m²)", "Area"], input.area, v => ({ number: v === "" || v == null ? null : Number(v) }));
  set(["Status"], input.status, v => ({ [fields["Status"].type]: { name: String(v) } }));
  set(["Property Type"], input.propertyType, v => ({ select: { name: String(v) } }));
  return result;
}
export async function POST(request: Request) {
  try {
    const input = await request.json() as Input;
    if (!input.name?.trim() || !input.location?.trim()) return NextResponse.json({ error: "Property name and location are required." }, { status: 400 });
    const fields = await schema();
    const properties = buildProperties(fields, { ...input, status: input.status || "Available" });
    const page = await notion("pages", "POST", { parent: { database_id: DB_ID }, properties });
    return NextResponse.json({ success: true, id: page.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create property." }, { status: 500 });
  }
}
export async function PATCH(request: Request) {
  try {
    const input = await request.json() as Input;
    if (!input.id) return NextResponse.json({ error: "Property ID is required." }, { status: 400 });
    const fields = await schema();
    const properties = buildProperties(fields, input, true);
    const page = await notion(`pages/${input.id}`, "PATCH", { properties });
    return NextResponse.json({ success: true, id: page.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not update property." }, { status: 500 });
  }
}
export async function DELETE(request: Request) {
  try {
    const { id } = await request.json() as { id?: string };
    if (!id) return NextResponse.json({ error: "Property ID is required." }, { status: 400 });
    const fields = await schema();
    if (!fields["Status"]) throw new Error("The Properties database needs a Status field to archive listings.");
    await notion(`pages/${id}`, "PATCH", { properties: { Status: { [fields["Status"].type]: { name: "Archived" } } } });
    return NextResponse.json({ success: true, status: "Archived" });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not archive property." }, { status: 500 });
  }
}
