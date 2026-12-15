-- Short bundle names for the home hero (max ~40 chars). Additive only: two nullable columns.
-- Applied 2026-12-15 as migration promo_bundles_short_names. promo_bundles_live is unchanged;
-- lib/promo.ts reads these columns from promo_bundles and merges them by bundle id.
alter table public.promo_bundles
  add column if not exists short_name_en text,
  add column if not exists short_name_ar text;

update public.promo_bundles b set short_name_en = v.en, short_name_ar = v.ar from (values
  ('B04', 'Nescafé Gold + Barista Milk',        'نسكافيه جولد + حليب باريستا'),
  ('B01', 'Olive Oil 5L + FREE Milk',           'زيت زيتون 5 لتر + حليب مجاناً'),
  ('B10', 'Lipton Tea + Al-Habayeb Sugar',      'شاي ليبتون + سكر الحبايب'),
  ('B15', 'Sweet Corn + Jalapeños',             'ذرة حلوة + هالبينو'),
  ('B06', 'Juhayna Milk + Barista Milk',        'حليب جهينة + حليب باريستا'),
  ('B09', 'Al-Maleka Spaghetti + Tomato Sauce', 'مكرونة الملكة اسباجتي + صلصة طماطم'),
  ('B12', 'Olive Oil 1L + Vinegar',             'زيت زيتون 1 لتر + خل'),
  ('B07', 'Afia Corn Oil + Al-Doha Rice',       'عافية ذرة + أرز الضحى'),
  ('B03', 'Al-Tahi Frying Oil + Tomato Paste',  'زيت قلي الطاهي + صلصة طماطم'),
  ('B02', 'Spaghetti + Black Olives, 5% off',   'اسباجتي الملكة + زيتون أسود – وفّر 5%')
) as v(id, en, ar) where b.id = v.id;
