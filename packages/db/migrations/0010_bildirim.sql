-- ════════════════════════════════════════════════════════════════════════════
--  0010 · BİLDİRİMLER (Telegram) ve basit ayar deposu
-- ════════════════════════════════════════════════════════════════════════════
--
--  ayar:           panelden değiştirilen küçük ayarlar (ör. telegram_chat_id)
--  bildirim_kaydi: pazaryeri siparişleri için "bu siparişi zaten bildirdim"
--                  kaydı — her 10 dk çalışan kontrol aynı siparişi iki kez
--                  bildirmesin.
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE ayar (
  anahtar    VARCHAR(60) PRIMARY KEY,
  deger      TEXT,
  guncelleme TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE bildirim_kaydi (
  anahtar   VARCHAR(120) PRIMARY KEY,
  olusturma TIMESTAMPTZ NOT NULL DEFAULT now()
);
