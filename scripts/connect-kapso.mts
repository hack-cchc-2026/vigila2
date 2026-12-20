#!/usr/bin/env node
// Registers the Kapso webhook pointing to the whatsapp function.
// Reads .env. Never prints keys or phone numbers.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type PhoneNumber = { phone_number_id?: string; id?: string; status?: string; display_name?: string; name?: string };
type WebhookResponse = { data?: { url?: string }; error?: string };

function loadEnv(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    out[t.slice(0, i)] = t.slice(i + 1).trim();
  }
  return out;
}

const env: Record<string, string | undefined> = { ...loadEnv(resolve(".env")), ...process.env };
const apiKey = env.KAPSO_API_KEY;
const phoneId = env.KAPSO_PHONE_NUMBER_ID;
const secret = env.KAPSO_WEBHOOK_SECRET;
const webhookUrl = env.KAPSO_WEBHOOK_URL;

if (!apiKey) {
  console.error("Falta KAPSO_API_KEY en .env");
  process.exit(1);
}

const headers = { "X-API-Key": apiKey, "Content-Type": "application/json" };

const numbers = await fetch("https://api.kapso.ai/platform/v1/whatsapp/phone_numbers", { headers });
if (!numbers.ok) {
  console.error(`No pude listar números de Kapso (${numbers.status}). Revisa KAPSO_API_KEY.`);
  process.exit(1);
}
const list = (await numbers.json()) as { data?: PhoneNumber[] };
const items = list.data ?? [];
console.log(`Números conectados: ${items.length}`);
for (const n of items) {
  console.log(`- phone_number_id=${n.phone_number_id ?? n.id} estado=${n.status ?? "?"} nombre=${n.display_name ?? n.name ?? "?"}`);
}

const chosen = phoneId || items[0]?.phone_number_id || items[0]?.id;
if (!chosen) {
  console.error("No hay un número de WhatsApp conectado en este proyecto Kapso.");
  process.exit(1);
}
if (!phoneId) console.log(`Usaré phone_number_id=${chosen}. Cópialo a KAPSO_PHONE_NUMBER_ID en .env.`);

if (!webhookUrl) {
  console.log("Sin KAPSO_WEBHOOK_URL: no registré el webhook. Cuando el túnel HTTPS esté listo, agrégalo y vuelve a correr este script.");
  process.exit(0);
}
if (!secret) {
  console.error("Falta KAPSO_WEBHOOK_SECRET en .env");
  process.exit(1);
}

const created = await fetch(`https://api.kapso.ai/platform/v1/whatsapp/phone_numbers/${chosen}/webhooks`, {
  method: "POST",
  headers,
  body: JSON.stringify({
    whatsapp_webhook: {
      kind: "kapso",
      url: webhookUrl,
      secret_key: secret,
      events: ["whatsapp.message.received"],
      active: true,
    },
  }),
});
const body = (await created.json().catch(() => ({}))) as WebhookResponse;
if (!created.ok) {
  console.error(`No pude registrar el webhook (${created.status}): ${body.error ?? "error"}`);
  process.exit(1);
}
console.log(`Webhook registrado: ${body.data?.url ?? webhookUrl}`);
