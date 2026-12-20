// Supabase client with the service role, for Edge Functions only.
// Keys come from `supabase secrets` or the local .env: never from the repo.
import { createClient } from "jsr:@supabase/supabase-js@2";

export function db() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}
