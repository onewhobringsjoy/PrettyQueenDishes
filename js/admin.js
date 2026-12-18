const db = window.pqdSupabase;
const BUCKET = "food-media";
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));

$("year").textContent = new Date().getFullYear();
function message(id, text, error = false) {
  const el = $(id); el.textContent = text; el.classList.toggle("error-text", error);
}
function setBusy(button, busy, label) {
  button.disabled = busy;
  if (busy) { button.dataset.oldText = button.innerHTML; button.textContent = label; }
  else if (button.dataset.oldText) button.innerHTML = button.dataset.oldText;
}

async function isAdmin(userId) {
  const { data, error } = await db.from("admin_users").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) { console.error(error); return false; }
  return !!data;
}
async function showSession() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) {
    $("loginPanel").classList.remove("hidden"); $("dashboard").classList.add("hidden"); $("logoutBtn").classList.add("hidden"); return;
  }
  const allowed = await isAdmin(session.user.id);
  if (!allowed) {
    await db.auth.signOut(); $("loginPanel").classList.remove("hidden"); $("dashboard").classList.add("hidden");
    message("loginMessage", "This account is not authorised as a Pretty Queen Dishes administrator.", true); return;
  }
  $("loginPanel").classList.add("hidden"); $("dashboard").classList.remove("hidden"); $("logoutBtn").classList.remove("hidden");
  $("adminEmail").textContent = session.user.email || "Administrator";
  await loadMedia();
}

$("loginForm").addEventListener("submit", async event => {
  event.preventDefault(); const button = event.currentTarget.querySelector("button"); setBusy(button, true, "Signing in…");
  const values = new FormData(event.currentTarget);
  const { error } = await db.auth.signInWithPassword({ email: values.get("email"), password: values.get("password") });
  setBusy(button, false);
  if (error) { message("loginMessage", error.message, true); return; }
  await showSession();
});
$("logoutBtn").addEventListener("click", async () => { await db.auth.signOut(); await showSession(); });
db.auth.onAuthStateChange(() => { setTimeout(showSession, 0); });

$("mediaFiles").addEventListener("change", event => {
  const files = Array.from(event.target.files || []);
  $("selectedFiles").textContent = files.length ? `${files.length} file${files.length === 1 ? "" : "s"} selected · ${files.map(f => f.name).join(", ")}` : "No files selected yet.";
});

$("mediaForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget; const values = new FormData(form);
  const files = Array.from(values.getAll("files")).filter(file => file.size);
  if (!files.length) { message("mediaMessage", "Choose at least one photo or video.", true); return; }
  const button = $("uploadMediaBtn"); setBusy(button, true, "Uploading your work…");
  let uploaded = 0; let failures = [];
  for (const file of files) {
    if (!(file.type.startsWith("image/") || file.type.startsWith("video/"))) { failures.push(`${file.name}: unsupported file type`); continue; }
    const path = `gallery/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error: uploadError } = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) { failures.push(`${file.name}: ${uploadError.message}`); continue; }
    const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    const { error: rowError } = await db.from("gallery_media").insert({
      title: String(values.get("title") || "").trim() || file.name,
      category: String(values.get("category") || "").trim() || null,
      media_url: url,
      media_type: file.type.startsWith("video/") ? "video" : "image",
      storage_path: path
    });
    if (rowError) { await db.storage.from(BUCKET).remove([path]); failures.push(`${file.name}: ${rowError.message}`); }
    else uploaded++;
  }
  setBusy(button, false);
  if (uploaded) { form.reset(); $("selectedFiles").textContent = "No files selected yet."; }
  message("mediaMessage", failures.length ? `${uploaded} uploaded. ${failures.join(" · ")}` : `${uploaded} item${uploaded === 1 ? "" : "s"} added to your gallery.` , failures.length > 0);
  await loadMedia();
});

async function loadMedia() {
  const grid = $("adminMediaGrid"); grid.innerHTML = '<p class="gallery-loading">Loading your collection…</p>';
  const { data, error } = await db.from("gallery_media").select("*").order("created_at", { ascending: false });
  if (error) { grid.innerHTML = '<p class="gallery-empty">Your gallery could not be loaded. Please refresh and try again.</p>'; message("mediaMessage", error.message, true); return; }
  $("statMedia").textContent = data.length;
  $("collectionCount").textContent = `${data.length} ITEM${data.length === 1 ? "" : "S"}`;
  grid.innerHTML = data.map(item => `
    <article class="admin-media-card">
      <div class="media-preview">${item.media_type === "video" ? `<video src="${escapeHTML(item.media_url)}" controls preload="metadata"></video>` : `<img src="${escapeHTML(item.media_url)}" alt="${escapeHTML(item.title || "Gallery image")}" loading="lazy">`}</div>
      <div class="media-card-content">
        <div class="media-card-title"><strong>${escapeHTML(item.title || "Untitled creation")}</strong><span class="publish-status ${item.is_public ? "is-live" : "is-hidden"}"><i></i>${item.is_public ? "Published" : "Hidden"}</span></div>
        <small class="media-category">${escapeHTML(item.category || "Uncategorised")}</small>
        <div class="media-card-actions">
          <button type="button" class="media-action" data-edit-media="${escapeHTML(item.id)}">Edit</button>
          <button type="button" class="media-action" data-toggle-media="${escapeHTML(item.id)}" data-public="${item.is_public}">${item.is_public ? "Hide" : "Publish"}</button>
          <button type="button" class="media-action delete-action" data-delete-media="${escapeHTML(item.id)}" data-path="${escapeHTML(item.storage_path || "")}">Delete</button>
        </div>
      </div>
    </article>`).join("") || '<div class="gallery-empty"><span>▧</span><strong>Your gallery is waiting.</strong><p>Upload your first food photo or video to start building your collection.</p></div>';
  grid.querySelectorAll("[data-edit-media]").forEach(button => button.addEventListener("click", () => openEdit(data.find(item => item.id === button.dataset.editMedia))));
  grid.querySelectorAll("[data-toggle-media]").forEach(button => button.addEventListener("click", () => toggleMedia(button.dataset.toggleMedia, button.dataset.public === "true")));
  grid.querySelectorAll("[data-delete-media]").forEach(button => button.addEventListener("click", () => deleteMedia(button.dataset.deleteMedia, button.dataset.path)));
}

function openEdit(item) {
  const form = $("editMediaForm"); form.elements.id.value = item.id;
  form.elements.title.value = item.title || ""; form.elements.category.value = item.category || "";
  $("editMediaDialog").showModal();
}
function closeEdit() { $("editMediaDialog").close(); }
$("closeEditDialog").addEventListener("click", closeEdit);
$("cancelEdit").addEventListener("click", closeEdit);
$("editMediaForm").addEventListener("submit", async event => {
  event.preventDefault(); const form = event.currentTarget; const button = $("saveMediaEdit"); setBusy(button, true, "Saving…");
  const { error } = await db.from("gallery_media").update({ title: form.elements.title.value.trim() || null, category: form.elements.category.value.trim() || null }).eq("id", form.elements.id.value);
  setBusy(button, false);
  if (error) { message("mediaMessage", error.message, true); return; }
  closeEdit(); message("mediaMessage", "Gallery details updated."); await loadMedia();
});

async function toggleMedia(id, currentlyPublic) {
  const { error } = await db.from("gallery_media").update({ is_public: !currentlyPublic }).eq("id", id);
  if (error) message("mediaMessage", error.message, true);
  else { message("mediaMessage", currentlyPublic ? "This item is now hidden from visitors." : "This item is now visible in your public gallery."); await loadMedia(); }
}
async function deleteMedia(id, path) {
  if (!confirm("Delete this gallery item permanently? This cannot be undone.")) return;
  if (path) {
    const { error: storageError } = await db.storage.from(BUCKET).remove([path]);
    if (storageError) { message("mediaMessage", storageError.message, true); return; }
  }
  const { error } = await db.from("gallery_media").delete().eq("id", id);
  if (error) message("mediaMessage", error.message, true);
  else { message("mediaMessage", "Gallery item deleted."); await loadMedia(); }
}
$("refreshGallery").addEventListener("click", loadMedia);
showSession();
