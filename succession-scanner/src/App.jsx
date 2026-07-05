import { useEffect, useMemo, useState } from 'react'
import sampleListings from './data/sampleListings.json'
import { fetchCommunePricePerSqm } from './lib/dvf.js'
import { computeOpportunityScore } from './lib/scoring.js'
import OfferEmailModal from './components/OfferEmailModal.jsx'

const SALE_TYPES = ['Tous', 'Vente amiable de succession', 'Vente sur licitation']

function formatEUR(value) {
  return value.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
}

function scoreColor(score) {
  if (score >= 70) return { color: '#059669', bg: '#d1fae5' }
  if (score >= 45) return { color: '#d97706', bg: '#fef3c7' }
  return { color: '#6b7280', bg: '#f3f4f6' }
}

export default function App() {
  const [enriched, setEnriched] = useState(() =>
    sampleListings.map((listing) => ({ listing, benchmark: null, scoring: computeOpportunityScore(listing, null) }))
  )
  const [loadingBenchmarks, setLoadingBenchmarks] = useState(true)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('Tous')
  const [saleType, setSaleType] = useState('Tous')
  const [maxPrice, setMaxPrice] = useState('')
  const [sortKey, setSortKey] = useState('score')
  const [selectedListing, setSelectedListing] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function loadBenchmarks() {
      setLoadingBenchmarks(true)
      const results = await Promise.all(
        sampleListings.map(async (listing) => {
          const benchmark = await fetchCommunePricePerSqm(listing.inseeCode, listing.type)
          return { listing, benchmark, scoring: computeOpportunityScore(listing, benchmark) }
        })
      )
      if (!cancelled) {
        setEnriched(results)
        setLoadingBenchmarks(false)
      }
    }

    loadBenchmarks()
    return () => {
      cancelled = true
    }
  }, [])

  const departments = useMemo(() => {
    const set = new Set(sampleListings.map((l) => l.department))
    return ['Tous', ...Array.from(set).sort()]
  }, [])

  const filtered = useMemo(() => {
    return enriched
      .filter(({ listing }) => {
        if (department !== 'Tous' && listing.department !== department) return false
        if (saleType !== 'Tous' && listing.saleType !== saleType) return false
        if (maxPrice && listing.askingPrice > Number(maxPrice)) return false
        if (search) {
          const haystack = `${listing.title} ${listing.city} ${listing.address}`.toLowerCase()
          if (!haystack.includes(search.toLowerCase())) return false
        }
        return true
      })
      .sort((a, b) => {
        if (sortKey === 'score') return b.scoring.score - a.scoring.score
        if (sortKey === 'price') return a.listing.askingPrice - b.listing.askingPrice
        if (sortKey === 'date') return new Date(b.listing.publishedDate) - new Date(a.listing.publishedDate)
        return 0
      })
  }, [enriched, department, saleType, maxPrice, search, sortKey])

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', padding: '32px 20px' }}>
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#111827' }}>Veille Successions Immobilières</h1>
        <p style={{ color: '#6b7280', marginTop: 4, fontSize: 14, maxWidth: 720 }}>
          Suivi des ventes immobilières de succession <strong>déjà publiées publiquement</strong> par des notaires
          ou plateformes de ventes notariales, comparées au marché local (DVF), pour prioriser vos offres.
        </p>
      </header>

      <div style={filterBarStyle}>
        <input
          type="text"
          placeholder="Rechercher (ville, adresse, titre)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ ...filterInputStyle, flex: 2, minWidth: 220 }}
        />
        <select value={department} onChange={(e) => setDepartment(e.target.value)} style={filterInputStyle}>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select value={saleType} onChange={(e) => setSaleType(e.target.value)} style={filterInputStyle}>
          {SALE_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Prix max (€)"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          style={{ ...filterInputStyle, width: 140 }}
        />
        <select value={sortKey} onChange={(e) => setSortKey(e.target.value)} style={filterInputStyle}>
          <option value="score">Trier : score d'opportunité</option>
          <option value="price">Trier : prix croissant</option>
          <option value="date">Trier : plus récent</option>
        </select>
      </div>

      {loadingBenchmarks && (
        <div style={{ fontSize: 13, color: '#6b7280', marginBottom: 12 }}>
          Chargement des benchmarks de prix (DVF)…
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {filtered.length === 0 && (
          <div style={{ color: '#6b7280', fontSize: 14, padding: 24, textAlign: 'center' }}>
            Aucune annonce ne correspond à ces filtres.
          </div>
        )}

        {filtered.map(({ listing, benchmark, scoring }) => {
          const sc = scoreColor(scoring.score)
          return (
            <div key={listing.id} style={cardStyle}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700 }}>{listing.title}</h3>
                  <span style={{ ...badgeStyle, background: sc.bg, color: sc.color }}>
                    Score {scoring.score}
                  </span>
                  <span style={{ ...badgeStyle, background: '#e8f0fd', color: '#1d6fe8' }}>
                    {listing.saleType}
                  </span>
                </div>
                <div style={{ color: '#6b7280', fontSize: 13, marginTop: 4 }}>
                  {listing.address}, {listing.postalCode} {listing.city} — {listing.surface} m² · {listing.rooms} pièces
                </div>
                <div style={{ fontSize: 13, marginTop: 6 }}>
                  Publié le {new Date(listing.publishedDate).toLocaleDateString('fr-FR')}
                  {' · '}source : <a href={listing.sourceUrl} target="_blank" rel="noreferrer">{listing.sourceName}</a>
                </div>
                <div style={{ fontSize: 13, marginTop: 4, color: '#374151' }}>
                  {benchmark?.pricePerSqm
                    ? `Marché local (DVF, ${benchmark.sampleSize} transactions) : ${formatEUR(benchmark.pricePerSqm)}/m²`
                    : 'Benchmark DVF indisponible pour cette commune'}
                  {scoring.priceGapPct !== null && (
                    <span style={{ marginLeft: 8, fontWeight: 600, color: scoring.priceGapPct < 0 ? '#059669' : '#d97706' }}>
                      {scoring.priceGapPct < 0 ? `${scoring.priceGapPct}% sous le marché` : `+${scoring.priceGapPct}% au-dessus du marché`}
                    </span>
                  )}
                </div>
              </div>

              <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                <div style={{ fontSize: 20, fontWeight: 800 }}>{formatEUR(listing.askingPrice)}</div>
                <div style={{ fontSize: 12, color: '#6b7280' }}>{listing.contact.role} : {listing.contact.name}</div>
                <button onClick={() => setSelectedListing(listing)} style={ctaButtonStyle}>
                  Préparer une offre
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {selectedListing && (
        <OfferEmailModal listing={selectedListing} onClose={() => setSelectedListing(null)} />
      )}
    </div>
  )
}

const filterBarStyle = {
  display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20,
}

const filterInputStyle = {
  padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 14, background: '#fff',
}

const cardStyle = {
  display: 'flex', justifyContent: 'space-between', gap: 20, background: '#fff',
  border: '1px solid #e5e7eb', borderRadius: 12, padding: 18, flexWrap: 'wrap',
}

const badgeStyle = {
  fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999,
}

const ctaButtonStyle = {
  background: '#1d6fe8', color: '#fff', border: 'none', padding: '8px 14px',
  borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
}
