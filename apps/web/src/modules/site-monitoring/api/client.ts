const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;

export async function askSiteMonitoring(body: unknown) {
  if (!base) return null;
  const response = await fetch(`${base}/functions/v1/site-monitoring`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`site-monitoring ${response.status}`);
  return response.json();
}
