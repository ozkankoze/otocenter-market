/**
 * Ürün görselleri zaten hazır boyutta: 600×600, ortalama 9 kB, WEBP
 * (`/urun/<SKU>.webp` ve veritabanından gelen `/g/<SKU>.webp`).
 *
 * Bunları Vercel'in görsel işleyicisinden geçirmek dosyayı neredeyse hiç
 * küçültmüyordu, ama her görsel × boyut × biçim için ayrı ücret yazıyordu:
 * Kasım–Aralık 2026'da bir ayda 222 bin işlem, yaklaşık 14 dolar. Çoğunu
 * tarama botları tetikledi. Hazır görseller artık olduğu gibi sunuluyor.
 *
 * Logo gibi büyük PNG'ler bu kapsamda değil; onlar işlenmeye devam eder.
 */
export function hazirGorsel(url: string): boolean {
  const yol = url.split(/[?#]/)[0] ?? ''
  return /\.webp$/i.test(yol) || /\/urun\/[^/]+\.png$/i.test(yol)
}
