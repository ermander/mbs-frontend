'use client'

import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'

import { boLink } from '@/components/backoffice/backoffice-ds'
import { DsModal } from '@/components/profit-tracker/giocate-in-corso/giocate-ds'
import { DsAlert } from '@/components/profit-tracker/tracker-ds'
import { cn } from '@/lib/utils'
import { getSitePromo } from '@/services/api/backoffice-site-promos-client'
import type { SitePromoDetail } from '@/types/site-promos'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="ds-subheading m-0 mb-2">{title}</h3>
      {children}
    </section>
  )
}

const listClass = 'm-0 flex list-disc flex-col gap-1 pl-5 text-sm text-ds-ink'

/** §14.440: la bozza della guida, come esce il guadagno, cosa non torna e i termini letti. */
export function SitePromoDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const [promo, setPromo] = useState<SitePromoDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getSitePromo(id)
      .then((data) => {
        if (!cancelled) setPromo(data)
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Errore nel caricamento della promo')
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const c = promo?.checks
  // Le frasi che il codice non ha ritrovato stanno nel loro avviso, non fra quelle buone.
  const found = promo?.quotes.filter(
    (q) => !c?.unfound.some((u) => u.field === q.field && u.quote === q.quote),
  )
  return (
    <DsModal
      open
      onOpenChange={(open) => !open && onClose()}
      size="lg"
      title={promo?.title ?? 'Promo'}
      description={c?.summary || undefined}
    >
      {error && <DsAlert>{error}</DsAlert>}
      {!promo && !error && <p className="m-0 text-sm text-ds-ink-muted">Caricamento…</p>}
      {promo && (
        <>
          <a
            href={promo.url}
            target="_blank"
            rel="noreferrer"
            className={cn(boLink, 'inline-flex w-fit items-center gap-1 text-sm')}
          >
            Pagina e termini sul sito <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
          {promo.lastError && (
            <DsAlert tone="warning">Lettura non riuscita: {promo.lastError}</DsAlert>
          )}
          {c && c.unfound.length > 0 && (
            <DsAlert tone="warning">
              Frasi che nei termini non ci sono:{' '}
              {c.unfound.map((q) => `${q.field} «${q.quote}»`).join('; ')}.
            </DsAlert>
          )}
          {c && c.unquoted.length > 0 && (
            <DsAlert tone="warning">
              Dati del calcolo senza una frase dei termini: {c.unquoted.join(', ')}.
            </DsAlert>
          )}
          <Section title="Bozza della guida">
            <p className="m-0 text-sm whitespace-pre-line text-ds-ink">
              {promo.guide ??
                (c
                  ? `Per questo tipo di promo non scriviamo ancora la guida. ${c.typeReason}`
                  : 'La promo è ancora da leggere.')}
            </p>
          </Section>
          {promo.lines.length > 0 && (
            <Section title="Come esce il guadagno medio">
              <ul className={listClass}>
                {promo.lines.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </Section>
          )}
          {c && c.contradictions.length + c.missing.length > 0 && (
            <Section title="Cosa non torna nei termini">
              <ul className={listClass}>
                {c.contradictions.map((x, i) => (
                  <li key={`c${i}`}>{x}</li>
                ))}
                {c.missing.map((x, i) => (
                  <li key={`m${i}`}>Non detto: {x}</li>
                ))}
              </ul>
            </Section>
          )}
          {found && found.length > 0 && (
            <Section title="Frasi dei termini usate">
              <ul className={listClass}>
                {found.map((q, i) => (
                  <li key={i}>
                    <span className="font-semibold">{q.field}</span>: «{q.quote}»
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {promo.terms && (
            <details>
              <summary className={cn(boLink, 'cursor-pointer text-sm')}>
                Testo letto dalla pagina
              </summary>
              <p className="m-0 mt-2 rounded-ds-md bg-ds-surface-sunken p-4 text-xs whitespace-pre-line text-ds-ink-muted">
                {promo.terms}
              </p>
            </details>
          )}
          {promo.model && (
            <p className="ds-caption m-0 text-ds-ink-muted">
              Letta con {promo.model}
              {promo.costUsd !== null &&
                `, ${promo.costUsd.toLocaleString('it-IT', { maximumFractionDigits: 3 })} $`}
            </p>
          )}
        </>
      )}
    </DsModal>
  )
}
