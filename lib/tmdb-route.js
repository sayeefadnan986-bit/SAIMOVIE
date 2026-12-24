export function resolveTmdbRoute(pathname, searchParams) {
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
