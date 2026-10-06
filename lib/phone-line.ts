/**
 * Connects a business's own phone line (SIP trunk from Netgsm, Verimor, …) to
 * its Vapi assistant. Server-only. Vapi needs the SIP gateway as a numeric
 * IPv4 address, so a hostname is resolved first. The SIP password goes into
 * the Vapi credential and is never stored by us.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const VAPI_API = "https://api.vapi.ai";

/** Vapi's SIP signalling IPs (US) — the carrier must allow these. */
export const VAPI_SIP_IPS = ["44.229.228.186/32", "44.238.177.138/32"];

/** Where the carrier should send inbound calls for this number. */
export const inboundSipUri = (number: string, credentialId: string) => `${number}@${credentialId}.sip.vapi.ai`;

async function vapi<T>(method: "POST" | "PATCH", path: string, body: unknown): Promise<{ data?: T; error?: string }> {
  const key = process.env.VAPI_API_KEY;
  if (!key) return { error: "VAPI_API_KEY is not set" };
  const res = await fetch(`${VAPI_API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "solenne-app" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as T & { message?: unknown };
  if (!res.ok) {
    const msg = Array.isArray(json.message) ? json.message.join("; ") : String(json.message ?? res.status);
    console.error(`[phone-line] ${method} ${path} → ${res.status} ${msg}`);
    return { error: msg };
  }
  return { data: json };
}

/** "sip.provider.com:5060" | "1.2.3.4" → { ip, port }. Null if it can't be resolved to IPv4. */
export async function resolveGateway(server: string): Promise<{ ip: string; port?: number } | null> {
  const m = server.trim().replace(/^sips?:/i, "").match(/^\[?([^\]/:]+)\]?(?::(\d{2,5}))?$/);
  if (!m) return null;
  const [, host, portText] = m;
  const port = portText ? Number(portText) : undefined;
  if (isIP(host) === 4) return { ip: host, port };
  try {
    const { address } = await lookup(host, { family: 4 });
    return { ip: address, port };
  } catch {
    return null;
  }
}

export interface LineInput {
  number: string; // E.164
  server: string;
  username: string;
  /** empty = keep the existing credential's password */
  password: string;
  assistantId: string;
  label: string;
}

export interface LineState {
  credentialId: string | null;
  phoneNumberId: string | null;
}

/**
 * Creates or updates the Vapi credential + BYO phone number and attaches the
 * number to the assistant. Returns the ids to store, or an error code.
 */
export async function connectLine(input: LineInput, current: LineState): Promise<{ ids?: LineState; error?: "server" | "password" | "vapi" }> {
  const gateway = await resolveGateway(input.server);
  if (!gateway) return { error: "server" };

  const credentialBody = {
    gateways: [{ ...gateway, inboundEnabled: true, outboundEnabled: true }],
    ...(input.password ? { outboundAuthenticationPlan: { authUsername: input.username, authPassword: input.password } } : {}),
    outboundLeadingPlusEnabled: true,
  };

  let credentialId = current.credentialId;
  if (credentialId) {
    const { error } = await vapi("PATCH", `/credential/${credentialId}`, credentialBody);
    if (error) return { error: "vapi" };
  } else {
    if (!input.password) return { error: "password" };
    const { data, error } = await vapi<{ id: string }>("POST", "/credential", { provider: "byo-sip-trunk", name: `${input.label} SIP`.slice(0, 40), ...credentialBody });
    if (error || !data?.id) return { error: "vapi" };
    credentialId = data.id;
  }

  const numberBody = { number: input.number, credentialId, assistantId: input.assistantId, numberE164CheckEnabled: false, name: input.label.slice(0, 40) };
  let phoneNumberId = current.phoneNumberId;
  if (phoneNumberId) {
    const { error } = await vapi("PATCH", `/phone-number/${phoneNumberId}`, numberBody);
    if (error) return { error: "vapi" };
  } else {
    const { data, error } = await vapi<{ id: string }>("POST", "/phone-number", { provider: "byo-phone-number", ...numberBody });
    if (error || !data?.id) return { error: "vapi" };
    phoneNumberId = data.id;
  }
  return { ids: { credentialId, phoneNumberId } };
}
