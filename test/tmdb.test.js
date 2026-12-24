import assert from "node:assert/strict";
import test from "node:test";
import handler from "../api/[...path].js";
import { resolveTmdbRoute } from "../lib/tmdb-route.js";

function mockResponse() {
  return {
    headers: {},
    statusCode: 0,
    body: undefined,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("resolves supported API paths and constrains query parameters", () => {
  const trending = resolveTmdbRoute("/api/trending", new URLSearchParams("page=2"));
  assert.equal(trending.path, "/trending/movie/week");
  assert.equal(trending.params.page, 2);

  const discover = resolveTmdbRoute("/api/discover", new URLSearchParams("genre=28&sort=invalid"));
  assert.equal(discover.path, "/discover/movie");
  assert.equal(discover.params.with_genres, "28");
  assert.equal(discover.params.sort_by, "popularity.desc");

  assert.equal(
    resolveTmdbRoute("/api/search", new URLSearchParams("query=%20%20")).error,
    "Enter a search term under 120 characters.",
  );
  assert.equal(resolveTmdbRoute("/api/movie/42/unlisted", new URLSearchParams()), null);
});

test("serverless handler proxies an allowed TMDB request with the server token", async () => {
  const previousToken = process.env.TMDB_ACCESS_TOKEN;
  const previousFetch = globalThis.fetch;
  let calledUrl;
  let calledHeaders;
  process.env.TMDB_ACCESS_TOKEN = "test-only-token";
  globalThis.fetch = async (url, options) => {
    calledUrl = new URL(url);
    calledHeaders = options.headers;
    return new Response(JSON.stringify({ results: [] }), { status: 200 });
  };

  try {
    const response = mockResponse();
    await handler(
      { method: "GET", url: "/api/trending?page=3", headers: { host: "saimovie.test" } },
      response,
    );
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, { results: [] });
    assert.equal(calledUrl.pathname, "/3/trending/movie/week");
    assert.equal(calledUrl.searchParams.get("page"), "3");
    assert.equal(calledHeaders.Authorization, "Bearer test-only-token");
    assert.equal(response.headers["Cache-Control"], "no-store");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.TMDB_ACCESS_TOKEN;
    else process.env.TMDB_ACCESS_TOKEN = previousToken;
  }
});

test("serverless handler reports configuration, method, and route errors", async () => {
  const previousToken = process.env.TMDB_ACCESS_TOKEN;
  delete process.env.TMDB_ACCESS_TOKEN;
  try {
    const missingConfig = mockResponse();
    await handler({ method: "GET", url: "/api/trending", headers: {} }, missingConfig);
    assert.equal(missingConfig.statusCode, 503);

    process.env.TMDB_ACCESS_TOKEN = "test-only-token";
    const wrongMethod = mockResponse();
    await handler({ method: "POST", url: "/api/trending", headers: {} }, wrongMethod);
    assert.equal(wrongMethod.statusCode, 405);
    assert.equal(wrongMethod.headers.Allow, "GET");

    const unknownRoute = mockResponse();
    await handler({ method: "GET", url: "/api/nope", headers: {} }, unknownRoute);
    assert.equal(unknownRoute.statusCode, 404);
  } finally {
    if (previousToken === undefined) delete process.env.TMDB_ACCESS_TOKEN;
    else process.env.TMDB_ACCESS_TOKEN = previousToken;
  }
});
