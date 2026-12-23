import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type NotionText = { plain_text?: string };
type NotionProperty = {
  type?: string;
  title?: NotionText[];
  rich_text?: NotionText[];
  number?: number | null;
  select?: { name?: string } | null;
  status?: { name?: string } | null;
  checkbox?: boolean;
  url?: string | null;
  phone_number?: string | null;
  email?: string | null;
  date?: { start?: string } | null;
};

function valueOf(p: NotionProperty): unknown {
  if (p.type === "title") return (p.title ?? []).map(x => x.plain_text ?? "").join("");
  if (p.type === "rich_text") return (p.rich_text ?? []).map(x => x.plain_text ?? "").join("");
  if (p.type === "number") return p.number ?? null;
  if (p.type === "select") return p.select?.name ?? null;
  if (p.type === "status") return p.status?.name ?? null;
  if (p.type === "checkbox") return p.checkbox ?? false;
  if (p.type === "url") return p.url ?? null;
  if (p.type === "phone_number") return p.phone_number ?? null;
  if (p.type === "email") return p.email ?? null;
  if (p.type === "date") return p.date?.start ?? null;
  return null;
}

async function getListings(token: string) {
  const databaseId = process.env.NOTION_PROPERTIES_DB_ID;
  if (!databaseId) throw new Error("NOTION_PROPERTIES_DB_ID is not configured.");
  const response = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ page_size: 100 }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Notion property lookup failed (${response.status}).`);
  const data = await response.json();
  return (data.results ?? []).map((page: { id: string; properties: Record<string, NotionProperty> }) => {
    const properties = Object.fromEntries(
      Object.entries(page.properties ?? {}).map(([key, property]) => [key, valueOf(property)])
    );
    return { id: page.id, ...properties };
  });
}

export async function POST(request: Request) {
  const notionKey = process.env.NOTION_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!notionKey) return NextResponse.json({ error: "Notion API credentials are not configured." }, { status: 500 });
  if (!geminiKey) return NextResponse.json({ error: "GEMINI_API_KEY is not configured in the production environment." }, { status: 500 });

  try {
    const body = await request.json();
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    if (!message) return NextResponse.json({ error: "Please enter a message." }, { status: 400 });
    if (message.length > 4000) return NextResponse.json({ error: "Message is too long. Please keep it under 4,000 characters." }, { status: 400 });

    const listings = await getListings(notionKey);
    const propertyContext = JSON.stringify(listings);
    const contents = [
      ...history.map((item: { role?: string; text?: string }) => ({
        role: item.role === "assistant" ? "model" : "user",
        parts: [{ text: String(item.text ?? "").slice(0, 3000) }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: `You are EstateAI, a professional and helpful real-estate assistant for a Ghana-based agency. Use only the property records supplied below when discussing available listings. Never invent property names, prices, locations, features, availability, or viewing slots. If a detail is missing, say it is not listed and ask a useful follow-up question. Prices are in Ghana cedis (GH₵) unless the record says otherwise. Be concise, polished, warm, and practical. Format replies for a customer-facing real estate platform: use short paragraphs, clear line breaks, and bold section labels where helpful. When listing properties, give each property its own numbered section with the property name, location, price, bedrooms and bathrooms on separate lines or concise bullet points. Never cram multiple listings into one paragraph. End with one relevant next-step question when appropriate.\n\nYou can qualify a customer who wants the agency to contact them or register their enquiry. Collect their full name, at least one contact method (email or phone), and their property interest (type and/or location). Ask one concise follow-up question at a time. Budget is optional. Do not invent or infer contact details. Only prepare a leadDraft when the customer clearly wants to be contacted or wants to register their enquiry AND the required name, contact method, and property interest are present in the conversation. Otherwise set leadDraft to null. Never claim a lead has been saved. The customer must review and explicitly click Save to CRM.\n\nReturn ONLY valid JSON with this exact shape: {"answer":"customer-facing response as plain text, using **bold** labels if useful and newline characters for line breaks","leadDraft":null} OR {"answer":"customer-facing response","leadDraft":{"name":"...","email":"... or empty string","phone":"... or empty string","interest":"...","budget":"... or empty string"}}. Do not include markdown fences or any extra keys.\n\nCURRENT PROPERTY RECORDS FROM NOTION:\n${propertyContext}`
          }]
        },
        contents,
        generationConfig: { temperature: 0.35, maxOutputTokens: 900, responseMimeType: "application/json" },
      }),
      cache: "no-store",
    });

    const result = await response.json();
    if (!response.ok) {
      const detail = result?.error?.message || `Gemini request failed (${response.status}).`;
      console.error("Gemini API error:", detail);
      return NextResponse.json({ error: "Gemini could not generate a response. Check the API key and model access." }, { status: 502 });
    }

    const raw = result?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("").trim();
    if (!raw) return NextResponse.json({ error: "Gemini returned an empty response. Please try again." }, { status: 502 });
    let parsed: { answer?: unknown; leadDraft?: unknown };
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.error("Gemini returned an invalid assistant JSON response.");
      return NextResponse.json({ error: "The assistant returned an invalid response. Please try again." }, { status: 502 });
    }
    const answer = typeof parsed.answer === "string" ? parsed.answer.trim() : "";
    if (!answer) return NextResponse.json({ error: "Gemini returned an empty response. Please try again." }, { status: 502 });
    const candidate = parsed.leadDraft && typeof parsed.leadDraft === "object" ? parsed.leadDraft as Record<string, unknown> : null;
    const leadDraft = candidate && typeof candidate.name === "string" && typeof candidate.interest === "string"
      && (typeof candidate.email === "string" || typeof candidate.phone === "string")
      ? {
          name: candidate.name.trim().slice(0, 160),
          email: typeof candidate.email === "string" ? candidate.email.trim().slice(0, 254) : "",
          phone: typeof candidate.phone === "string" ? candidate.phone.trim().slice(0, 50) : "",
          interest: candidate.interest.trim().slice(0, 1000),
          budget: typeof candidate.budget === "string" ? candidate.budget.trim().slice(0, 100) : "",
        }
      : null;
    return NextResponse.json({ answer, leadDraft, listingsUsed: listings.length });
  } catch (error) {
    console.error("Assistant request failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "The assistant could not complete that request. Please try again." }, { status: 502 });
  }
}
