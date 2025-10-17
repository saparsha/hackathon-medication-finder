export interface RAGItem {
  url?: string;
  markdown?: string;
  text?: string;
  title?: string;
}

export async function runRagForQueries(queries: string[]): Promise<RAGItem[]> {
  if (!queries.length) return [];
  const token = process.env.APIFY_TOKEN;
  if (!token) {
    throw new Error("APIFY_TOKEN is required for live RAG queries.");
  }

  const response = await fetch(
    `https://api.apify.com/v2/acts/apify~rag-web-browser/run-sync-get-dataset-items?token=${token}&format=json`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: queries[0],
        additionalQueries: queries.slice(1),
        maxResultsPerQuery: 2,
        maxCrawledPagesPerQuery: 2,
        returnPlainText: false,
      }),
    }
  );

  if (!response.ok) {
    const text = await response.text().catch(() => "unknown error");
    throw new Error(`RAG call failed: ${response.status} ${text}`);
  }

  const data = (await response.json()) as RAGItem[];
  return Array.isArray(data) ? data : [];
}
