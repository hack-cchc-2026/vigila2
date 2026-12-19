const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;

export async function scanDocument(image: string) {
  if (!base) return null;
  const response = await fetch(`${base}/functions/v1/document-processing`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      caseId: "demo-scan",
      agent: "document-processing",
      request: "scan_document",
      context: { image },
    }),
  });
  if (!response.ok) throw new Error(`document-processing ${response.status}`);
  return response.json();
}
