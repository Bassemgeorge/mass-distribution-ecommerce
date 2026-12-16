-- Per-language product photos (additive only).
-- products.image_url_ar: optional Arabic pack shot, shown on the Arabic site; image_url stays the
-- main photo and is the fallback whenever image_url_ar is empty or fails to load.
-- Nothing syncs products from Odoo, and the admin pages never write this column.

alter table public.products add column if not exists image_url_ar text;

comment on column public.products.image_url_ar is
  'Optional Arabic-language pack shot. Shown when the site is in Arabic; falls back to image_url.';

-- promo_bundles_live: same view, each item also carries image_url_ar.
create or replace view public.promo_bundles_live
with (security_invoker = true) as
select b.id,
    b.campaign_id,
    c.name_en as campaign_name_en,
    c.name_ar as campaign_name_ar,
    c.ends_at,
    b.name_en,
    b.name_ar,
    b.badge_en,
    b.badge_ar,
    b.discount_rate,
    b.sort_order,
    jsonb_agg(jsonb_build_object('product_id', p.id, 'role', i.role, 'cartons', i.cartons, 'carton_price', p.carton_price, 'price', p.price, 'case_count', p.case_count, 'vat_rate', p.vat_rate, 'name_en', p.name_en, 'name_ar', p.name_ar, 'image_url', p.image_url, 'image_url_ar', p.image_url_ar) order by i.role desc, p.id) as items,
    sum(case when i.role = 'paid'::text then i.cartons::numeric * p.carton_price else 0::numeric end) as paid_value,
    sum(case when i.role = 'free'::text then i.cartons::numeric * p.carton_price else 0::numeric end) as free_value,
    sum(case when i.role = 'paid'::text then i.cartons::numeric * round(p.carton_price * (1::numeric - b.discount_rate), 2) else 0::numeric end) as customer_pays
from promo_bundles b
  join promo_campaigns c on c.id = b.campaign_id
  join promo_bundle_items i on i.bundle_id = b.id
  join products p on p.id = i.product_id
where c.active and b.active and now() >= c.starts_at and now() < c.ends_at
group by b.id, c.id
having bool_and(p.is_active and not coalesce(p.coming_soon, false) and coalesce(p.stock, 0) > 0 and p.carton_price > 0::numeric);
