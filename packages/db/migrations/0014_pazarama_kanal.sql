-- ════════════════════════════════════════════════════════════════════════════
--  0014 · PAZARAMA KANALI
-- ════════════════════════════════════════════════════════════════════════════
--
--  Pazarama siparişleri de kârlılık ekranına girer; order_cost.kanal kısıtına
--  PAZARAMA eklenir.
-- ════════════════════════════════════════════════════════════════════════════

ALTER TABLE order_cost DROP CONSTRAINT IF EXISTS order_cost_kanal_check;
ALTER TABLE order_cost ADD CONSTRAINT order_cost_kanal_check
  CHECK (kanal IN ('SITE', 'TRENDYOL', 'HEPSIBURADA', 'PAZARAMA'));
