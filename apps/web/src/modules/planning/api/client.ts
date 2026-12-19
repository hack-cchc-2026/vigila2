const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;

export async function askPlanning(body: unknown) {
  if (!base) return null;
  const response = await fetch(`${base}/functions/v1/planning`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`planning ${response.status}`);
  return response.json();
}
