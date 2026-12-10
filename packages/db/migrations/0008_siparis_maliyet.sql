-- ════════════════════════════════════════════════════════════════════════════
--  0008 · SİPARİŞ MALİYETİ (kârlılık)
-- ════════════════════════════════════════════════════════════════════════════
--
--  Her siparişin (site, Trendyol, Hepsiburada) ürün alış maliyeti panelden elle
--  girilir. Komisyon, kargo ve hizmet bedeli kodda hesaplanır
--  (apps/web/src/server/pazaryeri/kar.ts); burada yalnızca elle girilen alış
--  tutarı tutulur. Pazaryeri siparişleri veritabanında olmadığı için anahtar
--  (kanal, sipariş no) ikilisidir.
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE order_cost (
  kanal       VARCHAR(16) NOT NULL CHECK (kanal IN ('SITE', 'TRENDYOL', 'HEPSIBURADA')),
  siparis_no  VARCHAR(64) NOT NULL,
  alis_kurus  BIGINT      CHECK (alis_kurus >= 0),   -- KDV dahil toplam alış
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (kanal, siparis_no)
);
