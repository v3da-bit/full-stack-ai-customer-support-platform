/** Shared OpenAI embeddings and Chroma v2 transport. No implicit demo fallback. */
export function chunkText(text: string, size = 1000, overlap = 200): string[] {
  if (size < 1 || overlap < 0 || overlap >= size) throw new Error("Invalid chunk size or overlap");
  const normalized = text.replace(/\u0000/g, "").trim();
  const chunks: string[] = [];
  for (let start = 0; start < normalized.length; start += size - overlap) {
    chunks.push(normalized.slice(start, start + size));
    if (start + size >= normalized.length) break;
  }
  return chunks;
}

export async function openai<T>(path: string, body: unknown): Promise<T> {
  const key = process.env.OPENAI_API_KEY;
  if (!key || /dummy|your-openai|placeholder|sk-test/.test(key)) {
    throw new Error("Configure a valid OPENAI_API_KEY in the API and worker environments");
  }
  const response = await fetch(`https://api.openai.com/v1/${path}`, {
    method: "POST",
    signal: AbortSignal.timeout(60_000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error(
      `OpenAI request failed (${response.status}); check provider credentials, quota, and model access`,
    );
  return (await response.json()) as T;
}

export async function embed(texts: string[]): Promise<number[][]> {
  const response = await openai<{ data: { index: number; embedding: number[] }[] }>("embeddings", {
    model: process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small",
    input: texts,
  });
  if (response.data.length !== texts.length) throw new Error("Embedding response length mismatch");
  return response.data.sort((a, b) => a.index - b.index).map((item) => item.embedding);
}

const base = (): string =>
  `${process.env.CHROMA_URL ?? "http://localhost:8000"}/api/v2/tenants/default_tenant/databases/default_database/collections`;
async function chroma<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${base()}${path}`, {
    method: "POST",
    signal: AbortSignal.timeout(30_000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Vector database request failed (${response.status})`);
  return (await response.json()) as T;
}
export async function collection(organizationId: string): Promise<string> {
  const result = await chroma<{ id: string }>("", {
    name: `org-${organizationId}`,
    get_or_create: true,
    metadata: { "hnsw:space": "cosine" },
  });
  return result.id;
}
export async function indexChunks(
  organizationId: string,
  documentId: string,
  texts: string[],
): Promise<string[]> {
  const id = await collection(organizationId);
  const ids = texts.map((_, index) => `${documentId}-${index}`);
  for (let offset = 0; offset < texts.length; offset += 32) {
    const batch = texts.slice(offset, offset + 32);
    await chroma(`/${id}/upsert`, {
      ids: ids.slice(offset, offset + 32),
      documents: batch,
      embeddings: await embed(batch),
      metadatas: batch.map(() => ({ documentId })),
    });
  }
  return ids;
}
export async function deleteVectors(organizationId: string, documentId: string): Promise<void> {
  const id = await collection(organizationId);
  await chroma(`/${id}/delete`, { where: { documentId } });
}
export async function retrieve(
  organizationId: string,
  query: string,
): Promise<{ vectorId: string; score: number }[]> {
  const id = await collection(organizationId);
  const result = await chroma<{ ids: string[][]; distances: number[][] }>(`/${id}/query`, {
    query_embeddings: await embed([query]),
    n_results: 5,
    include: ["distances"],
  });
  return (result.ids[0] ?? []).map((vectorId, i) => ({
    vectorId,
    score: Math.max(0, Math.min(1, 1 - (result.distances[0]?.[i] ?? 1))),
  }));
}
