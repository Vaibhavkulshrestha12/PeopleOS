import { getToken, startAuthorization, UserAuthorizationRequiredError } from "@vercel/connect";
import { auth } from "../../../../auth.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const connector = "upstash-redis/people-os";
const scopes = ["openid", "profile", "email", "public_metadata", "private_metadata", "offline_access"];
const mcpUrl = "https://mcp.upstash.com/mcp?features=redis";

function identity(session) {
  return String(session?.user?.id || session?.user?.email || "").trim().toLowerCase();
}

async function mcpRequest(token, sessionId, payload) {
  const response = await fetch(mcpUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...(sessionId ? { "Mcp-Session-Id": sessionId } : {}),
    },
    body: JSON.stringify(payload),
    cache: "no-store",
    redirect: "error",
  });
  const nextSessionId = response.headers.get("mcp-session-id") || sessionId;
  const body = await response.text();
  if (!response.ok) throw new Error(`Upstash MCP returned HTTP ${response.status}.`);
  const dataLines = body.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim());
  const jsonText = dataLines.length ? dataLines.join("\n") : body;
  return { result: jsonText ? JSON.parse(jsonText) : null, sessionId: nextSessionId };
}

async function listDatabases(token) {
  const initialized = await mcpRequest(token, null, {
    jsonrpc: "2.0", id: 1, method: "initialize",
    params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "peopleos", version: "0.2.0" } },
  });
  if (initialized.result?.error) throw new Error("Upstash MCP initialization failed.");
  const sessionId = initialized.sessionId;
  await mcpRequest(token, sessionId, { jsonrpc: "2.0", method: "notifications/initialized" });
  const response = await mcpRequest(token, sessionId, {
    jsonrpc: "2.0", id: 2, method: "tools/call",
    params: { name: "redis_list_databases", arguments: {} },
  });
  if (response.result?.error || response.result?.result?.isError) throw new Error("Upstash could not list Redis databases for this account.");
  const result = response.result?.result;
  const content = result?.structuredContent ?? result?.content?.find((item) => item.type === "text")?.text ?? result;
  if (typeof content === "string") {
    try { return JSON.parse(content); } catch { return { summary: content }; }
  }
  return content;
}

export async function GET(request) {
  const session = await auth();
  const userId = identity(session);
  if (!userId) return Response.json({ error: "Sign in before connecting Upstash." }, { status: 401 });

  const params = { subject: { type: "user", id: userId }, scopes };
  try {
    const token = await getToken(connector, params);
    const databases = await listDatabases(token);
    return Response.json({ connected: true, connector, databases });
  } catch (error) {
    if (error instanceof UserAuthorizationRequiredError || error?.code === "user_authorization_required") {
      try {
        const callbackUrl = new URL("/integrations/upstash", request.nextUrl.origin).toString();
        const authorization = await startAuthorization(connector, params, { callbackUrl });
        return Response.json({ connected: false, authorizationUrl: authorization.url });
      } catch (authorizationError) {
        console.error("Upstash authorization setup failed:", authorizationError);
        return Response.json({ error: "Could not start Upstash authorization. Check the Vercel connector attachment and try again." }, { status: 502 });
      }
    }
    console.error("Upstash database listing failed:", error);
    return Response.json({ error: "Could not reach Upstash. Check the Vercel connector and your Upstash authorization." }, { status: 502 });
  }
}
