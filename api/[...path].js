import { resolveTmdbRoute } from "../lib/tmdb-route.js";

export default async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }

  const token = process.env.TMDB_ACCESS_TOKEN;
  if (!token) {
    return response.status(503).json({
      error: "TMDB is not configured. Set TMDB_ACCESS_TOKEN in the Vercel project environment variables.",
    });
  }

  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  const route = resolveTmdbRoute(url.pathname, url.searchParams);
  if (!route) return response.status(404).json({ error: "Unknown movie data endpoint." });
  if (route.error) return response.status(400).json({ error: route.error });

  const tmdbUrl = new URL(`https://api.themoviedb.org/3${route.path}`);
  tmdbUrl.searchParams.set("language", "en-US");
  for (const [key, value] of Object.entries(route.params)) {
    tmdbUrl.searchParams.set(key, String(value));
  }

  try {
    const tmdbResponse = await fetch(tmdbUrl, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12000),
    });
    const body = await tmdbResponse.json();
    response.setHeader("Cache-Control", "no-store");
    return response.status(tmdbResponse.status).json(body);
  } catch (error) {
    console.error("TMDB request failed:", error.message);
    return response.status(502).json({ error: "TMDB could not be reached. Please try again shortly." });
  }
}
