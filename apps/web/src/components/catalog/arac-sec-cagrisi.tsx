'use client'

import { Car, ChevronRight } from 'lucide-react'
import { useVehicleUi } from '@/components/vehicle/vehicle-ui-provider'

/**
 * Araç seçilmemiş listelerde (kategori, arama) en üstte: "Aracınızı seçin".
 * Reklamdan kategori sayfasına düşen ziyaretçi yüzlerce ürün yerine kendi
 * aracına uyanları görsün diye.
 */
export function AracSecCagrisi() {
  const { openSelector } = useVehicleUi()
  return (
    <button
      type="button"
      onClick={openSelector}
      className="mb-5 flex w-full items-center gap-3 rounded-xl border-2 border-brand-600 bg-brand-50 px-4 py-3.5 text-left transition-colors hover:bg-brand-100"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white">
        <Car size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] font-bold text-brand-800">Aracınızı seçin</b>
        <span className="block text-[13px] text-ink-600">Marka, model ve motoru seçin; size uyan ürünleri gösterelim.</span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-brand-700" />
    </button>
  )
}
