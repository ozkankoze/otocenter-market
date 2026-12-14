import 'server-only'
import { randomUUID } from 'node:crypto'
import { db, sql } from '@ocm/db'

/** Canlı destek ve anlık ziyaretçi — veritabanı işlemleri (bkz. migration 0009). */

export interface DestekMesaj {
  id: number
  gonderen: 'ZIYARETCI' | 'ADMIN'
  metin: string
  olusturma: string
}

export interface DestekOturumOzet {
  id: string
  ad: string | null
  iletisim: string | null
  sayfa: string | null
  durum: 'ACIK' | 'KAPALI'
  okunmamis: number
  sonMesaj: string
  sonMetin: string | null
  sonGonderen: string | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const gecerliOturum = (id: string | undefined | null): id is string => !!id && UUID.test(id)

const temizle = (m: string, uzunluk: number) =>
  m
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, uzunluk)

/** Ziyaretçi mesajı. Oturum yoksa oluşturur. Hız sınırı: 10 dakikada 20 mesaj. */
export async function ziyaretciMesaji(
  oturumId: string | null,
  metin: string,
  bilgi: { ad?: string | null; iletisim?: string | null; sayfa?: string | null },
): Promise<{ oturumId: string } | { hata: string }> {
  const m = temizle(metin, 1000)
  if (!m) return { hata: 'Mesaj boş olamaz.' }
  let id = gecerliOturum(oturumId) ? oturumId : null

  if (id) {
    const var_ = await sql<{ n: string }>`
      SELECT count(*)::text AS n FROM destek_mesaj
      WHERE oturum_id = ${id}::uuid AND gonderen = 'ZIYARETCI' AND olusturma > now() - interval '10 minutes'`.execute(
      db,
    )
    if (Number(var_.rows[0]?.n ?? 0) >= 20)
      return { hata: 'Çok fazla mesaj gönderdiniz. Lütfen biraz bekleyin.' }
    const r = await sql`
      UPDATE destek_oturum
      SET son_mesaj = now(), okunmamis_admin = okunmamis_admin + 1, durum = 'ACIK',
          ad = coalesce(${bilgi.ad ? temizle(bilgi.ad, 60) : null}, ad),
          iletisim = coalesce(${bilgi.iletisim ? temizle(bilgi.iletisim, 100) : null}, iletisim)
      WHERE id = ${id}::uuid`.execute(db)
    if (Number(r.numAffectedRows ?? 0) === 0) id = null
  }
  if (!id) {
    id = randomUUID()
    await sql`
      INSERT INTO destek_oturum (id, ad, iletisim, sayfa, okunmamis_admin)
      VALUES (${id}::uuid, ${bilgi.ad ? temizle(bilgi.ad, 60) : null}, ${bilgi.iletisim ? temizle(bilgi.iletisim, 100) : null},
              ${bilgi.sayfa ? temizle(bilgi.sayfa, 300) : null}, 1)`.execute(db)
  }
  await sql`INSERT INTO destek_mesaj (oturum_id, gonderen, metin) VALUES (${id}::uuid, 'ZIYARETCI', ${m})`.execute(
    db,
  )
  return { oturumId: id }
}

export async function adminMesaji(oturumId: string, metin: string) {
  const m = temizle(metin, 2000)
  if (!m || !gecerliOturum(oturumId)) return
  await sql`INSERT INTO destek_mesaj (oturum_id, gonderen, metin) VALUES (${oturumId}::uuid, 'ADMIN', ${m})`.execute(
    db,
  )
  await sql`
    UPDATE destek_oturum SET son_mesaj = now(), okunmamis_ziyaretci = okunmamis_ziyaretci + 1, okunmamis_admin = 0, admin_yaziyor = NULL
    WHERE id = ${oturumId}::uuid`.execute(db)
}

/** Yönetici cevap kutusuna yazıyor — ziyaretçide "yazıyor…" görünür (6 sn). */
export async function adminYaziyor(oturumId: string) {
  if (!gecerliOturum(oturumId)) return
  await sql`UPDATE destek_oturum SET admin_yaziyor = now() WHERE id = ${oturumId}::uuid`.execute(db)
}

export async function adminYaziyorMu(oturumId: string): Promise<boolean> {
  if (!gecerliOturum(oturumId)) return false
  try {
    const r = await sql<{ y: boolean }>`
      SELECT coalesce(admin_yaziyor > now() - interval '6 seconds', false) AS y FROM destek_oturum WHERE id = ${oturumId}::uuid`.execute(
      db,
    )
    return !!r.rows[0]?.y
  } catch {
    return false
  }
}

export async function mesajlar(oturumId: string, sonrakiId = 0): Promise<DestekMesaj[]> {
  if (!gecerliOturum(oturumId)) return []
  const r = await sql<{
    id: string
    gonderen: 'ZIYARETCI' | 'ADMIN'
    metin: string
    olusturma: Date
  }>`
    SELECT id, gonderen, metin, olusturma FROM destek_mesaj
    WHERE oturum_id = ${oturumId}::uuid AND id > ${sonrakiId}
    ORDER BY id LIMIT 200`.execute(db)
  return r.rows.map((x) => ({
    id: Number(x.id),
    gonderen: x.gonderen,
    metin: x.metin,
    olusturma: new Date(x.olusturma).toISOString(),
  }))
}

export async function okunduIsaretle(oturumId: string, kim: 'ADMIN' | 'ZIYARETCI') {
  if (!gecerliOturum(oturumId)) return
  if (kim === 'ADMIN')
    await sql`UPDATE destek_oturum SET okunmamis_admin = 0 WHERE id = ${oturumId}::uuid`.execute(db)
  else
    await sql`UPDATE destek_oturum SET okunmamis_ziyaretci = 0 WHERE id = ${oturumId}::uuid`.execute(
      db,
    )
}

export async function oturumDurumu(oturumId: string, durum: 'ACIK' | 'KAPALI') {
  if (!gecerliOturum(oturumId)) return
  await sql`UPDATE destek_oturum SET durum = ${durum} WHERE id = ${oturumId}::uuid`.execute(db)
}

export async function oturumlar(limit = 60): Promise<DestekOturumOzet[]> {
  const r = await sql<{
    id: string
    ad: string | null
    iletisim: string | null
    sayfa: string | null
    durum: 'ACIK' | 'KAPALI'
    okunmamis_admin: number
    son_mesaj: Date
    son_metin: string | null
    son_gonderen: string | null
  }>`
    SELECT o.id, o.ad, o.iletisim, o.sayfa, o.durum, o.okunmamis_admin, o.son_mesaj,
           m.metin AS son_metin, m.gonderen AS son_gonderen
    FROM destek_oturum o
    LEFT JOIN LATERAL (
      SELECT metin, gonderen FROM destek_mesaj WHERE oturum_id = o.id ORDER BY id DESC LIMIT 1
    ) m ON true
    ORDER BY (o.okunmamis_admin > 0) DESC, o.son_mesaj DESC
    LIMIT ${limit}`.execute(db)
  return r.rows.map((x) => ({
    id: x.id,
    ad: x.ad,
    iletisim: x.iletisim,
    sayfa: x.sayfa,
    durum: x.durum,
    okunmamis: Number(x.okunmamis_admin),
    sonMesaj: new Date(x.son_mesaj).toISOString(),
    sonMetin: x.son_metin,
    sonGonderen: x.son_gonderen,
  }))
}

export async function okunmamisToplam(): Promise<number> {
  try {
    const r = await sql<{
      n: string
    }>`SELECT coalesce(sum(okunmamis_admin), 0)::text AS n FROM destek_oturum`.execute(db)
    return Number(r.rows[0]?.n ?? 0)
  } catch {
    return 0 // migration uygulanmadıysa panel bozulmasın
  }
}

/* ── Anlık ziyaretçi ─────────────────────────────────────────────────────── */

/**
 * Sekmenin nabzı. `oturumId` ziyaretçinin destek çerezi (varsa). Sekmeye bağlı
 * destek oturumunu ve ziyaretçinin okumadığı yönetici mesajı sayısını döner —
 * yönetici panelden ilk mesajı attıysa sekme bunu buradan öğrenir.
 */
export async function nabiz(
  sekme: string,
  sayfa: string,
  kaynak: string | null,
  cihaz: string | null,
  oturumId: string | null = null,
  istatistik = true,
): Promise<{ oturum: string | null; yeni: number }> {
  if (!/^[a-z0-9-]{8,40}$/i.test(sekme)) return { oturum: null, yeni: 0 }
  const cerez = gecerliOturum(oturumId) ? oturumId : null
  const r = await sql<{ destek_oturum: string | null }>`
    INSERT INTO ziyaretci_nabiz (sekme_id, sayfa, kaynak, cihaz, destek_oturum)
    VALUES (${sekme}, ${temizle(sayfa, 300)}, ${kaynak ? temizle(kaynak, 20) : null}, ${cihaz ? temizle(cihaz, 10) : null}, ${cerez}::uuid)
    ON CONFLICT (sekme_id) DO UPDATE SET sayfa = EXCLUDED.sayfa, son = now(),
      destek_oturum = coalesce(EXCLUDED.destek_oturum, ziyaretci_nabiz.destek_oturum)
    RETURNING destek_oturum`.execute(db)
  // Kalıcı ziyaret kaydı (istatistik): sekmenin ilk nabzında açılır, sonra dakikada bir güncellenir
  if (istatistik)
    try {
      await sql`
      INSERT INTO ziyaret (sekme_id, kaynak, cihaz, ilk_sayfa)
      VALUES (${sekme}, ${kaynak ? temizle(kaynak, 20) : null}, ${cihaz ? temizle(cihaz, 10) : null}, ${temizle(sayfa, 300)})
      ON CONFLICT (sekme_id) DO UPDATE SET son = now() WHERE ziyaret.son < now() - interval '1 minute'`.execute(
        db,
      )
    } catch {
      /* migration 0012 uygulanmadıysa nabız bozulmasın */
    }
  // Eski kayıtları ara sıra temizle
  if (Math.random() < 0.05) {
    await sql`DELETE FROM ziyaretci_nabiz WHERE son < now() - interval '1 hour'`.execute(db)
    await sql`DELETE FROM ziyaret WHERE ilk < now() - interval '90 days'`
      .execute(db)
      .catch(() => undefined)
  }
  const oturum = r.rows[0]?.destek_oturum ?? null
  if (!oturum) return { oturum: null, yeni: 0 }
  const o = await sql<{
    n: number
  }>`SELECT okunmamis_ziyaretci AS n FROM destek_oturum WHERE id = ${oturum}::uuid`.execute(db)
  return { oturum, yeni: Number(o.rows[0]?.n ?? 0) }
}

export interface ZiyaretDonemi {
  etiket: string
  toplam: number
  reklam: number
  google: number
  direkt: number
  diger: number
  mobil: number
}

/** Son 24 saat / 7 gün / 30 gün ziyaret sayıları ve kaynakları. */
export async function ziyaretIstatistik(): Promise<{
  donemler: ZiyaretDonemi[]
  baslangic: string | null
}> {
  try {
    const r = await sql<{
      d: string
      toplam: string
      reklam: string
      google: string
      direkt: string
      diger: string
      mobil: string
    }>`
      WITH d(d, aralik, sira) AS (VALUES ('Son 24 saat', interval '24 hours', 1), ('Son 7 gün', interval '7 days', 2), ('Son 30 gün', interval '30 days', 3))
      SELECT d.d,
        count(z.*)::text AS toplam,
        count(*) FILTER (WHERE z.kaynak = 'reklam')::text AS reklam,
        count(*) FILTER (WHERE z.kaynak = 'google')::text AS google,
        count(*) FILTER (WHERE z.kaynak = 'direkt' OR (z.kaynak IS NULL AND z.sekme_id IS NOT NULL))::text AS direkt,
        count(*) FILTER (WHERE z.kaynak IN ('sosyal', 'diger'))::text AS diger,
        count(*) FILTER (WHERE z.cihaz = 'mobil')::text AS mobil
      FROM d LEFT JOIN ziyaret z ON z.ilk > now() - d.aralik
      GROUP BY d.d, d.sira ORDER BY d.sira`.execute(db)
    const b = await sql<{ ilk: Date | null }>`SELECT min(ilk) AS ilk FROM ziyaret`.execute(db)
    return {
      donemler: r.rows.map((x) => ({
        etiket: x.d,
        toplam: Number(x.toplam),
        reklam: Number(x.reklam),
        google: Number(x.google),
        direkt: Number(x.direkt),
        diger: Number(x.diger),
        mobil: Number(x.mobil),
      })),
      baslangic: b.rows[0]?.ilk ? new Date(b.rows[0].ilk).toISOString() : null,
    }
  } catch {
    return { donemler: [], baslangic: null }
  }
}

export interface SitedekiZiyaretci {
  sekme: string
  sayfa: string
  kaynak: string | null
  cihaz: string | null
  ilk: string
  son: string
  oturum: string | null
  ad: string | null
}

/** Son 70 sn'de nabız atan sekmeler — panelde tek tek listelenir. */
export async function sitedekiZiyaretciler(): Promise<SitedekiZiyaretci[]> {
  try {
    const r = await sql<{
      sekme_id: string
      sayfa: string
      kaynak: string | null
      cihaz: string | null
      ilk: Date
      son: Date
      destek_oturum: string | null
      ad: string | null
    }>`
      SELECT z.sekme_id, z.sayfa, z.kaynak, z.cihaz, z.ilk, z.son, z.destek_oturum, coalesce(o.ad, o.iletisim) AS ad
      FROM ziyaretci_nabiz z LEFT JOIN destek_oturum o ON o.id = z.destek_oturum
      WHERE z.son > now() - interval '70 seconds'
      ORDER BY z.ilk DESC LIMIT 100`.execute(db)
    return r.rows.map((x) => ({
      sekme: x.sekme_id,
      sayfa: x.sayfa,
      kaynak: x.kaynak,
      cihaz: x.cihaz,
      ilk: new Date(x.ilk).toISOString(),
      son: new Date(x.son).toISOString(),
      oturum: x.destek_oturum,
      ad: x.ad,
    }))
  } catch {
    return []
  }
}

/**
 * Yönetici, sitedeki bir ziyaretçiye ilk mesajı atar. Sekmenin destek oturumu
 * yoksa açılır ve sekmeye bağlanır. Oturum kimliğini döner.
 */
export async function ziyaretciyeMesaj(sekme: string, metin: string): Promise<string | null> {
  if (!/^[a-z0-9-]{8,40}$/i.test(sekme) || !temizle(metin, 2000)) return null
  const r = await sql<{ destek_oturum: string | null; sayfa: string }>`
    SELECT destek_oturum, sayfa FROM ziyaretci_nabiz WHERE sekme_id = ${sekme}`.execute(db)
  const satir = r.rows[0]
  if (!satir) return null
  let id = satir.destek_oturum
  if (!id) {
    id = randomUUID()
    await sql`INSERT INTO destek_oturum (id, sayfa) VALUES (${id}::uuid, ${satir.sayfa})`.execute(
      db,
    )
    await sql`UPDATE ziyaretci_nabiz SET destek_oturum = ${id}::uuid WHERE sekme_id = ${sekme}`.execute(
      db,
    )
  }
  await adminMesaji(id, metin)
  return id
}

export interface AnlikZiyaret {
  toplam: number
  reklam: number
  mobil: number
  sayfalar: Array<{ sayfa: string; n: number }>
}

export async function anlikZiyaretciler(): Promise<AnlikZiyaret> {
  try {
    const r = await sql<{ sayfa: string; kaynak: string | null; cihaz: string | null }>`
      SELECT sayfa, kaynak, cihaz FROM ziyaretci_nabiz WHERE son > now() - interval '70 seconds'`.execute(
      db,
    )
    const sayac = new Map<string, number>()
    for (const x of r.rows) sayac.set(x.sayfa, (sayac.get(x.sayfa) ?? 0) + 1)
    return {
      toplam: r.rows.length,
      reklam: r.rows.filter((x) => x.kaynak === 'reklam').length,
      mobil: r.rows.filter((x) => x.cihaz === 'mobil').length,
      sayfalar: [...sayac.entries()]
        .map(([sayfa, n]) => ({ sayfa, n }))
        .sort((a, b) => b.n - a.n)
        .slice(0, 8),
    }
  } catch {
    return { toplam: 0, reklam: 0, mobil: 0, sayfalar: [] }
  }
}
