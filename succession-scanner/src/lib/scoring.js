// Calcule un score d'opportunité (0-100) à partir de données publiques uniquement :
// prix demandé, benchmark de marché (DVF) et ancienneté de la publication.
// Ce score sert à trier des annonces DÉJÀ publiées publiquement par un notaire/étude,
// pas à évaluer des personnes.

const MAX_DAYS_BONUS = 30 // au-delà de 90 jours de publication, le bonus n'augmente plus
const DAYS_CAP = 90

function daysSince(dateStr) {
  const published = new Date(dateStr)
  const now = new Date()
  return Math.max(0, Math.floor((now - published) / (1000 * 60 * 60 * 24)))
}

/**
 * @param {object} listing - une annonce (voir sampleListings.json)
 * @param {{pricePerSqm: number|null}} benchmark - résultat de fetchCommunePricePerSqm
 */
export function computeOpportunityScore(listing, benchmark) {
  const days = daysSince(listing.publishedDate)
  const daysBonus = Math.min(days, DAYS_CAP) / DAYS_CAP * MAX_DAYS_BONUS

  let priceGapPct = null
  let priceGapBonus = 0
  if (benchmark?.pricePerSqm && listing.surface > 0) {
    const askingPerSqm = listing.askingPrice / listing.surface
    priceGapPct = ((askingPerSqm - benchmark.pricePerSqm) / benchmark.pricePerSqm) * 100
    // Prix demandé déjà sous le marché => bonne affaire immédiate.
    // Prix demandé au-dessus du marché => marge de négociation potentielle, mais moins sûr.
    priceGapBonus = priceGapPct < 0
      ? Math.min(-priceGapPct, 40) // jusqu'à 40 pts si très en dessous du marché
      : Math.max(-priceGapPct * 0.5, -20) // pénalité si nettement au-dessus du marché
  }

  const base = 50
  const score = Math.round(Math.max(0, Math.min(100, base + daysBonus + priceGapBonus)))

  return {
    score,
    daysOnMarket: days,
    priceGapPct: priceGapPct !== null ? Math.round(priceGapPct * 10) / 10 : null,
  }
}
