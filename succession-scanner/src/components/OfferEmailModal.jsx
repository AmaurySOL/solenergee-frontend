import { useState } from 'react'

function buildDefaultEmail(listing, offerPrice, buyerName) {
  const subject = `Proposition d'achat - ${listing.title} - ${listing.address}, ${listing.city}`

  const body = `Bonjour${listing.contact.name ? ' ' + listing.contact.name : ''},

Je me permets de vous contacter au sujet de l'annonce publiée sur ${listing.sourceName}
concernant le bien situé ${listing.address}, ${listing.postalCode} ${listing.city}
(réf. ${listing.id}).

Je souhaiterais soumettre une offre d'achat à hauteur de ${offerPrice.toLocaleString('fr-FR')} €,
sous réserve des conditions d'usage (visite, diagnostic, financement).

Je reste disponible pour échanger sur les modalités et le calendrier de la succession.

Cordialement,
${buyerName || '[Votre nom]'}`

  return { subject, body }
}

export default function OfferEmailModal({ listing, onClose }) {
  const [offerPrice, setOfferPrice] = useState(listing.askingPrice)
  const [buyerName, setBuyerName] = useState('')
  const [draft, setDraft] = useState(() => buildDefaultEmail(listing, listing.askingPrice, ''))
  const [copied, setCopied] = useState(false)

  const regenerate = (nextPrice, nextName) => {
    setDraft(buildDefaultEmail(listing, nextPrice, nextName))
  }

  const mailtoHref = `mailto:${encodeURIComponent(listing.contact.email)}` +
    `?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(`À : ${listing.contact.email}\nObjet : ${draft.subject}\n\n${draft.body}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>Générer une offre — {listing.title}</h2>
          <button onClick={onClose} style={closeButtonStyle}>✕</button>
        </div>

        <div style={noteStyle}>
          Ce brouillon est adressé au contact publiquement indiqué sur l'annonce
          ({listing.contact.role} — {listing.sourceName}). Relisez-le avant tout envoi :
          rien n'est envoyé automatiquement.
        </div>

        <div style={rowStyle}>
          <label style={labelStyle}>
            Votre nom
            <input
              type="text"
              value={buyerName}
              onChange={(e) => {
                setBuyerName(e.target.value)
                regenerate(offerPrice, e.target.value)
              }}
              style={inputStyle}
              placeholder="Jean Dupont"
            />
          </label>
          <label style={labelStyle}>
            Montant de l'offre (€)
            <input
              type="number"
              value={offerPrice}
              onChange={(e) => {
                const val = Number(e.target.value) || 0
                setOfferPrice(val)
                regenerate(val, buyerName)
              }}
              style={inputStyle}
            />
          </label>
        </div>

        <label style={{ ...labelStyle, marginTop: 12 }}>
          Objet
          <input
            type="text"
            value={draft.subject}
            onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            style={inputStyle}
          />
        </label>

        <label style={{ ...labelStyle, marginTop: 12 }}>
          Message
          <textarea
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            style={{ ...inputStyle, height: 220, resize: 'vertical', fontFamily: 'inherit' }}
          />
        </label>

        <div style={{ fontSize: 13, color: '#6b7280', marginTop: 8 }}>
          Destinataire : {listing.contact.name} ({listing.contact.email})
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button onClick={copyToClipboard} style={secondaryButtonStyle}>
            {copied ? 'Copié ✓' : 'Copier le texte'}
          </button>
          <a href={mailtoHref} style={primaryButtonStyle}>
            Ouvrir dans ma messagerie
          </a>
        </div>
      </div>
    </div>
  )
}

const overlayStyle = {
  position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16,
}

const modalStyle = {
  background: '#fff', borderRadius: 12, padding: 24, width: '100%', maxWidth: 560,
  maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
}

const noteStyle = {
  fontSize: 13, color: '#7c3aed', background: '#ede9fe', borderRadius: 8,
  padding: '10px 12px', marginBottom: 16, lineHeight: 1.5,
}

const rowStyle = { display: 'flex', gap: 12 }

const labelStyle = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600, flex: 1, color: '#374151' }

const inputStyle = {
  padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 14, fontWeight: 400,
}

const closeButtonStyle = {
  border: 'none', background: 'transparent', fontSize: 18, cursor: 'pointer', color: '#6b7280',
}

const primaryButtonStyle = {
  background: '#1d6fe8', color: '#fff', padding: '10px 16px', borderRadius: 8,
  fontSize: 14, fontWeight: 600, textDecoration: 'none', textAlign: 'center', flex: 1,
}

const secondaryButtonStyle = {
  background: '#f3f4f6', color: '#111827', padding: '10px 16px', borderRadius: 8,
  fontSize: 14, fontWeight: 600, border: 'none', cursor: 'pointer', flex: 1,
}
