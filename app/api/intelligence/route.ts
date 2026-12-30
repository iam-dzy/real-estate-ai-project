import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type IntelligenceBody = {
  question?: string;
  currentPage?: string;
  metrics?: Record<string, number>;
  leads?: Array<Record<string, unknown>>;
  properties?: Array<Record<string, unknown>>;
  viewings?: Array<Record<string, unknown>>;
  agents?: Array<Record<string, unknown>>;
};

export async function POST(request: Request) {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return NextResponse.json({ error: "Gemini credentials are not configured." }, { status: 500 });
  }

  try {
    const body = await request.json() as IntelligenceBody;
    const question = typeof body.question === "string" ? body.question.trim() : "";
    if (!question) return NextResponse.json({ error: "Enter a question for RevoAI." }, { status: 400 });
    if (question.length > 2000) return NextResponse.json({ error: "Please keep your question under 2,000 characters." }, { status: 400 });

    const context = {
      currentPage: typeof body.currentPage === "string" ? body.currentPage.slice(0, 80) : "Intelligence",
      metrics: body.metrics ?? {},
      leads: Array.isArray(body.leads) ? body.leads.slice(0, 100) : [],
      properties: Array.isArray(body.properties) ? body.properties.slice(0, 100) : [],
      viewings: Array.isArray(body.viewings) ? body.viewings.slice(0, 100) : [],
      agents: Array.isArray(body.agents) ? body.agents.slice(0, 100) : [],
    };

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: `You are RevoAI, the business intelligence and operations assistant inside RevoEstate, an intelligent real estate operations platform. Answer the manager's question using only the supplied CRM context. The metrics are calculated from the current CRM records. Do not invent records, trends, conversion rates, causes, market conditions, dates, or performance claims. If there is not enough information, say what is missing. Distinguish facts from recommendations. Be concise, practical and specific. Use Ghana cedis (GH₵) only when a supplied value includes it. You may explain how existing RevoEstate features work: leads can be reviewed and approved or rejected; agents can be assigned to leads, properties and viewings; viewing requests can be approved or rejected; new leads can receive a next follow-up date where the database supports it. Do not claim that notifications are sent externally or that follow-up reminders are automatically delivered. Never claim to have changed a CRM record, assigned an agent, contacted a customer or performed an action. Recommend human review for important decisions. Use short headings and bullet points when useful.\n\nCURRENT REVOESTATE CRM CONTEXT (JSON):\n${JSON.stringify(context)}`
          }]
        },
        contents: [{ role: "user", parts: [{ text: question }] }],
        generationConfig: { temperature: 0.25, maxOutputTokens: 1100 }
      }),
      cache: "no-store",
    });

    const result = await response.json();
    if (!response.ok) {
      console.error("RevoAI Gemini error:", result?.error?.message || response.status);
      return NextResponse.json({ error: "RevoAI could not generate an analysis. Please try again." }, { status: 502 });
    }
    const answer = result?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("").trim();
    if (!answer) return NextResponse.json({ error: "RevoAI returned an empty response. Please try again." }, { status: 502 });
    return NextResponse.json({ answer });
  } catch (error) {
    console.error("RevoAI intelligence request failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to complete the intelligence request." }, { status: 502 });
  }
}
