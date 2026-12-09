// Try the photo checker's AI on your own computer, with the exact code verify-snap runs
// (supabase/functions/verify-snap/judge.ts), before changing the live settings.
//
//   $env:AI_API_KEY = "your key"            (PowerShell; nothing is saved)
//   npm run try-model -- photo.jpg "something red"
//
// AI_BASE_URL and AI_MODEL are optional, as in the function: without them it uses Gemini
// Flash-Lite. The app sends a photo about 1024 px wide (100-300 KB); like verify-snap, this
// refuses anything over about 1.5 MB, so use a smaller copy of a full-size camera photo.
// Each run is one paid (or free-tier) call to the provider.

import { readFileSync } from "node:fs";
import {
  type AiSettings,
  DEFAULT_AI_BASE_URL,
  DEFAULT_AI_MODEL,
  judge,
  MATCH_THRESHOLD,
} from "../supabase/functions/verify-snap/judge.ts";

// Returns the exit code. (Calling process.exit() straight away can crash Node on Windows.)
async function main(): Promise<number> {
  const [photoPath, target] = process.argv.slice(2);
  if (!photoPath || !target) {
    console.error('Usage: npm run try-model -- <photo.jpg> "<target, e.g. something red>"');
    return 1;
  }

  const apiKey = process.env.AI_API_KEY ?? "";
  if (!apiKey) {
    console.error('Set AI_API_KEY in this terminal first, e.g. $env:AI_API_KEY = "your key"');
    return 1;
  }

  let photo: Buffer;
  try {
    photo = readFileSync(photoPath);
  } catch {
    console.error(`Couldn't open ${photoPath}.`);
    return 1;
  }
  if (photo[0] !== 0xff || photo[1] !== 0xd8) {
    console.error("That file isn't a JPEG. verify-snap only accepts JPEG photos.");
    return 1;
  }
  // Same limit as MAX_PHOTO_BASE64_CHARS in verify-snap/index.ts.
  const base64 = photo.toString("base64");
  if (base64.length > 2_000_000) {
    const mb = (photo.length / 1024 / 1024).toFixed(1);
    console.error(
      `That photo is ${mb} MB. verify-snap refuses anything over about 1.5 MB; the app sends ` +
        "about 1024 px wide. Try a smaller copy, e.g. Paint's Resize, or a photo from your phone.",
    );
    return 1;
  }

  const ai: AiSettings = {
    apiKey,
    baseUrl: (process.env.AI_BASE_URL || DEFAULT_AI_BASE_URL).replace(/\/+$/, ""),
    model: process.env.AI_MODEL || DEFAULT_AI_MODEL,
    timeoutMs: 20_000,
  };

  console.log(`Asking ${ai.model} at ${ai.baseUrl}`);
  console.log(`Photo: ${photoPath} (${Math.round(photo.length / 1024)} KB), target: ${JSON.stringify(target)}`);

  const started = Date.now();
  const result = await judge(ai, base64, target);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);

  if (!result.ok) {
    console.log(`\nFailed after ${seconds}s: ${result.error}`);
    console.log(
      result.handBack
        ? "In the app, the player would get this try back."
        : "In the app, this would count as a miss.",
    );
    return 1;
  }
  console.log(`\n${result.match ? "MATCH" : "NO MATCH"} in ${seconds}s`);
  console.log(`Confidence ${result.confidence} (a match needs ${MATCH_THRESHOLD} or more)`);
  console.log(`Reason: ${result.reason}`);
  return 0;
}

process.exitCode = await main();
