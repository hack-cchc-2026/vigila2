#!/usr/bin/env node
// Registra el webhook de Kapso hacia la función whatsapp.
// Lee .env. No imprime claves ni teléfonos.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type PhoneNumber = { phone_number_id?: string; id?: string; status?: string; display_name?: string; name?: string };
type WebhookResponse = { data?: { url?: string }; error?: string };

function cargarEnv(ruta: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const linea of readFileSync(ruta, "utf8").split("\n")) {
    const t = linea.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    out[t.slice(0, i)] = t.slice(i + 1).trim();
  }
  return out;
}

const env: Record<string, string | undefined> = { ...cargarEnv(resolve(".env")), ...process.env };
const apiKey = env.KAPSO_API_KEY;
const phoneId = env.KAPSO_PHONE_NUMBER_ID;
const secreto = env.KAPSO_WEBHOOK_SECRET;
const webhookUrl = env.KAPSO_WEBHOOK_URL;

if (!apiKey) {
  console.error("Falta KAPSO_API_KEY en .env");
  process.exit(1);
}

const headers = { "X-API-Key": apiKey, "Content-Type": "application/json" };

const numeros = await fetch("https://api.kapso.ai/platform/v1/whatsapp/phone_numbers", { headers });
if (!numeros.ok) {
  console.error(`No pude listar números de Kapso (${numeros.status}). Revisa KAPSO_API_KEY.`);
  process.exit(1);
}
const lista = (await numeros.json()) as { data?: PhoneNumber[] };
const items = lista.data ?? [];
console.log(`Números conectados: ${items.length}`);
for (const n of items) {
  console.log(`- phone_number_id=${n.phone_number_id ?? n.id} estado=${n.status ?? "?"} nombre=${n.display_name ?? n.name ?? "?"}`);
}

const elegido = phoneId || items[0]?.phone_number_id || items[0]?.id;
if (!elegido) {
  console.error("No hay un número de WhatsApp conectado en este proyecto Kapso.");
  process.exit(1);
}
if (!phoneId) console.log(`Usaré phone_number_id=${elegido}. Cópialo a KAPSO_PHONE_NUMBER_ID en .env.`);

if (!webhookUrl) {
  console.log("Sin KAPSO_WEBHOOK_URL: no registré el webhook. Cuando el túnel HTTPS esté listo, agrégalo y vuelve a correr este script.");
  process.exit(0);
}
if (!secreto) {
  console.error("Falta KAPSO_WEBHOOK_SECRET en .env");
  process.exit(1);
}

const crear = await fetch(`https://api.kapso.ai/platform/v1/whatsapp/phone_numbers/${elegido}/webhooks`, {
  method: "POST",
  headers,
  body: JSON.stringify({
    whatsapp_webhook: {
      kind: "kapso",
      url: webhookUrl,
      secret_key: secreto,
      events: ["whatsapp.message.received"],
      active: true,
    },
  }),
});
const cuerpo = (await crear.json().catch(() => ({}))) as WebhookResponse;
if (!crear.ok) {
  console.error(`No pude registrar el webhook (${crear.status}): ${cuerpo.error ?? "error"}`);
  process.exit(1);
}
console.log(`Webhook registrado: ${cuerpo.data?.url ?? webhookUrl}`);
