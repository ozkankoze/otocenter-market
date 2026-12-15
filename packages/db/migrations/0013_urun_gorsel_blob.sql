-- ════════════════════════════════════════════════════════════════════════════
--  0013 · VERİTABANINDA TUTULAN ÜRÜN GÖRSELLERİ
-- ════════════════════════════════════════════════════════════════════════════
--
--  Tedarikçi (Kaymazlar B2B) kataloğundan gelen ~18 bin ürünün fotoğrafı repoya
--  sığmaz; küçültülmüş WEBP olarak burada tutulur ve /g/<sku>.webp (sitede) ile
--  /g/<sku>.jpg (pazaryerleri) adresinden sunulur. CDN bir yıl önbelleğe alır.
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE urun_gorsel_blob (
  sku        VARCHAR(64) PRIMARY KEY,
  mime       VARCHAR(32) NOT NULL DEFAULT 'image/webp',
  veri       BYTEA NOT NULL,
  genislik   INT,
  yukseklik  INT,
  kaynak     VARCHAR(40),
  olusturma  TIMESTAMPTZ NOT NULL DEFAULT now()
);
