// SNAPAROUND — verify-snap Edge Function (Phase 2)
//
// Receives a captured photo + the challenge prompt + difficulty, asks a vision model
// whether the photo matches, and applies the per-difficulty confidence gate in code.
// The AI key lives ONLY here (Supabase secret), never in the app bundle.
//
// Deploy: see supabase/functions/README.md
//   supabase secrets set OPENAI_API_KEY=sk-...
//   supabase functions deploy verify-snap

import { createClient } from "npm:@supabase/supabase-js@2.110.3";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
// Swappable without a code change; defaults to a cheap, vision-capable model.
const OPENAI_MODEL = Deno.env.get("OPENAI_MODEL") ?? "gpt-4o-mini";

// Supabase provides both of these to every Edge Function automatically. The service role
// key never leaves the server; it lets this function check tokens and call server-only RPCs.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const admin = SUPABASE_URL && SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  : null;

/** The signed-in player making this request, from their login token, or null. */
async function callerId(req: Request): Promise<string | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token || !admin) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user?.id) return null;
  return data.user.id;
}

// Difficulty confidence gates (Easy lenient, Medium strict).
const THRESHOLDS: Record<string, number> = { easy: 0.6, medium: 0.8 };

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

type Payload = { image_base64?: string; prompt?: string; difficulty?: string };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!OPENAI_API_KEY) return json({ error: "Server is missing OPENAI_API_KEY." }, 500);
  if (!admin) return json({ error: "Server is missing its Supabase settings." }, 500);

  // Only signed-in players. The gateway's JWT check alone isn't enough: the app's public
  // key passes it too, and it may be switched off for the newer API keys.
  const userId = await callerId(req);
  if (!userId) return json({ error: "Please sign in again." }, 401);

  let payload: Payload;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const prompt = payload.prompt?.trim();
  const imageBase64 = payload.image_base64;
  const difficulty = payload.difficulty === "medium" ? "medium" : "easy";
  if (!imageBase64 || !prompt) return json({ error: "Missing image or prompt." }, 400);

  const threshold = THRESHOLDS[difficulty] ?? 0.6;

  const systemPrompt = [
    "You are a strict but fair visual verifier for a photo game.",
    "You are given a target description and a player's photo.",
    "Decide whether the photo genuinely and clearly shows something matching the target.",
    "Judge the real scene only: reject screenshots, photos of screens, and drawings of the target.",
    "Respond with ONLY a JSON object (no markdown) of exactly this shape:",
    '{"match": boolean, "confidence": number, "reason": string}',
    "- match: true only if the photo clearly shows the target.",
    "- confidence: your certainty from 0 to 1.",
    "- reason: one short sentence a player would understand.",
  ].join(" ");

  const requestBody = {
    model: OPENAI_MODEL,
    temperature: 0,
    max_tokens: 200,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          { type: "text", text: `Target: "${prompt}". Does this photo match the target?` },
          {
            type: "image_url",
            image_url: { url: `data:image/jpeg;base64,${imageBase64}`, detail: "low" },
          },
        ],
      },
    ],
  };

  let aiResp: Response;
  try {
    aiResp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });
  } catch (_e) {
    return json({ error: "Could not reach the vision model." }, 502);
  }

  if (!aiResp.ok) {
    const detail = await aiResp.text();
    console.error("OpenAI error", aiResp.status, detail);
    return json({ error: `Vision model error (${aiResp.status}).` }, 502);
  }

  const data = await aiResp.json();
  const content: string = data?.choices?.[0]?.message?.content ?? "";

  let parsed: { match?: boolean; confidence?: number; reason?: string };
  try {
    parsed = JSON.parse(content);
  } catch {
    console.error("Unparseable model content:", content);
    return json({ error: "Could not parse the vision model response." }, 502);
  }

  const modelMatch = parsed.match === true;
  let confidence = Number(parsed.confidence);
  if (!Number.isFinite(confidence)) confidence = modelMatch ? 0.5 : 0;
  confidence = Math.max(0, Math.min(1, confidence));
  const reason = typeof parsed.reason === "string" ? parsed.reason : "";

  // The difficulty gate is enforced here, not by the model.
  const match = modelMatch && confidence >= threshold;

  return json({ match, confidence, reason });
});
