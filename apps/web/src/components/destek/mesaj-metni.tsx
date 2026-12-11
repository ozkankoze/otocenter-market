import * as React from 'react'

/** Mesaj metnindeki http(s) bağlantılarını tıklanabilir yapar; başka HTML yok. */
export function MesajMetni({ metin, acik = false }: { metin: string; acik?: boolean }) {
  const parcalar = metin.split(/(https?:\/\/[^\s<>"']+)/g)
  return (
    <>
      {parcalar.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a
            key={i}
            href={p}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className={acik ? 'break-all text-white underline' : 'break-all text-brand-600 underline'}
          >
            {p.replace(/^https?:\/\/(www\.)?/, '')}
          </a>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  )
}
