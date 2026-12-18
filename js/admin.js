const db = window.pqdSupabase;
const BUCKET = "food-media";
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
const money = value => new Intl.NumberFormat("en-NG", { style:"currency", currency:"NGN", maximumFractionDigits:0 }).format(Number(value || 0));

$("year").textContent = new Date().getFullYear();
function message(id, text, error=false) { $(id).textContent = text; $(id).classList.toggle("error-text", error); }
function setBusy(button, busy, text) { button.disabled = busy; if (busy) { button.dataset.oldText = button.textContent; button.textContent = text; } else if (button.dataset.oldText) button.textContent = button.dataset.oldText; }

async function isAdmin(userId) {
  const { data, error } = await db.from("admin_users").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) { console.error(error); return false; }
  return !!data;
}
async function showSession() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { $("loginPanel").classList.remove("hidden"); $("dashboard").classList.add("hidden"); return; }
  const allowed = await isAdmin(session.user.id);
  if (!allowed) {
    await db.auth.signOut();
    $("loginPanel").classList.remove("hidden"); $("dashboard").classList.add("hidden");
    message("loginMessage", "This account is not authorised as a Pretty Queen Dishes administrator.", true);
    return;
  }
  $("loginPanel").classList.add("hidden"); $("dashboard").classList.remove("hidden");
  $("adminEmail").textContent = session.user.email || "";
  await refreshDashboard();
}
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault(); const btn = e.currentTarget.querySelector("button"); setBusy(btn, true, "Signing in...");
  const fd = new FormData(e.currentTarget);
  const { error } = await db.auth.signInWithPassword({ email: fd.get("email"), password: fd.get("password") });
  setBusy(btn, false);
  if (error) { message("loginMessage", error.message, true); return; }
  message("loginMessage", "Signed in. Checking administrator access...");
  await showSession();
});
$("logoutBtn").addEventListener("click", async () => { await db.auth.signOut(); await showSession(); });
db.auth.onAuthStateChange(() => { setTimeout(showSession, 0); });

document.querySelectorAll(".admin-tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".admin-tab").forEach(t => t.classList.toggle("active", t === tab));
  ["productsPanel","mediaPanel","ordersPanel"].forEach(id => $(id).classList.toggle("hidden", id !== tab.dataset.tab));
  if (tab.dataset.tab === "ordersPanel") loadOrders();
  if (tab.dataset.tab === "mediaPanel") loadMedia();
}));

async function refreshDashboard() {
  await Promise.all([loadProducts(), loadMedia(), loadOrders()]);
}
async function loadProducts() {
  const { data, error } = await db.from("products").select("*").order("created_at", {ascending:false});
  if (error) { message("productMessage", error.message, true); return; }
  $("statProducts").textContent = data.length;
  $("productsTable").innerHTML = data.map(p => `<tr><td><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.description || "")}</small></td><td>${money(p.price)}</td><td>${escapeHTML(p.category || "—")}</td><td>${p.available ? "Available" : "Unavailable"}</td><td class="action-cell"><button class="table-action" data-edit="${p.id}">Edit</button><button class="table-action danger" data-delete-product="${p.id}">Delete</button></td></tr>`).join("") || '<tr><td colspan="5">No meals have been added yet.</td></tr>';
  $("productsTable").querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => editProduct(data.find(p => p.id === b.dataset.edit))));
  $("productsTable").querySelectorAll("[data-delete-product]").forEach(b => b.addEventListener("click", () => deleteProduct(b.dataset.deleteProduct)));
}
function editProduct(p) {
  const form = $("productForm");
  ["id","name","price","description","category"].forEach(key => form.elements[key].value = p[key] ?? "");
  form.elements.available.checked = p.available;
  window.scrollTo({top:0, behavior:"smooth"});
}
$("resetProduct").addEventListener("click", () => $("productForm").reset());
async function deleteProduct(id) {
  if (!confirm("Delete this meal?")) return;
  const { error } = await db.from("products").delete().eq("id", id);
  if (error) message("productMessage", error.message, true); else { message("productMessage", "Meal deleted."); loadProducts(); }
}
$("productForm").addEventListener("submit", async e => {
  e.preventDefault(); const form = e.currentTarget; const fd = new FormData(form); const btn = $("saveProductBtn"); setBusy(btn,true,"Saving...");
  let imageUrl = null;
  const oldId = fd.get("id");
  if (fd.get("image")?.size) {
    const file = fd.get("image");
    if (!file.type.startsWith("image/")) { message("productMessage","Please select an image file.",true); setBusy(btn,false); return; }
    const path = `products/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const { error: uploadError } = await db.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type});
    if (uploadError) { message("productMessage",uploadError.message,true); setBusy(btn,false); return; }
    imageUrl = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }
  const payload = {
    name: String(fd.get("name")).trim(), price: Number(fd.get("price")),
    description: String(fd.get("description") || "").trim(),
    category: String(fd.get("category") || "").trim() || "Other",
    available: form.elements.available.checked
  };
  if (imageUrl) payload.image_url = imageUrl;
  const query = oldId ? db.from("products").update(payload).eq("id",oldId) : db.from("products").insert(payload);
  const { error } = await query;
  setBusy(btn,false);
  if (error) message("productMessage",error.message,true);
  else { message("productMessage",oldId ? "Meal updated successfully." : "Meal added successfully."); form.reset(); loadProducts(); }
});

async function loadMedia() {
  const { data, error } = await db.from("gallery_media").select("*").order("created_at",{ascending:false});
  if (error) { message("mediaMessage",error.message,true); return; }
  $("statMedia").textContent = data.length;
  $("adminMediaGrid").innerHTML = data.map(m => `<article class="admin-media-card">${m.media_type === "video" ? `<video src="${escapeHTML(m.media_url)}" controls></video>` : `<img src="${escapeHTML(m.media_url)}" alt="${escapeHTML(m.title || "Gallery image")}">`}<div><strong>${escapeHTML(m.title || "Untitled media")}</strong><small>${escapeHTML(m.category || "Uncategorised")} · ${m.is_public ? "Published" : "Hidden"}</small><button class="table-action" data-edit-media="${m.id}">Edit details</button><button class="table-action" data-toggle-media="${m.id}" data-public="${m.is_public}">${m.is_public ? "Hide" : "Publish"}</button><button class="table-action danger" data-delete-media="${m.id}" data-path="${escapeHTML(m.storage_path)}">Delete</button></div></article>`).join("") || '<p class="muted">No media uploaded yet.</p>';
  $("adminMediaGrid").querySelectorAll("[data-delete-media]").forEach(b => b.addEventListener("click", () => deleteMedia(b.dataset.deleteMedia,b.dataset.path)));
  $("adminMediaGrid").querySelectorAll("[data-edit-media]").forEach(b => b.addEventListener("click", () => editMedia(data.find(m => m.id === b.dataset.editMedia))));
  $("adminMediaGrid").querySelectorAll("[data-toggle-media]").forEach(b => b.addEventListener("click", () => toggleMedia(b.dataset.toggleMedia, b.dataset.public === "true")));
}
$("mediaForm").addEventListener("submit", async e => {
  e.preventDefault(); const fd = new FormData(e.currentTarget); const files = Array.from(fd.getAll("files")).filter(f => f.size);
  if (!files.length) { message("mediaMessage","Choose at least one photo or video.",true); return; }
  const btn = $("uploadMediaBtn"); setBusy(btn,true,"Uploading...");
  for (const file of files) {
    if (!(file.type.startsWith("image/") || file.type.startsWith("video/"))) { message("mediaMessage",`Unsupported file: ${file.name}`,true); continue; }
    const path = `gallery/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const { error: uploadError } = await db.storage.from(BUCKET).upload(path,file,{contentType:file.type,upsert:false});
    if (uploadError) { message("mediaMessage",uploadError.message,true); continue; }
    const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    const { error: rowError } = await db.from("gallery_media").insert({title:String(fd.get("title") || "").trim() || file.name,category:String(fd.get("category") || "").trim() || null,media_url:url,media_type:file.type.startsWith("video/") ? "video" : "image",storage_path:path});
    if (rowError) { await db.storage.from(BUCKET).remove([path]); message("mediaMessage",rowError.message,true); }
  }
  setBusy(btn,false); e.currentTarget.reset(); message("mediaMessage","Upload process finished. Check the gallery below."); loadMedia();
});
async function editMedia(item) {
  const title = prompt("Gallery item title:", item.title || ""); if (title === null) return;
  const category = prompt("Category (e.g. Rice dishes, Soups, Small chops):", item.category || ""); if (category === null) return;
  const { error } = await db.from("gallery_media").update({ title: title.trim(), category: category.trim() || null }).eq("id", item.id);
  if (error) message("mediaMessage", error.message, true); else { message("mediaMessage", "Gallery details updated."); loadMedia(); }
}
async function toggleMedia(id, currentlyPublic) {
  const { error } = await db.from("gallery_media").update({ is_public: !currentlyPublic }).eq("id", id);
  if (error) message("mediaMessage", error.message, true); else { message("mediaMessage", currentlyPublic ? "Gallery item hidden from visitors." : "Gallery item published."); loadMedia(); }
}
async function deleteMedia(id,path) {
  if (!confirm("Delete this gallery item?")) return;
  if (path) { const { error: storageError } = await db.storage.from(BUCKET).remove([path]); if (storageError) { message("mediaMessage",storageError.message,true); return; } }
  const { error } = await db.from("gallery_media").delete().eq("id",id);
  if (error) message("mediaMessage",error.message,true); else { message("mediaMessage","Media deleted."); loadMedia(); }
}
async function loadOrders() {
  const { data, error } = await db.from("orders").select("*").order("created_at",{ascending:false}).limit(100);
  if (error) { message("ordersMessage",error.message,true); return; }
  $("statOrders").textContent = data.length;
  $("statPending").textContent = data.filter(o => o.status === "pending").length;
  $("ordersTable").innerHTML = data.map(o => `<tr><td><strong>${o.id.slice(0,8).toUpperCase()}</strong><small>${escapeHTML(o.customer_phone)}</small></td><td>${escapeHTML(o.customer_name)}<small>${escapeHTML(o.delivery_address)}</small></td><td>${(o.items || []).map(i => `${escapeHTML(i.name)} × ${Number(i.quantity)}`).join("<br>")}</td><td>${money(o.total)}</td><td><select class="status-select" data-order-status="${o.id}">${["pending","processing","completed","cancelled"].map(s => `<option value="${s}" ${o.status===s?"selected":""}>${s}</option>`).join("")}</select></td><td>${new Date(o.created_at).toLocaleString("en-NG")}</td></tr>`).join("") || '<tr><td colspan="6">No orders received yet.</td></tr>';
  $("ordersTable").querySelectorAll("[data-order-status]").forEach(select => select.addEventListener("change", async () => {
    const { error } = await db.from("orders").update({status:select.value}).eq("id",select.dataset.orderStatus);
    if (error) message("ordersMessage",error.message,true); else { message("ordersMessage","Order status updated."); loadOrders(); }
  }));
}
$("refreshOrders").addEventListener("click",loadOrders);
showSession();
