import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveTmdbRoute } from "./lib/tmdb-route.js";

const root = resolve(fileURLToPath(new URL("./public/", import.meta.url)));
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

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);

  if (url.pathname.startsWith("/api/")) {
    if (request.method !== "GET") return sendJson(response, 405, { error: "Method not allowed." });
    if (!token) {
      return sendJson(response, 503, {
        error: "TMDB is not configured. Set TMDB_ACCESS_TOKEN in the server environment and restart SAIMOVIE.",
      });
    }

    const route = resolveTmdbRoute(url.pathname, url.searchParams);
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
