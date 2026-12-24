import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.PORT || 3000);
const token = process.env.TMDB_ACCESS_TOKEN;
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

function tmdbRoute(url) {
  const { pathname, searchParams } = url;
  const page = Math.min(500, Math.max(1, Number(searchParams.get("page")) || 1));

  if (pathname === "/api/trending") {
    return { path: "/trending/movie/week", params: { page } };
  }
  if (pathname === "/api/discover") {
    const genre = searchParams.get("genre");
    const sort = searchParams.get("sort");
    const allowedSorts = new Set([
      "popularity.desc",
      "vote_average.desc",
      "primary_release_date.desc",
    ]);
    return {
      path: "/discover/movie",
      params: {
        page,
        sort_by: allowedSorts.has(sort) ? sort : "popularity.desc",
        ...(genre && /^\d{1,4}$/.test(genre) ? { with_genres: genre } : {}),
      },
    };
  }
  if (pathname === "/api/search") {
    const query = searchParams.get("query")?.trim();
    if (!query || query.length > 120) return { error: "Enter a search term under 120 characters." };
    return { path: "/search/movie", params: { query, page, include_adult: "false" } };
  }

  const detailMatch = pathname.match(/^\/api\/movie\/(\d+)(?:\/(credits|videos|recommendations))?$/);
  if (detailMatch) {
    const [, id, section] = detailMatch;
    return {
      path: `/movie/${id}${section ? `/${section}` : ""}`,
      params: {},
    };
  }
  return null;
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);

  if (url.pathname.startsWith("/api/")) {
    if (request.method !== "GET") return sendJson(response, 405, { error: "Method not allowed." });
    if (!token) {
      return sendJson(response, 503, {
        error: "TMDB is not configured. Set TMDB_ACCESS_TOKEN in the server environment and restart SAIMOVIE.",
      });
    }

    const route = tmdbRoute(url);
    if (!route) return sendJson(response, 404, { error: "Unknown movie data endpoint." });
    if (route.error) return sendJson(response, 400, { error: route.error });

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
      return sendJson(response, tmdbResponse.status, body);
    } catch (error) {
      console.error("TMDB request failed:", error.message);
      return sendJson(response, 502, { error: "TMDB could not be reached. Please try again shortly." });
    }
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = resolve(root, relativePath);
  if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
    response.writeHead(403).end();
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : content);
  } catch {
    if (!extname(pathname)) {
      try {
        const content = await readFile(resolve(root, "index.html"));
        response.writeHead(200, { "Content-Type": mimeTypes[".html"] });
        response.end(content);
        return;
      } catch {
        // The missing index is reported as a normal not-found response below.
      }
    }
    response.writeHead(404).end("Not found");
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`SAIMOVIE is running at http://localhost:${port}`);
  if (!token) console.warn("TMDB is not configured. Set TMDB_ACCESS_TOKEN to load movie data.");
});
