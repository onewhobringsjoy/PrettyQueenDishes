# Pretty Queen Dishes — Gallery Website

The public website is a food portfolio for visitors to browse meals and contact Pretty Queen Dishes. The private `admin.html` page is a gallery studio for managing photos and videos.

## Admin gallery

- Sign in with the authorised Supabase admin account.
- Upload one or multiple food photos/videos.
- Add a title and category to uploads.
- Edit an item's title/category, publish or hide it, and delete it.
- The dashboard is intentionally limited to gallery management. Meal catalogue and order-management screens are not included.

## Supabase configuration

Keep your existing `js/supabase-config.js` values and your existing Supabase project. The admin page uses the `admin_users` table for administrator authorization, the `gallery_media` table for gallery records, and the `food-media` Storage bucket for uploaded files. Do not delete your existing Supabase tables or storage bucket.

If the `gallery_media` table does not yet have a `category` column, run this once in the Supabase SQL Editor:

```sql
alter table public.gallery_media
add column if not exists category text;
```

Ensure the `food-media` bucket permits the intended image/video uploads and that the existing RLS policies allow authorised administrators to insert, update, and delete their gallery records.

## Deployment

Deploy the contents of this `pretty-queen-dishes` folder to the same hosting project. The public site is `index.html`; the private gallery manager is `admin.html`.
