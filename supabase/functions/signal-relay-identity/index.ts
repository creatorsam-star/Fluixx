import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { importJWK, SignJWT } from "npm:jose@5.10.0";

const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "A valid FLUIXX session is required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const privateJwkJson = Deno.env.get("E2EE_RELAY_PRIVATE_JWK");
  const kid = Deno.env.get("E2EE_RELAY_KID");
  const issuer = Deno.env.get("E2EE_RELAY_ISSUER");
  const audience = Deno.env.get("E2EE_RELAY_AUDIENCE");
  const publishableKey = Deno.env.get("E2EE_RELAY_PUBLISHABLE_KEY");
  const environment = Deno.env.get("E2EE_RELAY_ENVIRONMENT");
  if (!supabaseUrl || !anonKey || !privateJwkJson || !kid || !issuer || !audience || !publishableKey ||
      (environment !== "sandbox" && environment !== "production")) {
    return json({ error: "The E2EE identity service is not configured." }, 503);
  }

  const auth = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user || data.user.aud !== "authenticated") {
    return json({ error: "Your FLUIXX session is invalid. Sign in again." }, 401);
  }

  const request = await req.json().catch(() => null);
  if (!request || typeof request !== "object" ||
      request.environment !== environment ||
      request.publishableKey !== publishableKey ||
      !["register", "refresh", "recover"].includes(request.purpose) ||
      (request.assurance !== undefined && request.assurance !== "normal") ||
      request.migration !== undefined) {
    return json({ error: "The E2EE identity request is not permitted." }, 400);
  }

  try {
    const privateJwk = JSON.parse(privateJwkJson);
    if (privateJwk.kty !== "EC" || privateJwk.crv !== "P-256" || typeof privateJwk.d !== "string") {
      return json({ error: "The E2EE signing key is invalid." }, 500);
    }
    const key = await importJWK(privateJwk, "ES256");
    const now = Math.floor(Date.now() / 1000);
    const assertion = await new SignJWT({
      token_use: "identity",
      purpose: request.purpose,
      assurance: "normal",
    })
      .setProtectedHeader({ alg: "ES256", typ: "JWT", kid })
      .setIssuer(issuer)
      .setAudience(audience)
      .setSubject(data.user.id)
      .setIssuedAt(now)
      .setNotBefore(now)
      .setExpirationTime(now + 300)
      .setJti(crypto.randomUUID())
      .sign(key);
    return json({ assertion });
  } catch {
    return json({ error: "Could not issue an E2EE identity assertion." }, 500);
  }
});
