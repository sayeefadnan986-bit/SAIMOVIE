# SAIMOVIE

A Bengali-first movie discovery site created by **Sayeef Adnan**. Browse weekly trending films, search titles, filter by genre, save a personal watchlist, and open detailed movie pages with ratings, release information, cast, crew, trailers, recommendations, budget, and box office.

Movie metadata is provided by [TMDB](https://www.themoviedb.org/). SAIMOVIE is an independent project and is not endorsed or certified by TMDB.

## Run locally

Requires Node.js 18 or newer. No package installation is needed.

1. Create a new TMDB API Read Access Token in your [TMDB account settings](https://www.themoviedb.org/settings/api).
2. Set it in the server environment and start the app:

   ```sh
   TMDB_ACCESS_TOKEN="your-new-read-access-token" npm start
   ```

   In PowerShell:

   ```powershell
   $env:TMDB_ACCESS_TOKEN = "your-new-read-access-token"
   npm start
   ```

3. Open [http://localhost:3000](http://localhost:3000).

Copy `.env.example` only as a reference for the required variable names. The app intentionally does not read credentials from a committed file: set `TMDB_ACCESS_TOKEN` in your shell or hosting provider's secret/environment settings. Keep the token on the server; do not add it to frontend code or publish it in a repository.

## Features

- Responsive Bengali interface with trending titles and genre discovery
- Search for movies, paginated results, ratings, release years, and posters
- Detailed movie pages with synopsis, runtime, genres, director, cast, release date, language, production companies, budget, and revenue
- Official trailer links and related recommendations when TMDB provides them
- A watchlist saved in the current browser
- Server-side TMDB proxy so the access token is not sent to visitors' browsers

## Deploy to Vercel

1. Import this public repository in Vercel and keep the project root set to the repository root.
2. Use the **Other** framework preset. Set the output directory to `public`; leave the build command empty.
3. Add `TMDB_ACCESS_TOKEN` under **Project Settings → Environment Variables** using a newly rotated TMDB Read Access Token.
4. Deploy. Vercel serves the static site from `public/` and the `/api/*` serverless function from `api/[...path].js`.

The token is read only by the serverless function. Never add it to frontend code or commit it to GitHub.

## Credit

Built by **Sayeef Adnan**. Movie data and images are provided by TMDB.
