# Pretty Queen Dishes

A responsive African-food business website with a customer-facing menu, gallery, cart/checkout flow, Supabase database, storage and protected admin dashboard.

## Files

- `index.html` — customer website
- `admin.html` — administrator login and dashboard
- `css/style.css` — shared responsive design
- `js/supabase-config.js` — Supabase project connection
- `js/main.js` — customer menu, gallery, cart and checkout
- `js/admin.js` — administrator functions
- `supabase/schema.sql` — database, RLS and storage setup

## 1. Supabase setup

1. Open your Supabase project.
2. Open SQL Editor.
3. Run all the contents of `supabase/schema.sql`.
4. In Authentication > Users, create the administrator user with the email and password you want to use.
5. Copy that user's UUID.
6. In SQL Editor, run the following, replacing the UUID:

```sql
insert into public.admin_users (user_id)
values ('PASTE-ADMIN-USER-UUID-HERE');
```

Do not make the admin_users table publicly writable. Do not add a public sign-up form to this site.

The SQL creates the public `food-media` storage bucket and policies. If the bucket already exists, confirm that its settings and policies match the SQL.

## 2. Supabase credentials

The supplied Project URL and publishable key are already placed in `js/supabase-config.js`.

The publishable key is designed for frontend use. Never add a secret key or service_role key to browser code, GitHub, or this project.

## 3. Run locally

Use VS Code:
1. Open the `pretty-queen-dishes` folder.
2. Install the Live Server extension.
3. Right-click `index.html`.
4. Select Open with Live Server.

Use the same local origin for the customer site and `admin.html`. If authentication redirects or sessions fail, add the local development URL to Supabase Authentication > URL Configuration > Redirect URLs.

## 4. Add meals and media

1. Open `admin.html` using Live Server.
2. Sign in with the administrator account created in Supabase.
3. Add meals and prices in the Meals tab.
4. Upload food photos and videos in Gallery uploads.
5. Review and update customer orders in Orders.

## 5. Important before public launch

- Test with real devices and browsers.
- Add your real food photos, correct meal descriptions and prices.
- Review delivery areas, fees, opening hours and order confirmation workflow.
- Consider adding CAPTCHA/rate limiting or a server-side order endpoint to reduce spam and abuse. Public order submission is intentionally enabled.
- The current checkout records an order request; it does not process card payments.
- The current menu total is calculated in the browser. For production payment processing, calculate and validate prices on a trusted server/Edge Function before charging customers.
- Set appropriate Supabase project quotas and storage limits. The SQL storage limit is 100 MB per individual file; change it if necessary.
- Configure backups and monitor Supabase usage.
- Use HTTPS hosting for production. Configure the production URL in Supabase Authentication URL settings.
- Do not collect more customer information than needed. Define an appropriate retention policy for order details.

## 6. Hosting

You can host the static website on a static hosting provider such as Netlify, Vercel or GitHub Pages. Upload the complete project folder (not just index.html), then configure the deployed domain in Supabase Authentication URL settings.

The admin page is not secret merely because its URL is unlinked. Its data operations are protected by Supabase authentication and Row Level Security policies.

## Business details

Pretty Queen Dishes  
Motto: Taste the craft behind every plate.  
Email: estherzik00@gmail.com  
Phone: 07069641118 / 07047560292  
Address: Mambilla Barracks, Asokoro, Abuja, Nigeria.

## Gallery-only public website update

The public `index.html` is now a portfolio-style food gallery. It does not display products, prices, a cart, checkout, customer ordering, or order forms. Visitors can browse published gallery photos/videos, filter by category, open items in a larger viewer, and contact Pretty Queen Dishes through WhatsApp, Instagram, or email.

The admin dashboard's **Food gallery** tab supports uploading photos/videos, adding a title and category, editing those details, publishing/hiding an item, and deleting an item.

### Important Supabase update

Before deploying this version, run the updated `supabase/schema.sql` in the Supabase SQL Editor. It adds the `category` column to `gallery_media` while retaining existing gallery records and storage. If you prefer a minimal migration, run:

```sql
alter table public.gallery_media
add column if not exists category text;
```

Do not delete your existing Supabase project, `gallery_media` rows, `food-media` storage bucket, or administrator account. Existing gallery media should remain available.

### Instagram profile

The Instagram button currently opens Instagram's homepage because the exact Pretty Queen Dishes profile URL was not included. Replace `https://www.instagram.com/` in `index.html` with the correct profile URL before publishing.

### Deploy

Upload the contents of the `pretty-queen-dishes` folder to the same hosting project. Keep `js/supabase-config.js` configured with the existing Supabase project and its browser-safe publishable key. Never put a Supabase service-role/secret key in frontend files.
