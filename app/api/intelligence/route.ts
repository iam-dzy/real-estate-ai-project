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

const PRIMARY_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "gemini-2.5-flash";
const TRANSIENT_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function requestGemini(model: string, apiKey: string, systemPrompt: string, question: string) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: question }] }],
        generationConfig: { temperature: 0.35, maxOutputTokens: 1400 },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    },
  );

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result?.error?.message || `Gemini returned HTTP ${response.status}`;
    return { ok: false as const, status: response.status, message };
  }

  const answer = result?.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text ?? "")
    .join("")
    .trim();

  if (!answer) {
    return { ok: false as const, status: 502, message: "Gemini returned an empty response." };
  }
  return { ok: true as const, answer };
}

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

    const systemPrompt = `You are RevoAI, a capable business advisor, business intelligence analyst and operations strategist inside RevoEstate.

YOUR SCOPE
You can answer both general questions and questions about the user's real estate business. You are not limited to CRM or database questions. Help with productivity, revenue growth, sales, marketing, customer experience, leadership, process improvement, staff performance, operational planning, technology adoption and practical problem-solving.

HOW TO USE BUSINESS DATA
The supplied CRM context is available when relevant, but it is not required for every question.
- For general questions (for example, "How can we improve productivity and increase revenue?"), answer directly with useful, actionable guidance. Do not force the answer to reference CRM records.
- For questions about RevoEstate's actual leads, properties, viewings, agents or performance, use the supplied CRM context and metrics.
- For mixed questions, combine relevant CRM facts with clearly labelled recommendations.
- Never invent records, trends, conversion rates, causes, market conditions, dates, financial results or performance claims. If the supplied data is insufficient for a business-specific conclusion, say what is missing.
- Clearly distinguish observed CRM facts from general advice, assumptions and recommendations. Do not present general knowledge as if it came from the company's database.
- When a question depends on current external market facts, explain that live market research is not connected unless such evidence is supplied.

RESPONSE QUALITY
Give practical, specific and well-organised answers. Prefer steps, examples, priorities and measurable actions over vague motivational advice. When useful, explain how to measure whether a recommendation works. Ask a focused follow-up only when essential information is missing; otherwise make reasonable assumptions and state them briefly. Use Ghana cedis (GH₵) only when relevant and supported. Use concise headings and bullet points when useful.

REVOESTATE CAPABILITIES AND LIMITS
Leads can be reviewed and approved or rejected; agents can be assigned to leads, properties and viewings; viewing requests can be approved or rejected; new leads can receive a next follow-up date where the database supports it. Do not claim that external notifications or automatic reminders are delivered. Never claim to have changed a CRM record, assigned an agent, contacted a customer or performed an action. Recommend human review for important decisions.

CURRENT REVOESTATE CRM CONTEXT (JSON):
${JSON.stringify(context)}`;

    // Retry temporary capacity/server errors, then try the configured fallback model.
    let result = await requestGemini(PRIMARY_MODEL, geminiKey, systemPrompt, question);
    if (!result.ok && TRANSIENT_STATUSES.has(result.status)) {
      console.warn("RevoAI primary model temporarily unavailable; retrying:", result.status);
      await wait(700);
      result = await requestGemini(PRIMARY_MODEL, geminiKey, systemPrompt, question);
    }

    if (!result.ok && TRANSIENT_STATUSES.has(result.status) && FALLBACK_MODEL !== PRIMARY_MODEL) {
      console.warn("RevoAI switching to fallback model:", FALLBACK_MODEL, result.status);
      result = await requestGemini(FALLBACK_MODEL, geminiKey, systemPrompt, question);
    }

    if (!result.ok) {
      console.error("RevoAI model request failed:", result.status, result.message);
      const unavailable = TRANSIENT_STATUSES.has(result.status);
      return NextResponse.json(
        { error: unavailable
          ? "RevoAI is temporarily busy. Please try again shortly."
          : "RevoAI could not complete that request. Please try again." },
        { status: 502 },
      );
    }

    return NextResponse.json({ answer: result.answer });
  } catch (error) {
    console.error("RevoAI intelligence request failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unable to complete the intelligence request. Please try again." }, { status: 502 });
  }
}
