import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LeadInput = {
  name?: string;
  email?: string;
  phone?: string;
  interest?: string;
  budget?: string;
  source?: string;
};

type PropertySchema = {
  type: string;
  select?: { options?: Array<{ name: string }> };
  status?: { options?: Array<{ name: string }> };
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findProperty(
  schema: Record<string, PropertySchema>,
  candidates: string[],
  type?: string
) {
  return Object.entries(schema).find(([name, property]) =>
    candidates.includes(normalize(name)) && (!type || property.type === type)
  );
}

export async function POST(request: Request) {
  const token = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_LEADS_DB_ID;
  if (!token || !databaseId) {
    return NextResponse.json({ error: "Notion lead storage is not configured." }, { status: 500 });
  }

  try {
    const input = (await request.json()) as LeadInput;
    const name = String(input.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Lead name is required." }, { status: 400 });

    const headers = {
      Authorization: `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    };

    const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
      headers,
      cache: "no-store",
    });
    if (!dbResponse.ok) {
      const detail = await dbResponse.text();
      console.error("Notion lead database schema lookup failed:", detail);
      return NextResponse.json({ error: "Could not read the Notion Leads database schema." }, { status: 502 });
    }

    const database = await dbResponse.json();
    const schema = (database.properties ?? {}) as Record<string, PropertySchema>;
    const properties: Record<string, unknown> = {};
    const titleEntry = Object.entries(schema).find(([, property]) => property.type === "title");
    if (!titleEntry) return NextResponse.json({ error: "The Leads database has no title property." }, { status: 500 });
    properties[titleEntry[0]] = { title: [{ text: { content: name } }] };

    const setText = (candidates: string[], value: string | undefined, type: "rich_text" | "email" | "phone_number" = "rich_text") => {
      if (!value?.trim()) return;
      const entry = findProperty(schema, candidates.map(normalize), type);
      if (!entry) return;
      properties[entry[0]] = type === "rich_text"
        ? { rich_text: [{ text: { content: value.trim() } }] }
        : { [type]: value.trim() };
    };

    setText(["Email", "Email Address"], input.email, "email");
    setText(["Phone", "Phone Number", "Mobile", "Contact Number"], input.phone, "phone_number");
    setText(["Preferred Property Type", "Property Type", "Interest", "Property Interest", "Notes"], input.interest, "rich_text");

    const budgetEntry = findProperty(schema, ["budget", "budget range", "maximum budget"].map(normalize), "number");
    if (budgetEntry && input.budget) {
      const amount = Number(String(input.budget).replace(/[^0-9.]/g, ""));
      if (Number.isFinite(amount) && amount > 0) properties[budgetEntry[0]] = { number: amount };
    }

    const locationEntry = findProperty(schema, ["preferred location", "location", "preferred area"].map(normalize), "rich_text");
    if (locationEntry && input.interest && !properties[locationEntry[0]]) {
      properties[locationEntry[0]] = { rich_text: [{ text: { content: input.interest.trim() } }] };
    }

    // Set the first follow-up deadline automatically for every new lead.
    // Agents can then see which enquiries need attention in the CRM.
    const followUpEntry = findProperty(schema, ["next follow-up", "follow-up date", "follow up date"].map(normalize), "date");
    const followUpDate = followUpEntry ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10) : null;
    if (followUpEntry && followUpDate) properties[followUpEntry[0]] = { date: { start: followUpDate } };

    const statusEntry = findProperty(schema, ["lead status", "status"].map(normalize));
    if (statusEntry && ["select", "status"].includes(statusEntry[1].type)) {
      const options = statusEntry[1][statusEntry[1].type as "select" | "status"]?.options ?? [];
      const newOption = options.find(option => option.name.toLowerCase() === "pending approval") ?? options.find(option => option.name.toLowerCase() === "pending") ?? options.find(option => option.name.toLowerCase() === "new");
      if (newOption) properties[statusEntry[0]] = { [statusEntry[1].type]: { name: newOption.name } };
    }

    const sourceEntry = findProperty(schema, ["lead source", "source"].map(normalize), "select");
    if (sourceEntry) {
      const options = sourceEntry[1].select?.options ?? [];
      const source = input.source ?? "Website";
      const option = options.find(item => item.name.toLowerCase() === source.toLowerCase())
        ?? options.find(item => item.name.toLowerCase() === "website");
      if (option) properties[sourceEntry[0]] = { select: { name: option.name } };
    }

    const createResponse = await fetch("https://api.notion.com/v1/pages", {
      method: "POST",
      headers,
      body: JSON.stringify({ parent: { database_id: databaseId }, properties }),
      cache: "no-store",
    });
    const result = await createResponse.json();
    if (!createResponse.ok) {
      console.error("Notion lead creation failed:", result);
      return NextResponse.json({ error: "Notion could not save this lead. Check the Leads database properties." }, { status: 502 });
    }

    // Automatically assign the new lead to the best available agent.
    // Matching uses the agent location/specialisation and current CRM workload.
    let assignedAgentId: string | null = null;
    let assignmentReason = "No suitable available agent was found; admin assignment is required."; 
    const agentsDbId = process.env.NOTION_AGENTS_DB_ID;
    const propertiesDbId = process.env.NOTION_PROPERTIES_DB_ID;
    const viewingsDbId = process.env.NOTION_VIEWINGS_DB_ID;
    const relationEntry = Object.entries(schema).find(([key, property]) =>
      ["assignedagent", "agent", "assignedto"].includes(normalize(key)) && property.type === "relation"
    );
    if (agentsDbId && relationEntry) {
      try {
        const queryDb = async (id: string) => {
          const response = await fetch(`https://api.notion.com/v1/databases/${id}/query`, {
            method: "POST", headers, body: JSON.stringify({ page_size: 100 }), cache: "no-store",
          });
          if (!response.ok) return [];
          const data = await response.json();
          return (data.results ?? []) as Array<{ id: string; properties: Record<string, any> }>;
        };
        const [agentPages, leadPages, propertyPages, viewingPages] = await Promise.all([
          queryDb(agentsDbId), queryDb(databaseId),
          propertiesDbId ? queryDb(propertiesDbId) : Promise.resolve([]),
          viewingsDbId ? queryDb(viewingsDbId) : Promise.resolve([]),
        ]);
        const readText = (value: any): string => {
          if (!value) return "";
          if (value.type === "title") return (value.title ?? []).map((part: any) => part.plain_text ?? "").join(" ");
          if (value.type === "rich_text") return (value.rich_text ?? []).map((part: any) => part.plain_text ?? "").join(" ");
          if (value.type === "select") return value.select?.name ?? "";
          if (value.type === "status") return value.status?.name ?? "";
          return "";
        };
        const readRelation = (page: { properties: Record<string, any> }) => {
          const entry = Object.entries(page.properties ?? {}).find(([key, value]) =>
            ["assignedagent", "agent", "assignedto"].includes(normalize(key)) && (value as any).type === "relation"
          );
          return ((entry?.[1] as any)?.relation ?? []).map((item: any) => item.id as string);
        };
        const countLoad = (pages: Array<{ properties: Record<string, any> }>, agentId: string) =>
          pages.filter(page => readRelation(page).includes(agentId)).length;
        const interest = (input.interest ?? "").toLowerCase();
        const candidates = agentPages.map(page => {
          const props = page.properties ?? {};
          const title = Object.values(props).find((value: any) => value.type === "title") as any;
          const agentName = (title?.title ?? []).map((part: any) => part.plain_text ?? "").join(" ");
          const findText = (names: string[]) => {
            const entry = Object.entries(props).find(([key, value]) => names.includes(normalize(key)) && ["rich_text", "select", "status"].includes((value as any).type));
            return entry ? readText(entry[1]) .toLowerCase() : "";
          };
          const activeEntry = Object.entries(props).find(([key, value]) => normalize(key) === "active" && (value as any).type === "checkbox");
          const isActive = activeEntry ? Boolean((activeEntry[1] as any).checkbox) : true;
          const availability = findText(["availability"]);
          const location = findText(["assignedlocations", "locations", "location"]);
          const specialization = findText(["specialization", "speciality"]);
          const workload = countLoad(leadPages, page.id) + countLoad(propertyPages, page.id) + countLoad(viewingPages, page.id);
          const locationMatch = Boolean(location && location.split(/[,;|]/).some((part: string) => part.trim() && interest.includes(part.trim())));
          const specializationMatch = Boolean(specialization && specialization.split(/[,;|]/).some((part: string) => part.trim() && interest.includes(part.trim())));
          const score = (locationMatch ? 4 : 0) + (specializationMatch ? 3 : 0) - workload;
          return { id: page.id, name: agentName, active: isActive, availability, score, workload };
        }).filter(agent => agent.active && !["unavailable", "off duty", "inactive"].includes(agent.availability));
        candidates.sort((left, right) => right.score - left.score || left.workload - right.workload || left.name.localeCompare(right.name));
        if (candidates.length) {
          assignedAgentId = candidates[0].id;
          assignmentReason = `Automatically assigned to ${candidates[0].name || "the available agent"} based on matching details and workload.`;
          const assignResponse = await fetch(`https://api.notion.com/v1/pages/${result.id}`, {
            method: "PATCH", headers,
            body: JSON.stringify({ properties: { [relationEntry[0]]: { relation: [{ id: assignedAgentId }] } } }),
            cache: "no-store",
          });
          if (!assignResponse.ok) {
            console.error("Automatic lead assignment failed:", await assignResponse.text());
            assignedAgentId = null;
            assignmentReason = "Lead saved, but automatic assignment could not be saved. Admin assignment is required.";
          }
        }
      } catch (assignmentError) {
        console.error("Automatic lead assignment could not be completed:", assignmentError instanceof Error ? assignmentError.message : assignmentError);
      }
    }

    return NextResponse.json({ success: true, id: result.id, createdAt: result.created_time, assignedAgentId, assignmentReason, followUpDate });
  } catch (error) {
    console.error("Lead creation failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to save the lead. Please try again." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const token = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_LEADS_DB_ID;
  if (!token || !databaseId) return NextResponse.json({ error: "Notion lead storage is not configured." }, { status: 500 });

  try {
    const input = await request.json() as { id?: string; status?: "Approved" | "Rejected"; followUpDate?: string | null };
    if (!input.id || (!["Approved", "Rejected"].includes(input.status ?? "") && input.followUpDate === undefined)) {
      return NextResponse.json({ error: "A lead ID and a valid review decision or follow-up date are required." }, { status: 400 });
    }
    const headers = {
      Authorization: `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    };
    const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, { headers, cache: "no-store" });
    if (!dbResponse.ok) return NextResponse.json({ error: "Could not read the Notion Leads database schema." }, { status: 502 });
    const database = await dbResponse.json();
    const schema = (database.properties ?? {}) as Record<string, PropertySchema>;
    if (input.followUpDate !== undefined) {
      const followUpEntry = findProperty(schema, ["next follow-up", "follow-up date", "follow up date"].map(normalize), "date");
      if (!followUpEntry) return NextResponse.json({ error: "Add a Next Follow-up date property to the Notion Leads database." }, { status: 400 });
      if (input.followUpDate !== null && !/^\\d{4}-\\d{2}-\\d{2}$/.test(input.followUpDate)) {
        return NextResponse.json({ error: "Follow-up date must use YYYY-MM-DD format." }, { status: 400 });
      }
      const updateResponse = await fetch(`https://api.notion.com/v1/pages/${input.id}`, {
        method: "PATCH", headers,
        body: JSON.stringify({ properties: { [followUpEntry[0]]: { date: input.followUpDate ? { start: input.followUpDate } : null } } }),
        cache: "no-store",
      });
      const result = await updateResponse.json();
      if (!updateResponse.ok) {
        console.error("Notion follow-up update failed:", result);
        return NextResponse.json({ error: "Notion could not update this follow-up date." }, { status: 502 });
      }
      return NextResponse.json({ success: true, id: result.id, followUpDate: input.followUpDate });
    }

    const statusEntry = findProperty(schema, ["lead status", "status"].map(normalize));
    if (!statusEntry || !["select", "status"].includes(statusEntry[1].type)) {
      return NextResponse.json({ error: "Add a Lead Status select or status property to the Notion Leads database." }, { status: 400 });
    }
    const kind = statusEntry[1].type as "select" | "status";
    const options = statusEntry[1][kind]?.options ?? [];
    const candidates = input.status === "Approved" ? ["approved", "qualified"] : ["rejected"];
    const option = options.find(item => candidates.includes(item.name.toLowerCase()));
    if (!option) {
      return NextResponse.json({ error: input.status === "Approved"
        ? "Add an Approved or Qualified option to the Notion Lead Status property."
        : "Add a Rejected option to the Notion Lead Status property." }, { status: 400 });
    }
    const updateResponse = await fetch(`https://api.notion.com/v1/pages/${input.id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ properties: { [statusEntry[0]]: { [kind]: { name: option.name } } } }),
      cache: "no-store",
    });
    const result = await updateResponse.json();
    if (!updateResponse.ok) {
      console.error("Notion lead review update failed:", result);
      return NextResponse.json({ error: "Notion could not update this lead. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ success: true, id: result.id, status: option.name });
  } catch (error) {
    console.error("Lead review failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to update the lead review decision." }, { status: 500 });
  }
}
