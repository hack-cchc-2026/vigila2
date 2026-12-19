const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;

export async function askInventory(body: unknown) {
  if (!base) return null;
  const response = await fetch(`${base}/functions/v1/inventory`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`inventory ${response.status}`);
  return response.json();
}
