-- ════════════════════════════════════════════════════════════════════════════
--  0012 · ZİYARET İSTATİSTİĞİ
-- ════════════════════════════════════════════════════════════════════════════
--
--  ziyaretci_nabiz yalnızca "şu an sitede" içindir ve 1 saatte silinir. Bu
--  tablo her ziyareti (tarayıcı sekmesi oturumu) bir satır olarak 90 gün tutar;
--  panel son 24 saat / 7 gün / 30 gün sayılarını ve kaynağını (reklam, Google,
--  direkt…) buradan gösterir. Kişisel veri yok: rastgele sekme kimliği, kaynak,
--  cihaz türü, giriş sayfası.
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE ziyaret (
  sekme_id  VARCHAR(40) PRIMARY KEY,
  kaynak    VARCHAR(20),
  cihaz     VARCHAR(10),
  ilk_sayfa VARCHAR(300),
  ilk       TIMESTAMPTZ NOT NULL DEFAULT now(),
  son       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ziyaret_ilk_idx ON ziyaret (ilk DESC);
