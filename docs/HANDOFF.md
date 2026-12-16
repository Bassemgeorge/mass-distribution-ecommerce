# Handoff notes

## Product photos

Product photo uploads: use the Supabase CLI (already logged in). Never ask Bassem to upload manually.

- CLI: `C:\Users\asus\.local\bin\supabase.exe` (on PATH as `supabase`), logged in and linked to project `niltkbrsuccfwlaistrz`.
- Bucket `product-images`, one folder per category (`Milk/`, `Pasta/`, `oil&Ghee/`, ...); file name = the product's English name, e.g. `Milk/Juhayna Barista Milk 1L.jpeg`.
- Format: 1600x1600 JPEG on white, product centred at about 90% of the frame (never upscaled).
- Upload (check first that the name is not taken; never overwrite or delete existing files):
  run from the `shop` folder (the link lives there), with a relative path to the file:
  `supabase storage cp "../product-photos-to-upload/<Folder>/<File name>.jpeg" "ss:///product-images/<Folder>/<File name>.jpeg" --content-type image/jpeg --experimental --remote --yes`
  (`--yes` confirms the production upload; use it only for uploads Bassem asked for.)
- Then set `products.image_url` to the public URL:
  `https://niltkbrsuccfwlaistrz.supabase.co/storage/v1/object/public/product-images/<url-encoded path>`
- Arabic pack shot (optional): `products.image_url_ar`. Shown on the Arabic site; falls back to `image_url`.
