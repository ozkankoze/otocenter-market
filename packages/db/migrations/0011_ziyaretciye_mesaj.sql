-- ════════════════════════════════════════════════════════════════════════════
--  0011 · SİTEDEKİ ZİYARETÇİYE MESAJ
-- ════════════════════════════════════════════════════════════════════════════
--
--  Panelden "Şu an sitede" listesindeki bir ziyaretçiye ilk mesajı yönetici
--  atabilir. Sekme ile destek oturumu burada eşlenir; ziyaretçinin sekmesi bir
--  sonraki nabızda (≤15 sn) mesajı alır ve sohbet balonunda gösterir.
-- ════════════════════════════════════════════════════════════════════════════

ALTER TABLE ziyaretci_nabiz ADD COLUMN destek_oturum UUID;

-- "Yazıyor…" göstergesi: yönetici cevap kutusuna yazarken birkaç sn'de bir
-- güncellenir; ziyaretçi son 6 sn içindeyse "yazıyor…" görür.
ALTER TABLE destek_oturum ADD COLUMN admin_yaziyor TIMESTAMPTZ;
