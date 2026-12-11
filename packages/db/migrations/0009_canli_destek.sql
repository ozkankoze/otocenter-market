-- ════════════════════════════════════════════════════════════════════════════
--  0009 · CANLI DESTEK ve ANLIK ZİYARETÇİ
-- ════════════════════════════════════════════════════════════════════════════
--
--  destek_oturum / destek_mesaj: sitedeki sohbet balonu. Ziyaretçi yazar,
--  yönetim panelinden (/admin/destek) cevap verilir. Oturum kimliği tarayıcıda
--  işlevsel bir çerezde (ocm.destek) tutulur.
--
--  ziyaretci_nabiz: açık sekmeler 30 sn'de bir "buradayım" der; panel son
--  70 sn içinde nabız atanları "şu an sitede" sayar. Kişisel veri tutulmaz:
--  rastgele sekme kimliği, sayfa yolu ve kaynak (reklam/organik).
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE destek_oturum (
  id              UUID PRIMARY KEY,
  ad              VARCHAR(60),
  iletisim        VARCHAR(100),
  sayfa           VARCHAR(300),
  durum           VARCHAR(12) NOT NULL DEFAULT 'ACIK' CHECK (durum IN ('ACIK', 'KAPALI')),
  okunmamis_admin INT NOT NULL DEFAULT 0,
  okunmamis_ziyaretci INT NOT NULL DEFAULT 0,
  olusturma       TIMESTAMPTZ NOT NULL DEFAULT now(),
  son_mesaj       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX destek_oturum_son_idx ON destek_oturum (son_mesaj DESC);

CREATE TABLE destek_mesaj (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  oturum_id  UUID NOT NULL REFERENCES destek_oturum(id) ON DELETE CASCADE,
  gonderen   VARCHAR(10) NOT NULL CHECK (gonderen IN ('ZIYARETCI', 'ADMIN')),
  metin      VARCHAR(2000) NOT NULL,
  olusturma  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX destek_mesaj_oturum_idx ON destek_mesaj (oturum_id, id);

CREATE UNLOGGED TABLE ziyaretci_nabiz (
  sekme_id  VARCHAR(40) PRIMARY KEY,
  sayfa     VARCHAR(300) NOT NULL,
  kaynak    VARCHAR(20),
  cihaz     VARCHAR(10),
  ilk       TIMESTAMPTZ NOT NULL DEFAULT now(),
  son       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ziyaretci_nabiz_son_idx ON ziyaretci_nabiz (son DESC);
