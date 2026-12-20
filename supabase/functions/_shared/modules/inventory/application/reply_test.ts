import { assertEquals } from "jsr:@std/assert";
import { handleForemanReply, type ReplyStore } from "./reply.ts";

const TOKEN = "a".repeat(32);

function makeStore(pending: {
  id: string;
  case_id: string | null;
  zone_id: string | null;
  text?: string | null;
  options?: unknown;
  answered_at: string | null;
} | null) {
  const calls: string[] = [];
  const store: ReplyStore = {
    findPendingQuestion: () => Promise.resolve(pending),
    confirmExit: ({ material, reference, quantity, destination }) => {
      calls.push(`confirm:${material}:${reference}:${quantity}:${destination}`);
      return Promise.resolve();
    },
    discardExit: ({ reference }) => {
      calls.push(`discard:${reference}`);
      return Promise.resolve();
    },
  };
  return { store, calls };
}

Deno.test("rejects missing or invalid token with 403", async () => {
  const req = new Request("http://localhost/inventory", {
    method: "POST",
    headers: { "content-type": "application/json", "x-inventory-token": "wrong" },
    body: JSON.stringify({ referencia: "A1B2C3D4", tipo: "descartar" }),
  });
  const res = await handleForemanReply(req, { expectedToken: TOKEN, store: makeStore(null).store });
  assertEquals(res.status, 403);
});

Deno.test("confirms pending foreman reply and infers cement from question text", async () => {
  const { store, calls } = makeStore({
    id: "a1b2c3d4-0000-0000-0000-000000000001",
    case_id: "a1b2c3d4-0000-0000-0000-000000000001",
    zone_id: "acopio-a",
    text: "En Acopio A se ven 15 sacos de cemento menos.",
    answered_at: null,
  });
  const req = new Request("http://localhost/inventory", {
    method: "POST",
    headers: { "content-type": "application/json", "x-inventory-token": TOKEN },
    body: JSON.stringify({ referencia: "A1B2C3D4", tipo: "confirmar", cantidad: 15, destino: "P2" }),
  });
  const res = await handleForemanReply(req, { expectedToken: TOKEN, store });
  assertEquals(res.status, 204);
  assertEquals(calls, ["confirm:cemento-especial-25kg:A1B2C3D4:15:P2"]);
});

Deno.test("returns 409 when question is already answered", async () => {
  const { store, calls } = makeStore({
    id: "a1b2c3d4-0000-0000-0000-000000000001",
    case_id: "a1b2c3d4-0000-0000-0000-000000000001",
    zone_id: "acopio-a",
    answered_at: "2026-12-19T20:00:00Z",
  });
  const req = new Request("http://localhost/inventory", {
    method: "POST",
    headers: { "content-type": "application/json", "x-inventory-token": TOKEN },
    body: JSON.stringify({ referencia: "A1B2C3D4", tipo: "descartar" }),
  });
  const res = await handleForemanReply(req, { expectedToken: TOKEN, store });
  assertEquals(res.status, 409);
  assertEquals(calls, []);
});

Deno.test("returns 422 on out-of-range quantity", async () => {
  const { store } = makeStore(null);
  const req = new Request("http://localhost/inventory", {
    method: "POST",
    headers: { "content-type": "application/json", "x-inventory-token": TOKEN },
    body: JSON.stringify({ referencia: "A1B2C3D4", tipo: "confirmar", cantidad: 0, destino: "P2" }),
  });
  const res = await handleForemanReply(req, { expectedToken: TOKEN, store });
  assertEquals(res.status, 422);
});
