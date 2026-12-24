const imageBase = "https://image.tmdb.org/t/p/";
const savedKey = "saimovie-watchlist";
const state = {
  view: "home",
  query: "",
  genre: "",
  page: 1,
  totalPages: 1,
  movies: [],
  featured: null,
  detailMovie: null,
  watchlist: readWatchlist(),
};

const $ = (selector) => document.querySelector(selector);
const grid = $("#movie-grid");

function readWatchlist() {
  try {
    return JSON.parse(localStorage.getItem(savedKey) || "[]");
  } catch {
    return [];
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function image(path, size = "w500") {
  return path ? `${imageBase}${size}${path}` : "";
}

function titleOf(movie) {
  return movie.title || movie.name || "শিরোনাম নেই";
}

function yearOf(movie) {
  return (movie.release_date || movie.first_air_date || "").slice(0, 4);
}

function ratingOf(movie) {
  return Number(movie.vote_average || 0).toFixed(1);
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2400);
}

async function request(path) {
  const response = await fetch(path);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || data.status_message || `Request failed (${response.status})`);
  return data;
}

function cardTemplate(movie, index) {
  const saved = state.watchlist.some((item) => item.id === movie.id);
  const poster = image(movie.poster_path);
  return `<article class="movie-card" style="--card-delay:${Math.min(index, 12) * 35}ms" data-id="${movie.id}" tabindex="0" role="button" aria-label="${escapeHtml(titleOf(movie))} — বিস্তারিত দেখুন">
    <div class="poster-wrap">
      ${poster ? `<img class="poster" src="${poster}" alt="${escapeHtml(titleOf(movie))} poster" loading="lazy" />` : '<div class="poster poster-missing">SAI<br />MOVIE</div>'}
      <span class="rating-pill">★ ${ratingOf(movie)}</span>
      <button class="quick-save ${saved ? "saved" : ""}" data-save="${movie.id}" aria-label="${saved ? "ওয়াচলিস্ট থেকে সরান" : "ওয়াচলিস্টে যোগ করুন"}">${saved ? "✓" : "+"}</button>
      <div class="poster-hover"><span>▶</span><small>বিস্তারিত দেখুন</small></div>
    </div>
    <div class="card-info"><h3 title="${escapeHtml(titleOf(movie))}">${escapeHtml(titleOf(movie))}</h3><div><span>${escapeHtml(yearOf(movie) || "TBA")}</span><i></i><span>${movie.media_type === "tv" ? "সিরিজ" : "সিনেমা"}</span></div></div>
  </article>`;
}

function renderMovies() {
  grid.innerHTML = state.movies.map(cardTemplate).join("");
  $("#empty-state").classList.toggle("hidden", state.movies.length !== 0);
  $("#load-more").classList.toggle("hidden", state.page >= state.totalPages || state.view === "watchlist");
  $("#watch-count").textContent = state.watchlist.length;
}

function setLoading() {
  grid.innerHTML = Array.from({ length: 8 }, () => '<div class="skeleton-card"><div class="skeleton-poster"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div>').join("");
  $("#empty-state").classList.add("hidden");
}

function setHero(movie) {
  if (!movie) return;
  state.featured = movie;
  const backdrop = image(movie.backdrop_path || movie.poster_path, "original");
  $("#hero-backdrop").style.backgroundImage = backdrop ? `url("${backdrop}")` : "";
  $("#hero-title").textContent = titleOf(movie);
  $("#hero-overview").textContent = movie.overview || "এই গল্পের আরও তথ্য ও দর্শকের মতামত আবিষ্কার করুন।";
  $("#hero-meta").innerHTML = `<span class="hero-rating">★ ${ratingOf(movie)}</span><span>${escapeHtml(yearOf(movie) || "নতুন")}</span><span>${movie.adult ? "18+" : "13+"}</span><span>TMDB</span>`;
  $("#hero-details").dataset.id = movie.id;
  $("#hero-watchlist").dataset.save = movie.id;
  $("#hero-watchlist span").textContent = state.watchlist.some((item) => item.id === movie.id) ? "তালিকায় আছে" : "আমার তালিকায়";
}

async function loadMovies(append = false) {
  if (state.view === "watchlist") {
    $("#section-title").textContent = "আমার ওয়াচলিস্ট";
    $("#section-kicker").textContent = "পরে দেখবেন";
    $("#genre-row").classList.add("hidden");
    state.movies = state.watchlist;
    state.page = 1;
    renderMovies();
    return;
  }

  setLoading();
  $("#genre-row").classList.toggle("hidden", state.view === "search");
  $("#section-title").textContent = state.query ? `“${state.query}” এর ফলাফল` : state.view === "discover" ? "সিনেমা আবিষ্কার করুন" : "এই সপ্তাহে ট্রেন্ডিং";
  $("#section-kicker").textContent = state.query ? "সার্চ রেজাল্ট" : state.view === "discover" ? "আপনার পছন্দের ঘরানা" : "আপনার জন্য বাছাই";

  try {
    let data;
    if (state.query) {
      data = await request(`/api/search?query=${encodeURIComponent(state.query)}&page=${state.page}`);
    } else if (state.view === "discover" || state.genre) {
      const sort = state.view === "discover" ? "vote_average.desc" : "popularity.desc";
      data = await request(`/api/discover?genre=${encodeURIComponent(state.genre)}&sort=${sort}&page=${state.page}`);
    } else {
      data = await request(`/api/trending?page=${state.page}`);
    }
    const results = (data.results || []).filter((item) => item.media_type !== "person" && (item.poster_path || item.backdrop_path));
    state.movies = append ? [...state.movies, ...results] : results;
    state.totalPages = data.total_pages || 1;
    if (!append && !state.query && state.view === "home" && !state.genre && state.movies[0]) setHero(state.movies[0]);
    renderMovies();
  } catch (error) {
    grid.innerHTML = "";
    $("#empty-state").classList.remove("hidden");
    $("#empty-state h3").textContent = "সিনেমা লোড করা যায়নি";
    $("#empty-state p").textContent = error.message;
    $("#load-more").classList.add("hidden");
  }
}

function showView(view) {
  state.view = view;
  state.query = "";
  state.page = 1;
  state.genre = "";
  $("#search-input").value = "";
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  $("#hero").classList.toggle("hidden", view !== "home");
  $("#see-all").classList.toggle("hidden", view === "watchlist");
  document.querySelectorAll(".genre-chip").forEach((button) => button.classList.toggle("selected", button.dataset.genre === ""));
  loadMovies();
  if (view === "discover") $("#section-title").textContent = "সিনেমা আবিষ্কার করুন";
}

function saveMovie(movie) {
  const exists = state.watchlist.some((item) => item.id === movie.id);
  state.watchlist = exists ? state.watchlist.filter((item) => item.id !== movie.id) : [movie, ...state.watchlist];
  localStorage.setItem(savedKey, JSON.stringify(state.watchlist));
  $("#watch-count").textContent = state.watchlist.length;
  if (state.view === "watchlist") loadMovies();
  else renderMovies();
  if (state.featured?.id === movie.id) {
    $("#hero-watchlist span").textContent = exists ? "আমার তালিকায়" : "তালিকায় আছে";
  }
  const detailSave = $("#detail-content [data-save]");
  if (detailSave?.dataset.save === String(movie.id)) {
    detailSave.textContent = exists ? "＋ ওয়াচলিস্টে যোগ করুন" : "✓ তালিকায় আছে";
  }
  toast(exists ? "ওয়াচলিস্ট থেকে সরানো হয়েছে" : "ওয়াচলিস্টে যোগ করা হয়েছে");
}

function genreNames(genres = []) {
  return genres.map((genre) => genre.name).join(" · ");
}

async function openDetails(id) {
  const dialog = $("#detail-dialog");
  $("#detail-content").innerHTML = '<div class="detail-loading"><div class="spinner"></div><p>সিনেমার তথ্য আনা হচ্ছে...</p></div>';
  dialog.showModal();
  try {
    const [movie, credits, videos, recommendations] = await Promise.all([
      request(`/api/movie/${id}`),
      request(`/api/movie/${id}/credits`),
      request(`/api/movie/${id}/videos`),
      request(`/api/movie/${id}/recommendations`),
    ]);
    state.detailMovie = movie;
    const cast = (credits.cast || []).slice(0, 8);
    const director = (credits.crew || []).find((person) => person.job === "Director");
    const trailer = (videos.results || []).find((video) => video.site === "YouTube" && video.type === "Trailer");
    const saved = state.watchlist.some((item) => item.id === movie.id);
    const runtime = movie.runtime ? `${Math.floor(movie.runtime / 60)} ঘ ${movie.runtime % 60} মি` : "তথ্য নেই";
    const budget = movie.budget ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(movie.budget) : "তথ্য নেই";
    const revenue = movie.revenue ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(movie.revenue) : "তথ্য নেই";

    $("#detail-content").innerHTML = `<div class="detail-backdrop" style="background-image:url('${image(movie.backdrop_path || movie.poster_path, "w1280")}')"></div>
      <div class="detail-main">
        <div class="detail-poster">${movie.poster_path ? `<img src="${image(movie.poster_path, "w500")}" alt="${escapeHtml(titleOf(movie))} poster" />` : ""}</div>
        <div class="detail-copy">
          <p class="section-kicker">${escapeHtml(genreNames(movie.genres) || "সিনেমা তথ্য")}</p>
          <h2>${escapeHtml(titleOf(movie))} <small>(${escapeHtml(yearOf(movie))})</small></h2>
          <p class="detail-tagline">${escapeHtml(movie.tagline || "")}</p>
          <div class="detail-stats"><span>★ ${ratingOf(movie)} <small>/ 10</small></span><i></i><span>${escapeHtml(runtime)}</span><i></i><span>${escapeHtml(movie.status || "")}</span></div>
          <h3>গল্প</h3><p class="detail-overview">${escapeHtml(movie.overview || "এই সিনেমার গল্পের বিবরণ এখনো পাওয়া যায়নি।")}</p>
          <div class="detail-actions"><button class="button button-primary" data-save="${movie.id}">${saved ? "✓ তালিকায় আছে" : "＋ ওয়াচলিস্টে যোগ করুন"}</button>${trailer ? `<a class="button button-glass" href="https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}" target="_blank" rel="noopener noreferrer">▶ ট্রেলার</a>` : ""}</div>
          <div class="detail-facts"><div><span>পরিচালক</span><strong>${escapeHtml(director?.name || "তথ্য নেই")}</strong></div><div><span>মুক্তি</span><strong>${escapeHtml(movie.release_date || "তথ্য নেই")}</strong></div><div><span>বাজেট</span><strong>${escapeHtml(budget)}</strong></div><div><span>বক্স অফিস</span><strong>${escapeHtml(revenue)}</strong></div><div><span>মূল ভাষা</span><strong>${escapeHtml((movie.original_language || "—").toUpperCase())}</strong></div><div><span>প্রযোজনা</span><strong>${escapeHtml((movie.production_companies || []).slice(0, 2).map((company) => company.name).join(", ") || "তথ্য নেই")}</strong></div></div>
        </div>
      </div>
      ${cast.length ? `<section class="detail-section"><h3>অভিনয়ে</h3><div class="cast-row">${cast.map((person) => `<div class="cast-person">${person.profile_path ? `<img src="${image(person.profile_path, "w185")}" alt="" loading="lazy" />` : '<div class="cast-placeholder">✦</div>'}<strong>${escapeHtml(person.name)}</strong><span>${escapeHtml(person.character || "")}</span></div>`).join("")}</div></section>` : ""}
      ${(recommendations.results || []).length ? `<section class="detail-section"><h3>আপনার ভালো লাগতে পারে</h3><div class="recommend-row">${recommendations.results.slice(0, 5).map((item) => `<button class="recommend-card" data-id="${item.id}">${item.poster_path ? `<img src="${image(item.poster_path, "w342")}" alt="" loading="lazy" />` : ""}<span>${escapeHtml(titleOf(item))}</span></button>`).join("")}</div></section>` : ""}`;
  } catch (error) {
    $("#detail-content").innerHTML = `<div class="detail-error"><h2>বিস্তারিত লোড করা যায়নি</h2><p>${escapeHtml(error.message)}</p></div>`;
  }
}

document.addEventListener("click", (event) => {
  const saveButton = event.target.closest("[data-save]");
  if (saveButton) {
    event.stopPropagation();
    const id = Number(saveButton.dataset.save);
    const movie = [...state.movies, state.featured, state.detailMovie, ...state.watchlist].find((item) => item && item.id === id);
    if (movie) saveMovie(movie);
    else toast("সিনেমাটি পাওয়া যায়নি। আবার চেষ্টা করুন।");
    return;
  }
  const card = event.target.closest("[data-id]");
  if (card) openDetails(Number(card.dataset.id));
});

document.addEventListener("keydown", (event) => {
  const card = event.target.closest?.(".movie-card");
  if (card && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    openDetails(Number(card.dataset.id));
  }
});

document.querySelectorAll(".nav-link").forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelectorAll(".genre-chip").forEach((button) => button.addEventListener("click", () => {
  state.view = "discover";
  state.genre = button.dataset.genre;
  state.query = "";
  state.page = 1;
  $("#hero").classList.add("hidden");
  document.querySelectorAll(".nav-link").forEach((nav) => nav.classList.toggle("active", nav.dataset.view === "discover"));
  document.querySelectorAll(".genre-chip").forEach((chip) => chip.classList.toggle("selected", chip === button));
  loadMovies();
}));

$("#search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const query = $("#search-input").value.trim();
  if (!query) return;
  state.query = query;
  state.page = 1;
  state.view = "search";
  $("#hero").classList.add("hidden");
  document.querySelectorAll(".nav-link").forEach((nav) => nav.classList.remove("active"));
  loadMovies();
  $("#results-section").scrollIntoView({ behavior: "smooth" });
});

$("#load-more").addEventListener("click", () => {
  if (state.page >= state.totalPages) return;
  state.page += 1;
  loadMovies(true);
});
$("#see-all").addEventListener("click", () => showView("discover"));
$("#hero-details").addEventListener("click", () => state.featured && openDetails(state.featured.id));
$("#hero-watchlist").addEventListener("click", () => state.featured && saveMovie(state.featured));
$("#dialog-close").addEventListener("click", () => $("#detail-dialog").close());
$("#detail-dialog").addEventListener("click", (event) => {
  if (event.target === $("#detail-dialog")) $("#detail-dialog").close();
});
$("#mobile-search").addEventListener("click", () => {
  $("#search-form").classList.toggle("search-open");
  if ($("#search-form").classList.contains("search-open")) $("#search-input").focus();
});
$("#year").textContent = new Date().getFullYear();
$("#watch-count").textContent = state.watchlist.length;
loadMovies();
