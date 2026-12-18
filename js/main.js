const db = window.pqdSupabase;
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const galleryGrid = document.getElementById("galleryGrid");
const filters = document.getElementById("categoryFilters");
const empty = document.getElementById("galleryEmpty");
let mediaItems = [];
let activeCategory = "all";
document.getElementById("year").textContent = new Date().getFullYear();

function renderFilters() {
  const categories = [...new Set(mediaItems.map(item => item.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  filters.innerHTML = `<button class="filter ${activeCategory === "all" ? "active" : ""}" data-category="all">All creations</button>` + categories.map(category => `<button class="filter ${activeCategory === category ? "active" : ""}" data-category="${escapeHTML(category)}">${escapeHTML(category)}</button>`).join("");
  filters.querySelectorAll("button").forEach(button => button.addEventListener("click", () => { activeCategory = button.dataset.category; renderFilters(); renderGallery(); }));
}
function openLightbox(item) {
  const box = document.getElementById("lightbox");
  document.getElementById("lightboxContent").innerHTML = item.media_type === "video" ? `<video src="${escapeHTML(item.media_url)}" controls autoplay playsinline></video>` : `<img src="${escapeHTML(item.media_url)}" alt="${escapeHTML(item.title || "Pretty Queen Dishes creation")}">`;
  document.getElementById("lightboxCaption").textContent = item.title || "Pretty Queen Dishes";
  box.classList.remove("hidden"); document.body.classList.add("no-scroll");
}
function closeLightbox() { document.getElementById("lightbox").classList.add("hidden"); document.getElementById("lightboxContent").innerHTML = ""; document.body.classList.remove("no-scroll"); }
document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
document.getElementById("lightbox").addEventListener("click", event => { if (event.target.id === "lightbox") closeLightbox(); });
document.addEventListener("keydown", event => { if (event.key === "Escape") closeLightbox(); });
function renderGallery() {
  const visible = mediaItems.filter(item => activeCategory === "all" || item.category === activeCategory);
  galleryGrid.innerHTML = ""; empty.classList.toggle("hidden", visible.length > 0);
  if (!visible.length) return;
  visible.forEach(item => {
    const card = document.createElement("button"); card.type = "button"; card.className = "gallery-card";
    const media = item.media_type === "video" ? `<video src="${escapeHTML(item.media_url)}" muted playsinline preload="metadata"></video><span class="play-mark">▶</span>` : `<img src="${escapeHTML(item.media_url)}" alt="${escapeHTML(item.title || "Food creation")}" loading="lazy">`;
    card.innerHTML = `${media}<span class="gallery-caption"><span>${escapeHTML(item.title || "A Pretty Queen creation")}</span><small>${escapeHTML(item.category || "From our kitchen")}</small></span>`;
    card.addEventListener("click", () => openLightbox(item)); galleryGrid.appendChild(card);
  });
}
async function loadGallery() {
  if (!db) { galleryGrid.innerHTML = "<p class='load-error'>Gallery connection is unavailable. Please try again later.</p>"; return; }
  const { data, error } = await db.from("gallery_media").select("id,title,media_url,media_type,category,created_at").eq("is_public", true).order("created_at", {ascending:false});
  if (error) { console.error(error); galleryGrid.innerHTML = "<p class='load-error'>We could not load the gallery right now. Please refresh the page.</p>"; return; }
  mediaItems = data || []; renderFilters(); renderGallery();
}
const navToggle = document.getElementById("navToggle"), nav = document.getElementById("mainNav");
navToggle.addEventListener("click", () => nav.classList.toggle("open"));
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => nav.classList.remove("open")));
loadGallery();
