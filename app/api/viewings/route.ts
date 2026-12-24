import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SchemaProperty = {
  type: string;
  select?: { options?: Array<{ name: string }> };
  status?: { options?: Array<{ name: string }> };
};

const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const find = (schema: Record<string, SchemaProperty>, names: string[], types: string[]) =>
  Object.entries(schema).find(([name, property]) => names.includes(norm(name)) && types.includes(property.type));

export async function POST(request: Request) {
  const token = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_VIEWINGS_DB_ID;
  if (!token || !databaseId) return NextResponse.json({ error: "Notion Viewing Requests database is not configured." }, { status: 500 });
  try {
    const input = await request.json() as { name?: string; property?: string; date?: string; time?: string };
    if (!input.name?.trim() || !input.property?.trim() || !input.date || !input.time) {
      return NextResponse.json({ error: "Customer, property, date and time are required." }, { status: 400 });
    }
    const headers = { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
    const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, { headers, cache: "no-store" });
    if (!dbResponse.ok) return NextResponse.json({ error: "Could not read the Viewing Requests database schema." }, { status: 502 });
    const database = await dbResponse.json();
    const schema = (database.properties ?? {}) as Record<string, SchemaProperty>;
    const properties: Record<string, unknown> = {};
    const title = Object.entries(schema).find(([, property]) => property.type === "title");
    if (!title) return NextResponse.json({ error: "Viewing Requests database has no title property." }, { status: 400 });
    properties[title[0]] = { title: [{ text: { content: `${input.name.trim()} — ${input.property.trim()}` } }] };

    const customerNotes = find(schema, ["customer notes", "customer", "customer name", "client name"], ["rich_text"]);
    if (customerNotes) properties[customerNotes[0]] = { rich_text: [{ text: { content: input.name.trim() } }] };
    const propertyText = find(schema, ["property name", "requested property"], ["rich_text"]);
    if (propertyText) properties[propertyText[0]] = { rich_text: [{ text: { content: input.property.trim() } }] };

    // Resolve the selected property to its actual Notion page and populate the relation.
    const propertiesDbId = process.env.NOTION_PROPERTIES_DB_ID;
    const propertyRelation = find(schema, ["property", "requested property"], ["relation"]);
    if (propertiesDbId && propertyRelation) {
      const propertyQuery = await fetch(`https://api.notion.com/v1/databases/${propertiesDbId}/query`, {
        method: "POST", headers, body: JSON.stringify({ page_size: 100 }), cache: "no-store"
      });
      if (propertyQuery.ok) {
        const propertyData = await propertyQuery.json();
        const wanted = input.property.trim().toLowerCase();
        const match = (propertyData.results ?? []).find((page: any) =>
          Object.values(page.properties ?? {}).some((value: any) =>
            value.type === "title" && (value.title ?? []).map((part: any) => part.plain_text ?? "").join("").trim().toLowerCase() === wanted
          )
        );
        if (match) properties[propertyRelation[0]] = { relation: [{ id: match.id }] };
      }
    }

    // Link an existing lead when one matches the submitted customer name.
    const leadRelation = find(schema, ["lead", "customer", "client"], ["relation"]);
    const leadsDbId = process.env.NOTION_LEADS_DB_ID;
    if (leadsDbId && leadRelation) {
      const leadQuery = await fetch(`https://api.notion.com/v1/databases/${leadsDbId}/query`, {
        method: "POST", headers, body: JSON.stringify({ page_size: 100 }), cache: "no-store"
      });
      if (leadQuery.ok) {
        const leadData = await leadQuery.json();
        const wanted = input.name.trim().toLowerCase();
        const match = (leadData.results ?? []).find((page: any) =>
          Object.values(page.properties ?? {}).some((value: any) =>
            value.type === "title" && (value.title ?? []).map((part: any) => part.plain_text ?? "").join("").trim().toLowerCase() === wanted
          )
        );
        if (match) properties[leadRelation[0]] = { relation: [{ id: match.id }] };
      }
    }
    // Automatically assign the viewing to the property's agent, then the lead's agent,
    // and finally the available agent with the lightest current workload.
    let assignedAgentId: string | null = null;
    let assignmentReason = "No suitable available agent was found; admin assignment is required.";
    const agentRelation = find(schema, ["assigned agent", "agent", "assigned to"], ["relation"]);
    const agentsDbId = process.env.NOTION_AGENTS_DB_ID;
    const propertiesDbId = process.env.NOTION_PROPERTIES_DB_ID;
    if (agentRelation && agentsDbId) {
      try {
        const queryDb = async (id: string) => {
          const response = await fetch(`https://api.notion.com/v1/databases/${id}/query`, {
            method: "POST", headers, body: JSON.stringify({ page_size: 100 }), cache: "no-store"
          });
          if (!response.ok) return [];
          const data = await response.json();
          return (data.results ?? []) as Array<{ id: string; properties: Record<string, any> }>;
        };
        const [agentPages, propertyPages, viewingPages] = await Promise.all([
          queryDb(agentsDbId),
          propertiesDbId ? queryDb(propertiesDbId) : Promise.resolve([]),
          queryDb(databaseId)
        ]);
        const relationIds = (page: { properties: Record<string, any> }, names: string[]) => {
          const entry = Object.entries(page.properties ?? {}).find(([key, value]) =>
            names.includes(norm(key)) && (value as any).type === "relation"
          );
          return ((entry?.[1] as any)?.relation ?? []).map((item: any) => item.id as string);
        };
        const propertyId = propertyRelation && (properties[propertyRelation[0]] as any)?.relation?.[0]?.id;
        const leadId = leadRelation && (properties[leadRelation[0]] as any)?.relation?.[0]?.id;
        const propertyPage = propertyId ? propertyPages.find(page => page.id === propertyId) : undefined;
        const leadPagesDbId = process.env.NOTION_LEADS_DB_ID;
        const leadPages = leadId && leadPagesDbId ? await queryDb(leadPagesDbId) : [];
        const leadPage = leadId ? leadPages.find(page => page.id === leadId) : undefined;
        const preferredId = propertyPage ? relationIds(propertyPage, ["assignedagent", "agent", "assignedto"])[0]
          : leadPage ? relationIds(leadPage, ["assignedagent", "agent", "assignedto"])[0] : undefined;

        const readText = (value: any): string => {
          if (!value) return "";
          if (value.type === "title") return (value.title ?? []).map((part: any) => part.plain_text ?? "").join(" ");
          if (value.type === "rich_text") return (value.rich_text ?? []).map((part: any) => part.plain_text ?? "").join(" ");
          if (value.type === "select" || value.type === "status") return value[value.type]?.name ?? "";
          return "";
        };
        const workload = (agentId: string) =>
          propertyPages.filter(page => relationIds(page, ["assignedagent", "agent", "assignedto"]).includes(agentId)).length +
          viewingPages.filter(page => relationIds(page, ["assignedagent", "agent", "assignedto"]).includes(agentId)).length;
        const candidates = agentPages.map(page => {
          const props = page.properties ?? {};
          const titleValue = Object.values(props).find((value: any) => value.type === "title") as any;
          const name = (titleValue?.title ?? []).map((part: any) => part.plain_text ?? "").join(" ");
          const activeEntry = Object.entries(props).find(([key, value]) => norm(key) === "active" && (value as any).type === "checkbox");
          const availabilityEntry = Object.entries(props).find(([key, value]) => norm(key) === "availability" && ["rich_text", "select", "status"].includes((value as any).type));
          const availability = availabilityEntry ? readText(availabilityEntry[1]) : "";
          return { id: page.id, name, active: activeEntry ? Boolean((activeEntry[1] as any).checkbox) : true, availability, workload: workload(page.id) };
        }).filter(agent => agent.active && !["unavailable", "off duty", "inactive", "on leave"].includes(agent.availability.toLowerCase()));
        const chosen = candidates.find(agent => agent.id === preferredId) ?? candidates.sort((a, b) => a.workload - b.workload || a.name.localeCompare(b.name))[0];
        if (chosen) {
          assignedAgentId = chosen.id;
          assignmentReason = `Automatically assigned to ${chosen.name || "an available agent"}.`;
          properties[agentRelation[0]] = { relation: [{ id: chosen.id }] };
        }
      } catch (assignmentError) {
        console.error("Automatic viewing assignment could not be completed:", assignmentError instanceof Error ? assignmentError.message : assignmentError);
      }
    }
    const dateField = find(schema, ["requested date", "viewing date", "date"], ["date"]) ?? Object.entries(schema).find(([, property]) => property.type === "date");
    if (dateField) properties[dateField[0]] = { date: { start: input.date } };
    const timeField = find(schema, ["requested time", "viewing time", "time"], ["rich_text", "title"]) ?? Object.entries(schema).find(([name, property]) => /time/i.test(name) && ["rich_text", "title"].includes(property.type));
    if (timeField) properties[timeField[0]] = { rich_text: [{ text: { content: input.time } }] };
    const statusField = find(schema, ["viewing status", "status"], ["select", "status"]);
    if (statusField) {
      const kind = statusField[1].type as "select" | "status";
      const options = statusField[1][kind]?.options ?? [];
      const pending = options.find(option => ["pending approval", "pending", "awaiting approval"].includes(option.name.toLowerCase()));
      if (pending) properties[statusField[0]] = { [kind]: { name: pending.name } };
    }
    const create = await fetch("https://api.notion.com/v1/pages", {
      method: "POST", headers, body: JSON.stringify({ parent: { database_id: databaseId }, properties }), cache: "no-store"
    });
    const result = await create.json();
    if (!create.ok) {
      console.error("Notion viewing request creation failed:", result);
      return NextResponse.json({ error: "Notion could not save the viewing request. Check the Viewing Requests database properties." }, { status: 502 });
    }
    return NextResponse.json({ success: true, id: result.id, assignedAgentId, assignmentReason });
  } catch (error) {
    console.error("Viewing request creation failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to create viewing request." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const token = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_VIEWINGS_DB_ID;
  if (!token || !databaseId) return NextResponse.json({ error: "Notion Viewing Requests database is not configured." }, { status: 500 });
  try {
    const input = await request.json() as { id?: string; status?: "Approved" | "Rejected" };
    if (!input.id || !["Approved", "Rejected"].includes(input.status ?? "")) {
      return NextResponse.json({ error: "Viewing request ID and a valid decision are required." }, { status: 400 });
    }
    const headers = { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
    const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, { headers, cache: "no-store" });
    if (!dbResponse.ok) return NextResponse.json({ error: "Could not read the Viewing Requests database schema." }, { status: 502 });
    const database = await dbResponse.json();
    let schema = (database.properties ?? {}) as Record<string, SchemaProperty>;
    let statusField = find(schema, ["viewing status", "status"], ["select", "status"]);

    // Some Notion databases expose their current properties more reliably on the page itself.
    if (!statusField) {
      const pageResponse = await fetch(`https://api.notion.com/v1/pages/${input.id}`, { headers, cache: "no-store" });
      if (pageResponse.ok) {
        const page = await pageResponse.json();
        schema = (page.properties ?? {}) as Record<string, SchemaProperty>;
        statusField = find(schema, ["viewing status", "status"], ["select", "status"]);
      }
    }
    if (!statusField) {
      const pageResponse = await fetch(`https://api.notion.com/v1/pages/${input.id}`, { headers, cache: "no-store" });
      let pageDetails: { parent?: { database_id?: string; data_source_id?: string }; properties?: Record<string, SchemaProperty> } = {};
      if (pageResponse.ok) pageDetails = await pageResponse.json();
      const pageSchema = (pageDetails.properties ?? {}) as Record<string, SchemaProperty>;
      const statusLike = Object.entries(pageSchema).find(([name, property]) => norm(name).includes("status") && ["select", "status"].includes(property.type));
      if (statusLike) statusField = statusLike;
      else {
        const available = Object.entries(pageSchema).map(([name, property]) => `${name} (${property.type})`);
        return NextResponse.json({
          error: "EstateAI cannot find a Select or Status property on this viewing request.",
          diagnostic: {
            pageParentDatabaseId: pageDetails.parent?.database_id ?? null,
            pageParentDataSourceId: pageDetails.parent?.data_source_id ?? null,
            propertiesFound: available
          }
        }, { status: 400 });
      }
    }
    const kind = statusField[1].type as "select" | "status";
    const options = statusField[1][kind]?.options ?? [];
    const desiredName = input.status === "Approved" ? "Approved" : "Declined";
    const acceptedNames = input.status === "Approved" ? ["approved", "confirmed"] : ["declined", "rejected"];
    const option = options.find(item => acceptedNames.includes(norm(item.name)));
    // Notion may omit option metadata from some page-level schemas. Try the known option name
    // and let Notion validate it rather than blocking a valid update in the UI.
    const statusName = option?.name ?? desiredName;
    const update = await fetch(`https://api.notion.com/v1/pages/${input.id}`, {
      method: "PATCH", headers, body: JSON.stringify({ properties: { [statusField[0]]: { [kind]: { name: statusName } } } }), cache: "no-store"
    });
    const result = await update.json();
    if (!update.ok) {
      console.error("Notion viewing review failed:", result);
      return NextResponse.json({ error: "Notion could not update this viewing request." }, { status: 502 });
    }
    return NextResponse.json({ success: true, id: result.id, status: statusName });
  } catch (error) {
    console.error("Viewing request review failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to update viewing request." }, { status: 500 });
  }
}

export async function GET() {
  const token = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_VIEWINGS_DB_ID;
  if (!token || !databaseId) return NextResponse.json({ error: "Notion Viewing Requests database is not configured." }, { status: 500 });
  try {
    const headers = { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28" };
    const [dbResponse, queryResponse] = await Promise.all([
      fetch(`https://api.notion.com/v1/databases/${databaseId}`, { headers, cache: "no-store" }),
      fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ page_size: 10, sorts: [{ timestamp: "created_time", direction: "descending" }] }), cache: "no-store" })
    ]);
    if (!dbResponse.ok || !queryResponse.ok) return NextResponse.json({ error: "Could not inspect Notion viewing schema and records." }, { status: 502 });
    const db = await dbResponse.json();
    const data = await queryResponse.json();
    const schema = Object.entries(db.properties ?? {}).map(([name, property]: [string, any]) => ({ name, type: property.type }));
    const records = (data.results ?? []).map((page: any) => ({
      id: page.id,
      fields: Object.entries(page.properties ?? {}).map(([name, value]: [string, any]) => ({
        name, type: value.type,
        hasValue: value.type === "date" ? Boolean(value.date?.start) :
          value.type === "rich_text" ? Boolean(value.rich_text?.length) :
          value.type === "title" ? Boolean(value.title?.length) :
          value.type === "select" ? Boolean(value.select?.name) :
          value.type === "status" ? Boolean(value.status?.name) :
          value.type === "relation" ? Boolean(value.relation?.length) : false
      }))
    }));
    return NextResponse.json({ schema, records }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to inspect Notion viewing fields." }, { status: 500 });
  }
}
