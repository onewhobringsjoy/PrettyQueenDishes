const db = window.pqdSupabase;
const money = value => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(value || 0));
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));

const state = { products: [], cart: [], category: "all" };
const productGrid = document.getElementById("productGrid");
const galleryGrid = document.getElementById("galleryGrid");
const toast = document.getElementById("toast");

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2800);
}
function updateCartCount() {
  document.getElementById("cartCount").textContent = state.cart.reduce((sum, item) => sum + item.quantity, 0);
}
function renderProducts() {
  const list = state.products.filter(p => state.category === "all" || (p.category || "Other") === state.category);
  productGrid.innerHTML = "";
  document.getElementById("menuEmpty").classList.toggle("hidden", list.length > 0);
  if (!list.length) return;
  list.forEach(product => {
    const card = document.createElement("article");
    card.className = "food-card";
    const image = product.image_url || "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80";
    card.innerHTML = `<img src="${escapeHTML(image)}" alt="${escapeHTML(product.name)}" loading="lazy"><div class="food-card-body"><span class="food-category">${escapeHTML(product.category || "African cuisine")}</span><h3>${escapeHTML(product.name)}</h3><p>${escapeHTML(product.description || "Prepared with care by Pretty Queen Dishes.")}</p><div class="food-card-bottom"><strong>${money(product.price)}</strong><button class="btn btn-small btn-green" data-add="${product.id}">Add to order +</button></div></div>`;
    productGrid.appendChild(card);
  });
  productGrid.querySelectorAll("[data-add]").forEach(button => button.addEventListener("click", () => addToCart(button.dataset.add)));
}
function renderFilters() {
  const categories = [...new Set(state.products.map(p => p.category).filter(Boolean))];
  const container = document.getElementById("categoryFilters");
  container.innerHTML = `<button class="filter ${state.category === "all" ? "active" : ""}" data-category="all">All meals</button>` +
    categories.map(c => `<button class="filter ${state.category === c ? "active" : ""}" data-category="${escapeHTML(c)}">${escapeHTML(c)}</button>`).join("");
  container.querySelectorAll("button").forEach(btn => btn.addEventListener("click", () => {
    state.category = btn.dataset.category; renderFilters(); renderProducts();
  }));
}
async function loadProducts() {
  if (!db) { productGrid.innerHTML = '<p class="error-text">The menu service is unavailable. Please contact us to order.</p>'; return; }
  const { data, error } = await db.from("products").select("*").eq("available", true).order("created_at", { ascending: false });
  if (error) { console.error(error); productGrid.innerHTML = '<p class="error-text">We could not load the menu. Please refresh or contact us.</p>'; return; }
  state.products = data || []; renderFilters(); renderProducts();
}
async function loadGallery() {
  if (!db) return;
  const { data, error } = await db.from("gallery_media").select("*").eq("is_public", true).order("created_at", { ascending: false });
  if (error) { console.error(error); galleryGrid.innerHTML = '<p class="error-text">Gallery could not be loaded right now.</p>'; return; }
  galleryGrid.innerHTML = "";
  document.getElementById("galleryEmpty").classList.toggle("hidden", !!data?.length);
  (data || []).forEach(item => {
    const card = document.createElement("article"); card.className = "gallery-item";
    const safeUrl = escapeHTML(item.media_url);
    card.innerHTML = item.media_type === "video"
      ? `<video src="${safeUrl}" controls preload="metadata" playsinline></video><span class="gallery-caption">${escapeHTML(item.title || "Pretty Queen Dishes")}</span>`
      : `<img src="${safeUrl}" alt="${escapeHTML(item.title || "Food from Pretty Queen Dishes")}" loading="lazy"><span class="gallery-caption">${escapeHTML(item.title || "Pretty Queen Dishes")}</span>`;
    galleryGrid.appendChild(card);
  });
}
function addToCart(id) {
  const product = state.products.find(p => p.id === id);
  if (!product) return;
  const existing = state.cart.find(item => item.id === id);
  if (existing) existing.quantity += 1;
  else state.cart.push({ id: product.id, name: product.name, price: Number(product.price), quantity: 1 });
  updateCartCount(); renderCart(); showToast(`${product.name} added to your order.`);
}
function renderCart() {
  const container = document.getElementById("cartItems");
  if (!state.cart.length) { container.innerHTML = '<p class="muted">Your order is empty. Browse the menu to add meals.</p>'; }
  else {
    container.innerHTML = state.cart.map(item => `<div class="cart-line"><div><strong>${escapeHTML(item.name)}</strong><small>${money(item.price)} each</small></div><div class="quantity-control"><button data-minus="${item.id}" aria-label="Decrease quantity">−</button><span>${item.quantity}</span><button data-plus="${item.id}" aria-label="Increase quantity">+</button><button class="remove-item" data-remove="${item.id}" aria-label="Remove item">×</button></div><strong>${money(item.price * item.quantity)}</strong></div>`).join("");
  }
  const total = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  document.getElementById("cartTotal").textContent = money(total);
  container.querySelectorAll("[data-minus]").forEach(b => b.addEventListener("click", () => changeQuantity(b.dataset.minus, -1)));
  container.querySelectorAll("[data-plus]").forEach(b => b.addEventListener("click", () => changeQuantity(b.dataset.plus, 1)));
  container.querySelectorAll("[data-remove]").forEach(b => b.addEventListener("click", () => { state.cart = state.cart.filter(i => i.id !== b.dataset.remove); renderCart(); updateCartCount(); }));
}
function changeQuantity(id, amount) {
  const item = state.cart.find(i => i.id === id); if (!item) return;
  item.quantity += amount; if (item.quantity <= 0) state.cart = state.cart.filter(i => i.id !== id);
  renderCart(); updateCartCount();
}
document.getElementById("openCart").addEventListener("click", () => document.getElementById("cartModal").classList.remove("hidden"));
document.getElementById("closeCart").addEventListener("click", () => document.getElementById("cartModal").classList.add("hidden"));
document.getElementById("cartModal").addEventListener("click", e => { if (e.target.id === "cartModal") e.currentTarget.classList.add("hidden"); });
document.getElementById("checkoutForm").addEventListener("submit", async event => {
  event.preventDefault();
  const message = document.getElementById("checkoutMessage");
  const button = document.getElementById("placeOrder");
  if (!state.cart.length) { message.textContent = "Please add at least one meal to your order."; return; }
  if (!db) { message.textContent = "Ordering is temporarily unavailable. Please contact us on WhatsApp."; return; }
  const form = new FormData(event.currentTarget);
  const total = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const order = {
    customer_name: String(form.get("customer_name")).trim(),
    customer_phone: String(form.get("customer_phone")).trim(),
    delivery_address: String(form.get("delivery_address")).trim(),
    notes: String(form.get("notes") || "").trim(),
    items: state.cart.map(({id, name, price, quantity}) => ({ product_id: id, name, price, quantity })),
    total
  };
  if (!order.customer_name || !order.customer_phone || !order.delivery_address) { message.textContent = "Please complete all required details."; return; }
  button.disabled = true; button.textContent = "Submitting...";
  const { error } = await db.from("orders").insert(order);
  button.disabled = false; button.textContent = "Submit order";
  if (error) { console.error(error); message.textContent = "We couldn't submit your order. Please try again or contact us."; return; }
  message.textContent = "Thank you! Your order has been received. We will contact you to confirm it.";
  state.cart = []; updateCartCount(); renderCart(); event.currentTarget.reset();
});
document.getElementById("navToggle").addEventListener("click", () => document.getElementById("mainNav").classList.toggle("nav-open"));
document.querySelectorAll("#mainNav a").forEach(a => a.addEventListener("click", () => document.getElementById("mainNav").classList.remove("nav-open")));
document.getElementById("year").textContent = new Date().getFullYear();
renderCart(); updateCartCount(); loadProducts(); loadGallery();
