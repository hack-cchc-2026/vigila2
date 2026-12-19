// Cliente Supabase con service role, solo para Edge Functions.
// Las claves vienen de `supabase secrets` o del .env local: nunca en el repo.
import { createClient } from "jsr:@supabase/supabase-js@2";

export function db() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}
