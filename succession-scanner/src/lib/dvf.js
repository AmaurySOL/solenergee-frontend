// Benchmark de prix de marché à partir des DVF (Demandes de Valeurs Foncières),
// la base officielle et publique des transactions immobilières réelles (data.gouv.fr / DGFiP).
// On utilise ici le miroir public https://api.cquest.org/dvf, une API en lecture seule
// exposant ces données ouvertes. Aucune donnée personnelle n'est interrogée : uniquement
// des transactions déjà rendues publiques par l'administration.

const DVF_API_BASE = 'https://api.cquest.org/dvf'

const TYPE_LOCAL_MAP = {
  Maison: 'Maison',
  Appartement: 'Appartement',
  Immeuble: 'Maison', // pas de type dédié dans DVF, on rapproche du bâti
}

function median(values) {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

/**
 * Récupère un prix médian au m² pour une commune (par code INSEE) et un type de bien,
 * à partir des transactions DVF récentes. Retourne null si l'API est indisponible
 * ou si aucune transaction comparable n'est trouvée (l'appelant doit gérer ce cas).
 */
export async function fetchCommunePricePerSqm(inseeCode, propertyType) {
  const typeLocal = TYPE_LOCAL_MAP[propertyType] || 'Maison'
  const url = `${DVF_API_BASE}?code_commune=${encodeURIComponent(inseeCode)}&type_local=${encodeURIComponent(typeLocal)}`

  let response
  try {
    response = await fetch(url)
  } catch (err) {
    return { pricePerSqm: null, sampleSize: 0, error: 'network' }
  }

  if (!response.ok) {
    return { pricePerSqm: null, sampleSize: 0, error: `http_${response.status}` }
  }

  const payload = await response.json().catch(() => null)
  const rows = payload?.resultats ?? []

  const pricesPerSqm = rows
    .filter((row) => Number(row.valeur_fonciere) > 0 && Number(row.surface_reelle_bati) > 0)
    .map((row) => Number(row.valeur_fonciere) / Number(row.surface_reelle_bati))
    .filter((value) => Number.isFinite(value) && value > 200 && value < 20000) // filtre anti-aberrations

  const pricePerSqm = median(pricesPerSqm)

  return {
    pricePerSqm: pricePerSqm ? Math.round(pricePerSqm) : null,
    sampleSize: pricesPerSqm.length,
    error: pricePerSqm ? null : 'no_data',
  }
}
