-- =====================================================================
-- Sample data. Run AFTER schema.sql. Safe to re-run.
-- The admin username is 9400954703. Keep its E.164 phone in the allowlist.
-- =====================================================================

-- Admin allowlist (only these numbers can open /admin)
insert into admin_allowlist (phone, name, role) values
  ('+919400954703', 'Shop Owner', 'owner')
on conflict (phone) do update set name = excluded.name, role = excluded.role;

delete from admin_allowlist where phone = '+919999999999';

-- Categories
insert into categories (name, slug, sort_order, age_restricted) values
  ('Cakes',   'cakes',   1, false),
  ('Candles', 'candles', 2, false),
  ('Wines',   'wines',   3, true)
on conflict (slug) do nothing;

-- Settings (all editable later from Admin -> Settings)
insert into settings (key, value) values
  ('shop_name',           '"Crumb, Wick & Vine"'),
  ('tagline',             '"Cakes, candles & wines for every celebration"'),
  ('whatsapp_number',     '"919746042397"'),
  ('phone',               '"+91 99999 99999"'),
  ('address',             '"Main Road, Kollam, Kerala 691001"'),
  ('working_hours',       '"Mon–Sat 9:00 AM – 8:00 PM, Sun 10:00 AM – 6:00 PM"'),
  ('hero_title',          '"Make this Christmas unforgettable"'),
  ('hero_subtitle',       '"Freshly baked cakes, hand-poured candles and fine wines, ordered in a tap on WhatsApp."'),
  ('offer_title',         '"Festive Season Offers"'),
  ('offer_text',          '"Free gift wrapping on every Christmas plum cake and candle gift set. Order 2 days ahead for guaranteed delivery."'),
  ('wine_enabled',        'true'),
  ('age_gate_enabled',    'true'),
  ('low_stock_threshold', '5'),
  ('banners',             '[]'),
  ('logo_url',            '""'),
  ('map_embed_url',       '""')
on conflict (key) do nothing;

-- Products ------------------------------------------------------------
insert into products (slug, name, category_id, description, price, discount_price, stock, sku, tags, status, featured)
select v.slug, v.name, c.id, v.description, v.price, v.discount_price, v.stock, v.sku, v.tags, 'active', v.featured
from (values
  ('black-forest-cake', 'Black Forest Cake', 'cakes',
   'Soft chocolate sponge layered with fresh whipped cream, dark cherries and chocolate shavings. Baked fresh on the day of delivery.',
   450, null::numeric, 20, 'CK-BF', array['Fresh cream','Birthday'], true),
  ('christmas-plum-cake', 'Kerala Christmas Plum Cake', 'cakes',
   'A rich, moist festive fruit cake with soaked dry fruits, cashews and warm spices. A Kerala Christmas tradition and a lovely gift.',
   550, 495, 30, 'CK-PLUM', array['Festive','Gift','Eggless'], true),
  ('red-velvet-cake', 'Red Velvet Cake', 'cakes',
   'Velvety red sponge with silky cream cheese frosting. Eggless.',
   600, null, 15, 'CK-RV', array['Eggless','Birthday'], true),
  ('pineapple-cake', 'Pineapple Cake', 'cakes',
   'Light vanilla sponge with fresh cream and juicy pineapple pieces.',
   400, null, 15, 'CK-PA', array['Fresh cream'], false),
  ('vanilla-soy-candle', 'Vanilla Soy Candle', 'candles',
   'Hand-poured soy wax candle in a reusable glass jar. About 40 hours of clean, even burn.',
   399, null, 40, 'CD-SOY', array['Hand-poured','Vegan'], true),
  ('christmas-pine-gift-set', 'Christmas Pine Candle Gift Set', 'candles',
   'Set of three scented candles (pine, cinnamon, orange clove) in a festive gift box with ribbon.',
   899, 749, 25, 'CD-XMAS', array['Gift','Festive'], true),
  ('rose-jar-candle', 'Rose Petal Jar Candle', 'candles',
   'Delicately rose-scented candle topped with dried rose petals.',
   349, null, 30, 'CD-ROSE', array['Gift','Vegan'], false),
  ('cabernet-sauvignon', 'Cabernet Sauvignon Red Wine', 'wines',
   'Full-bodied dry red with notes of blackcurrant and oak. Pairs well with roasts and rich cakes.',
   1450, null, 12, 'WN-CAB', array['750ml','Red'], true),
  ('chardonnay', 'Chardonnay White Wine', 'wines',
   'Crisp, fruity white wine with hints of citrus and vanilla. Serve chilled.',
   1350, null, 12, 'WN-CHD', array['750ml','White'], false),
  ('sparkling-brut', 'Sparkling Brut', 'wines',
   'Elegant dry sparkling wine, perfect for toasting at Christmas and New Year.',
   1950, 1790, 10, 'WN-SPK', array['750ml','Sparkling','Gift'], true)
) as v(slug, name, cat, description, price, discount_price, stock, sku, tags, featured)
join categories c on c.slug = v.cat
on conflict (slug) do nothing;

-- Variants ------------------------------------------------------------
insert into product_variants (product_id, label, price, sort_order)
select p.id, v.label, v.price, v.sort_order
from (values
  ('black-forest-cake',   '500 g', 450,  1), ('black-forest-cake',   '1 kg', 850,  2),
  ('christmas-plum-cake', '500 g', 495,  1), ('christmas-plum-cake', '1 kg', 950,  2),
  ('red-velvet-cake',     '500 g', 600,  1), ('red-velvet-cake',     '1 kg', 1150, 2),
  ('pineapple-cake',      '500 g', 400,  1), ('pineapple-cake',      '1 kg', 760,  2),
  ('vanilla-soy-candle',  'Vanilla',    399, 1), ('vanilla-soy-candle', 'Lavender', 399, 2), ('vanilla-soy-candle', 'Sandalwood', 399, 3),
  ('rose-jar-candle',     'Small (120 g)', 349, 1), ('rose-jar-candle', 'Large (250 g)', 549, 2),
  ('cabernet-sauvignon',  '750 ml', 1450, 1), ('cabernet-sauvignon',  '375 ml', 799, 2)
) as v(slug, label, price, sort_order)
join products p on p.slug = v.slug
where not exists (
  select 1 from product_variants pv where pv.product_id = p.id and pv.label = v.label
);
