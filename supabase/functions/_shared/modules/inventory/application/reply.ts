// Cloud-native handler for foreman WhatsApp replies forwarded by the whatsapp function.
// Keeps the exact HTTP status contract (204, 400, 403, 409, 422) expected by inventory-link.ts.
import { z } from "npm:zod@3";
import { db } from "../../../infrastructure/supabase.ts";

const ConfirmReply = z.object({
  referencia: z.string().regex(/^[0-9A-F]{8}$/),
  tipo: z.literal("confirmar"),
  cantidad: z.number().int().positive().max(9999),
  destino: z.string().regex(/^P[1-9]\d?$/),
  material: z.string().min(1).max(80).optional(),
});

const DiscardReply = z.object({
  referencia: z.string().regex(/^[0-9A-F]{8}$/),
  tipo: z.literal("descartar"),
});

export const ForemanReply = z.discriminatedUnion("tipo", [ConfirmReply, DiscardReply]);
export type ForemanReply = z.infer<typeof ForemanReply>;

export interface ReplyStore {
  findPendingQuestion(reference: string): Promise<{
    id: string;
    case_id: string | null;
    zone_id: string | null;
    text?: string | null;
    options?: unknown;
    answered_at: string | null;
  } | null>;
  confirmExit(params: {
    questionId: string;
    caseId: string | null;
    zoneId: string | null;
    material: string;
    reference: string;
    quantity: number;
    destination: string;
  }): Promise<void>;
  discardExit(params: {
    questionId: string;
    caseId: string | null;
    reference: string;
  }): Promise<void>;
}

export function inferMaterial(question: { text?: string | null; options?: unknown }, explicit?: string): string {
  if (explicit) return explicit;
  if (question.options && typeof question.options === "object" && !Array.isArray(question.options)) {
    const opt = (question.options as Record<string, unknown>).material;
    if (typeof opt === "string" && opt.trim()) return opt.trim();
  }
  const text = (question.text ?? "").toLowerCase();
  if (/cemento|saco/.test(text)) return "cemento-especial-25kg";
  if (/fierro|barra|acero/.test(text)) return "fierro-a630-12mm";
  return "plancha-yeso-carton-15mm";
}

function equalTokens(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function createSupabaseStore(): ReplyStore {
  const sb = db();
  return {
    async findPendingQuestion(reference) {
      const prefix = reference.toLowerCase();
      // `id` is uuid, so PostgREST rejects `id.ilike`. Match the 8-char WhatsApp prefix in code.
      const { data, error } = await sb
        .from("questions")
        .select("id, case_id, zone_id, text, options, answered_at")
        .eq("agent", "inventory")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []).find((row) =>
        String(row.id).toLowerCase().startsWith(prefix) ||
        String(row.case_id ?? "").toLowerCase().startsWith(prefix)
      ) ?? null;
    },
    async confirmExit({ questionId, caseId, zoneId, material, reference, quantity, destination }) {
      const now = new Date().toISOString();
      const { error: qErr } = await sb
        .from("questions")
        .update({ answer: `${quantity} ${destination}`, answered_at: now })
        .eq("id", questionId)
        .is("answered_at", null);
      if (qErr) throw qErr;

      const { error: mErr } = await sb.from("stock_movements").insert({
        material,
        zone_id: zoneId,
        quantity: -quantity,
        origin: "voucher",
        confirmed: true,
        confirmed_at: now,
        evidence: `whatsapp:${reference}:${destination}`,
      });
      if (mErr) throw mErr;

      await sb.from("audit_log").insert({
        agent: "inventory",
        case_id: caseId,
        action: "foreman_reply_confirmed",
        data: { reference, quantity, destination },
        because: `Confirmed via WhatsApp (${reference})`,
      });
    },
    async discardExit({ questionId, caseId, reference }) {
      const now = new Date().toISOString();
      const { error: qErr } = await sb
        .from("questions")
        .update({ answer: "NO", answered_at: now })
        .eq("id", questionId)
        .is("answered_at", null);
      if (qErr) throw qErr;

      await sb.from("audit_log").insert({
        agent: "inventory",
        case_id: caseId,
        action: "foreman_reply_discarded",
        data: { reference },
        because: `Discarded via WhatsApp (${reference})`,
      });
    },
  };
}

export async function handleForemanReply(
  req: Request,
  options?: { expectedToken?: string; store?: ReplyStore },
): Promise<Response> {
  const expected = options?.expectedToken ?? Deno.env.get("INVENTORY_LINK_TOKEN")?.trim() ?? "";
  const provided = req.headers.get("x-inventory-token")?.trim() ?? "";
  if (!expected || expected.length < 32 || !equalTokens(expected, provided)) {
    return new Response(null, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ForemanReply.safeParse(body);
  if (!parsed.success) {
    const isQuantity = parsed.error.issues.some((i) => i.path.includes("cantidad"));
    return new Response(null, { status: isQuantity ? 422 : 400 });
  }

  const store = options?.store ?? createSupabaseStore();
  const question = await store.findPendingQuestion(parsed.data.referencia);
  if (!question || question.answered_at !== null) {
    return new Response(null, { status: 409 });
  }

  if (parsed.data.tipo === "confirmar") {
    await store.confirmExit({
      questionId: question.id,
      caseId: question.case_id,
      zoneId: question.zone_id,
      material: inferMaterial(question, parsed.data.material),
      reference: parsed.data.referencia,
      quantity: parsed.data.cantidad,
      destination: parsed.data.destino,
    });
  } else {
    await store.discardExit({
      questionId: question.id,
      caseId: question.case_id,
      reference: parsed.data.referencia,
    });
  }

  return new Response(null, { status: 204 });
}
