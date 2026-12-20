const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export async function askCaseManagement(body: unknown) {
  if (!base || !anon) return null;
  const response = await fetch(`${base}/functions/v1/case-management`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${anon}`,
      apikey: anon,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`case-management ${response.status}`);
  return response.json();
}
