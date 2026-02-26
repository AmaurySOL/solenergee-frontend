import { useState, useEffect, useMemo } from "react";

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION API - Ton backend Railway
// ═══════════════════════════════════════════════════════════════════════════
const API_URL = "https://web-production-3e972.up.railway.app/api";
const API_KEY = "SuividesAOSOLENERGEE";

const apiCall = async (endpoint, options = {}) => {
  const headers = {
    "Content-Type": "application/json",
    "x-api-key": API_KEY,
    ...options.headers,
  };
  const response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || "Erreur API");
  }
  return response.json();
};

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS & UTILS
// ═══════════════════════════════════════════════════════════════════════════
const STATUS_CONFIG = {
  "1. Envoyés":    { color: "#1d6fe8", bg: "#e8f0fd", label: "Envoyés" },
  "2. Montage":    { color: "#7c3aed", bg: "#ede9fe", label: "Montage" },
  "3. A étudier":  { color: "#d97706", bg: "#fef3c7", label: "À étudier" },
  "1. Répondu":    { color: "#059669", bg: "#d1fae5", label: "Répondu" },
  "4. Perdu":      { color: "#dc2626", bg: "#fee2e2", label: "Perdu" },
  "5. No rep":     { color: "#6b7280", bg: "#f3f4f6", label: "No rep" },
  "6. StandBy":    { color: "#f59e0b", bg: "#fef9c3", label: "StandBy" },
};

const STATUS_OPTIONS_PUBLIC = ["1. Envoyés","2. Montage","3. A étudier","4. Perdu","5. No rep","6. StandBy"];
const STATUS_OPTIONS_PRIVE  = ["1. Répondu","2. Montage","3. A étudier","4. Perdu","5. No rep","6. StandBy"];

const EMPTY_PROJECT = { ref:"", statut:"3. A étudier", dep:"", client:"", date_limite:"", date_rendu:"", date_decision:"", montant:0, visite:"", date_visite:"", charge:"", commentaire:"", prix_note:"", tech_note:"", env_note:"" };

function fmtMoney(v) {
  if (!v || v === 0) return "–";
  return new Intl.NumberFormat("fr-FR", { style:"currency", currency:"EUR", maximumFractionDigits:0 }).format(v);
}

function fmtDate(d) {
  if (!d) return "–";
  try {
    const dt = new Date(d);
    if (isNaN(dt)) return d;
    return dt.toLocaleDateString("fr-FR");
  } catch { return d; }
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d)) return null;
  const now = new Date();
  now.setHours(0,0,0,0);
  return Math.floor((d - now) / 86400000);
}

// Convertit les noms de colonnes de la BDD vers le format frontend
const dbToFront = (p) => ({
  id: p.id,
  ref: p.ref || "",
  statut: p.statut,
  dep: p.dep || "",
  client: p.client,
  dateLimite: p.date_limite || "",
  dateRendu: p.date_rendu || "",
  dateDecision: p.date_decision || "",
  montant: p.montant || 0,
  visite: p.visite || "",
  dateVisite: p.date_visite || "",
  charge: p.charge || "",
  commentaire: p.commentaire || "",
  prixNote: p.prix_note || "",
  techNote: p.tech_note || "",
  envNote: p.env_note || "",
});

// Convertit du format frontend vers la BDD
const frontToDb = (p) => ({
  ref: p.ref || null,
  statut: p.statut,
  dep: p.dep || null,
  client: p.client,
  date_limite: p.dateLimite || null,
  date_rendu: p.dateRendu || null,
  date_decision: p.dateDecision || null,
  montant: parseInt(p.montant) || 0,
  visite: p.visite || null,
  date_visite: p.dateVisite || null,
  charge: p.charge || null,
  commentaire: p.commentaire || null,
  prix_note: p.prixNote || null,
  tech_note: p.techNote || null,
  env_note: p.envNote || null,
});

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || { color:"#6b7280", bg:"#f3f4f6", label: status };
  return (
    <span style={{ background: cfg.bg, color: cfg.color, padding:"2px 10px", borderRadius:99, fontSize:12, fontWeight:600, whiteSpace:"nowrap" }}>
      {cfg.label}
    </span>
  );
}

function AlertBanner({ projects }) {
  const urgent = projects.filter(p => {
    const days = daysUntil(p.dateLimite);
    return days !== null && days >= 0 && days <= 14 && p.statut !== "4. Perdu" && p.statut !== "5. No rep";
  }).sort((a,b) => new Date(a.dateLimite) - new Date(b.dateLimite));

  if (urgent.length === 0) return null;
  return (
    <div style={{ background:"#fff7ed", border:"1px solid #fed7aa", borderRadius:10, padding:"12px 16px", marginBottom:20, display:"flex", alignItems:"flex-start", gap:12 }}>
      <span style={{ fontSize:20 }}>⚠️</span>
      <div>
        <div style={{ fontWeight:700, color:"#9a3412", marginBottom:6, fontSize:14 }}>
          {urgent.length} dossier{urgent.length > 1 ? "s" : ""} avec date limite dans moins de 14 jours
        </div>
        <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
          {urgent.map(p => {
            const days = daysUntil(p.dateLimite);
            return (
              <span key={p.id} style={{ background: days <= 3 ? "#fee2e2" : "#fef3c7", color: days <= 3 ? "#991b1b" : "#92400e", borderRadius:8, padding:"3px 10px", fontSize:12, fontWeight:600 }}>
                {p.client} — {days === 0 ? "Aujourd'hui !" : `J-${days}`}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div style={{ background:"#fff", borderRadius:14, padding:"18px 22px", boxShadow:"0 1px 4px rgba(0,0,0,0.07)", flex:1, minWidth:130 }}>
      <div style={{ fontSize:13, color:"#6b7280", marginBottom:4, fontWeight:500 }}>{label}</div>
      <div style={{ fontSize:28, fontWeight:800, color: color || "#1e293b", lineHeight:1 }}>{value}</div>
      {sub && <div style={{ fontSize:12, color:"#94a3b8", marginTop:4 }}>{sub}</div>}
    </div>
  );
}

function Modal({ project, tab, onSave, onClose }) {
  const [form, setForm] = useState({ ...project });
  const statusOpts = tab === "Public" ? STATUS_OPTIONS_PUBLIC : STATUS_OPTIONS_PRIVE;
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(15,23,42,0.5)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background:"#fff", borderRadius:18, padding:32, width:"100%", maxWidth:680, maxHeight:"90vh", overflowY:"auto", boxShadow:"0 20px 60px rgba(0,0,0,0.2)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
          <h2 style={{ margin:0, fontSize:20, fontWeight:800, color:"#1e293b" }}>
            {project.id ? "Modifier le projet" : "Nouveau projet"}
          </h2>
          <button onClick={onClose} style={{ border:"none", background:"#f1f5f9", borderRadius:8, width:32, height:32, cursor:"pointer", fontSize:16 }}>✕</button>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          {tab === "Public" && <Field label="Référence" value={form.ref} onChange={v => set("ref",v)} />}
          <div>
            <label style={labelStyle}>Statut</label>
            <select value={form.statut} onChange={e => set("statut",e.target.value)} style={inputStyle}>
              {statusOpts.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          {tab === "Public" && <Field label="Département" value={form.dep} onChange={v => set("dep",v)} />}
          <Field label="Client" value={form.client} onChange={v => set("client",v)} span />
          <Field label="Date limite" type="date" value={form.dateLimite} onChange={v => set("dateLimite",v)} />
          <Field label="Date rendu" type="date" value={form.dateRendu} onChange={v => set("dateRendu",v)} />
          <Field label="Date décision" value={form.dateDecision} onChange={v => set("dateDecision",v)} />
          <Field label="Montant HT (€)" type="number" value={form.montant} onChange={v => set("montant",v)} />
          <Field label="Infos visite" value={form.visite} onChange={v => set("visite",v)} span />
          <Field label="Date de visite" value={form.dateVisite} onChange={v => set("dateVisite",v)} />
          <Field label="Chargé visite" value={form.charge} onChange={v => set("charge",v)} />
          <Field label="Commentaire" value={form.commentaire} onChange={v => set("commentaire",v)} span multiline />
          <Field label="Résultat prix" value={form.prixNote} onChange={v => set("prixNote",v)} />
          <Field label="Résultat technique" value={form.techNote} onChange={v => set("techNote",v)} />
          <Field label="Protection env. / délai" value={form.envNote} onChange={v => set("envNote",v)} />
        </div>

        <div style={{ display:"flex", gap:12, marginTop:24, justifyContent:"flex-end" }}>
          <button onClick={onClose} style={{ padding:"10px 20px", border:"1px solid #e2e8f0", borderRadius:9, background:"#fff", cursor:"pointer", fontWeight:600 }}>Annuler</button>
          <button onClick={() => onSave(form)} style={{ padding:"10px 24px", border:"none", borderRadius:9, background:"#f59e0b", color:"#fff", cursor:"pointer", fontWeight:700, fontSize:14 }}>
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}

const labelStyle = { display:"block", fontSize:12, fontWeight:600, color:"#64748b", marginBottom:5, textTransform:"uppercase", letterSpacing:"0.04em" };
const inputStyle = { width:"100%", padding:"8px 12px", border:"1px solid #e2e8f0", borderRadius:8, fontSize:14, outline:"none", boxSizing:"border-box", fontFamily:"inherit" };

function Field({ label, value, onChange, type="text", span=false, multiline=false }) {
  const el = multiline
    ? <textarea value={value||""} onChange={e=>onChange(e.target.value)} style={{...inputStyle, resize:"vertical", minHeight:72}} rows={3} />
    : <input type={type} value={value||""} onChange={e=>onChange(e.target.value)} style={inputStyle} />;
  return (
    <div style={span ? { gridColumn:"1/-1" } : {}}>
      <label style={labelStyle}>{label}</label>
      {el}
    </div>
  );
}

// ─── EMAIL IMPORT MODAL (Fonctionne toujours avec Claude API) ────────────────
function EmailImportModal({ onClose, onImport, tab }) {
  const [emailText, setEmailText] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState({});

  const parse = async () => {
    if (!emailText.trim()) return;
    setLoading(true);
    setError("");
    setResults(null);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({
          model:"claude-sonnet-4-5-20250929",
          max_tokens:1000,
          system:`Tu es un assistant spécialisé dans l'analyse d'appels d'offres (AO) solaires/photovoltaïques.
Analyse l'email fourni et extrais TOUS les appels d'offres qui y sont mentionnés.
Pour chaque AO, extrais ces informations (laisse vide si non trouvé) :
- client : nom du maître d'ouvrage ou lieu du projet
- dep : numéro de département (2 chiffres)
- dateLimite : date limite de réponse (format YYYY-MM-DD)
- montant : estimation du montant HT en euros (nombre entier, 0 si inconnu)
- visite : informations sur la visite de site
- commentaire : toute info utile (puissance, type de toiture, nb panneaux, etc.)
- ref : référence du dossier si mentionnée

Réponds UNIQUEMENT avec un JSON valide, sans markdown, sans backticks :
{"projets":[{"client":"...","dep":"...","dateLimite":"...","montant":0,"visite":"...","commentaire":"...","ref":""}]}`,
          messages:[{ role:"user", content: emailText }]
        })
      });
      const data = await res.json();
      const text = data.content?.map(c => c.text||"").join("") || "";
      const clean = text.replace(/```json|```/g,"").trim();
      const parsed = JSON.parse(clean);
      const proj = (parsed.projets || []).map((p,i) => ({ ...p, _id: i }));
      setResults(proj);
      setSelected(Object.fromEntries(proj.map((_,i) => [i, true])));
    } catch(e) {
      setError("Erreur lors de l'analyse. Vérifie que le contenu de l'email est bien collé.");
    }
    setLoading(false);
  };

  const confirm = () => {
    const toImport = results.filter((_,i) => selected[i]).map(p => {
      const { _id, ...rest } = p;
      return { ...rest, statut: "3. A étudier", dateRendu:"", dateDecision:"", charge:"", prixNote:"", techNote:"", envNote:"" };
    });
    onImport(toImport);
    onClose();
  };

  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(15,23,42,0.6)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background:"#fff", borderRadius:20, padding:32, width:"100%", maxWidth:720, maxHeight:"92vh", overflowY:"auto", boxShadow:"0 24px 80px rgba(0,0,0,0.25)" }}>
        
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
          <div>
            <h2 style={{ margin:0, fontSize:20, fontWeight:800, color:"#1e293b" }}>📧 Importer depuis un email</h2>
            <p style={{ margin:"4px 0 0", fontSize:13, color:"#64748b" }}>Colle le contenu de ta newsletter AO — l'IA détecte et extrait automatiquement les projets</p>
          </div>
          <button onClick={onClose} style={{ border:"none", background:"#f1f5f9", borderRadius:8, width:32, height:32, cursor:"pointer", fontSize:16 }}>✕</button>
        </div>

        {!results && (
          <>
            <textarea
              placeholder={"Colle ici le contenu de l'email..."}
              value={emailText}
              onChange={e => setEmailText(e.target.value)}
              style={{ width:"100%", height:260, padding:"14px 16px", border:"2px solid #e2e8f0", borderRadius:12, fontSize:13, resize:"vertical", boxSizing:"border-box", fontFamily:"inherit", lineHeight:1.6, outline:"none" }}
            />
            {error && <div style={{ color:"#dc2626", fontSize:13, marginTop:8, padding:"8px 12px", background:"#fee2e2", borderRadius:8 }}>⚠️ {error}</div>}
            <button onClick={parse} disabled={!emailText.trim() || loading}
              style={{ marginTop:16, width:"100%", padding:"13px", background: emailText.trim() ? "linear-gradient(135deg, #f59e0b, #fbbf24)" : "#e2e8f0", border:"none", borderRadius:12, fontWeight:800, fontSize:15, cursor: emailText.trim() ? "pointer" : "not-allowed", color: emailText.trim() ? "#1e293b" : "#94a3b8", transition:"all .15s" }}>
              {loading ? "🤖 Analyse en cours..." : "🔍 Analyser l'email"}
            </button>
          </>
        )}

        {results && (
          <>
            <div style={{ background:"#f0fdf4", border:"1px solid #bbf7d0", borderRadius:10, padding:"12px 16px", marginBottom:20, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <span style={{ color:"#166534", fontWeight:700, fontSize:14 }}>
                ✅ {results.length} appel{results.length > 1 ? "s" : ""} d'offre{results.length > 1 ? "s" : ""} détecté{results.length > 1 ? "s" : ""}
              </span>
              <button onClick={() => { setResults(null); setEmailText(""); }} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:13, textDecoration:"underline" }}>
                ← Recommencer
              </button>
            </div>

            <div style={{ display:"flex", flexDirection:"column", gap:10, marginBottom:20 }}>
              {results.map((p,i) => (
                <div key={i} onClick={() => setSelected(s => ({ ...s, [i]: !s[i] }))}
                  style={{ border:`2px solid ${selected[i] ? "#f59e0b" : "#e2e8f0"}`, borderRadius:12, padding:"14px 16px", cursor:"pointer", background: selected[i] ? "#fffbeb" : "#fff", transition:"all .15s", display:"flex", gap:14, alignItems:"flex-start" }}>
                  <div style={{ width:22, height:22, borderRadius:6, border:`2px solid ${selected[i] ? "#f59e0b" : "#cbd5e1"}`, background: selected[i] ? "#f59e0b" : "#fff", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, marginTop:2, fontSize:13 }}>
                    {selected[i] ? "✓" : ""}
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap", marginBottom:4 }}>
                      <span style={{ fontWeight:700, color:"#1e293b", fontSize:15 }}>{p.client || "Client inconnu"}</span>
                      {p.dep && <span style={{ background:"#e0f2fe", color:"#0369a1", borderRadius:6, padding:"2px 7px", fontWeight:700, fontSize:11 }}>Dép. {p.dep}</span>}
                      {p.dateLimite && <span style={{ background:"#fef3c7", color:"#92400e", borderRadius:6, padding:"2px 7px", fontWeight:600, fontSize:11 }}>📅 {p.dateLimite}</span>}
                      {p.montant > 0 && <span style={{ background:"#d1fae5", color:"#065f46", borderRadius:6, padding:"2px 7px", fontWeight:600, fontSize:11 }}>💶 {fmtMoney(p.montant)}</span>}
                    </div>
                    {p.commentaire && <div style={{ fontSize:12, color:"#64748b", lineHeight:1.5 }}>{p.commentaire}</div>}
                    {p.visite && <div style={{ fontSize:11, color:"#94a3b8", marginTop:2 }}>🏗 {p.visite}</div>}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display:"flex", gap:12, justifyContent:"space-between", alignItems:"center" }}>
              <span style={{ fontSize:13, color:"#64748b" }}>{Object.values(selected).filter(Boolean).length} projet{Object.values(selected).filter(Boolean).length > 1 ? "s" : ""} sélectionné{Object.values(selected).filter(Boolean).length > 1 ? "s" : ""}</span>
              <div style={{ display:"flex", gap:10 }}>
                <button onClick={onClose} style={{ padding:"10px 20px", border:"1px solid #e2e8f0", borderRadius:9, background:"#fff", cursor:"pointer", fontWeight:600 }}>Annuler</button>
                <button onClick={confirm} disabled={!Object.values(selected).some(Boolean)}
                  style={{ padding:"10px 24px", background:"#f59e0b", border:"none", borderRadius:9, color:"#1e293b", fontWeight:800, fontSize:14, cursor:"pointer" }}>
                  Importer {Object.values(selected).filter(Boolean).length} projet{Object.values(selected).filter(Boolean).length > 1 ? "s" : ""} →
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════════════════
export default function App() {
  const [tab, setTab] = useState("Public");
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [emailModal, setEmailModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDep, setFilterDep] = useState("");
  const [filterCharge, setFilterCharge] = useState("");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState("date_limite");
  const [sortDir, setSortDir] = useState("asc");

  // Charge les projets depuis l'API au démarrage et quand on change d'onglet
  useEffect(() => {
    loadProjects();
  }, [tab]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await apiCall(`/projets?tab=${tab}`);
      setProjects(data.data.map(dbToFront));
    } catch (err) {
      console.error("Erreur chargement:", err);
      alert("Impossible de charger les projets");
    }
    setLoading(false);
  };

  const allStatuses = [...new Set(projects.map(p => p.statut))];
  const allDeps = [...new Set(projects.map(p => p.dep).filter(Boolean))].sort((a,b) => +a - +b);
  const allCharges = [...new Set(projects.map(p => p.charge).filter(Boolean))].sort();

  const filtered = useMemo(() => {
    let list = projects.filter(p => {
      if (filterStatus && p.statut !== filterStatus) return false;
      if (filterDep && p.dep !== filterDep) return false;
      if (filterCharge && p.charge !== filterCharge) return false;
      if (search) {
        const q = search.toLowerCase();
        return (p.client||"").toLowerCase().includes(q) || (p.ref||"").toLowerCase().includes(q) || (p.commentaire||"").toLowerCase().includes(q);
      }
      return true;
    });
    list = [...list].sort((a,b) => {
      let va = a[sortCol], vb = b[sortCol];
      if (sortCol === "montant") { va = +va||0; vb = +vb||0; }
      else if (sortCol === "dateLimite" || sortCol === "dateRendu") {
        va = va ? new Date(va) : new Date("9999-12-31");
        vb = vb ? new Date(vb) : new Date("9999-12-31");
      }
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return list;
  }, [projects, filterStatus, filterDep, filterCharge, search, sortCol, sortDir]);

  const stats = useMemo(() => {
    const all = projects;
    const envoyes = all.filter(p => p.statut === "1. Envoyés" || p.statut === "1. Répondu").length;
    const aEtudier = all.filter(p => p.statut === "3. A étudier").length;
    const perdu = all.filter(p => p.statut === "4. Perdu").length;
    const totalMontant = all.filter(p => p.statut === "1. Envoyés" || p.statut === "1. Répondu").reduce((s,p) => s + (+p.montant||0), 0);
    const alertes = all.filter(p => { const d = daysUntil(p.dateLimite); return d !== null && d >= 0 && d <= 14 && p.statut !== "4. Perdu" && p.statut !== "5. No rep"; }).length;
    return { total: all.length, envoyes, aEtudier, perdu, totalMontant, alertes };
  }, [projects]);

  const handleSort = col => {
    if (sortCol === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortCol(col); setSortDir("asc"); }
  };

  const handleSave = async (form) => {
    try {
      const payload = { ...frontToDb(form), tab };
      if (form.id) {
        await apiCall(`/projets/${form.id}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiCall("/projets", { method: "POST", body: JSON.stringify(payload) });
      }
      await loadProjects();
      setModal(null);
    } catch (err) {
      alert("Erreur sauvegarde: " + err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Supprimer ce projet ?")) return;
    try {
      await apiCall(`/projets/${id}`, { method: "DELETE" });
      await loadProjects();
    } catch (err) {
      alert("Erreur suppression: " + err.message);
    }
  };

  const handleEmailImport = async (newProjects) => {
    try {
      const payload = { tab, projets: newProjects.map(p => ({
        ref: p.ref || null,
        dep: p.dep || null,
        client: p.client,
        date_limite: p.dateLimite || null,
        montant: parseInt(p.montant) || 0,
        visite: p.visite || null,
        commentaire: p.commentaire || null,
      }))};
      await apiCall("/projets/batch", { method: "POST", body: JSON.stringify(payload) });
      await loadProjects();
    } catch (err) {
      alert("Erreur import: " + err.message);
    }
  };

  const allProjects = projects;

  if (loading && projects.length === 0) {
    return (
      <div style={{ fontFamily:"'DM Sans', sans-serif", display:"flex", alignItems:"center", justifyContent:"center", minHeight:"100vh", background:"#f8fafc" }}>
        <div style={{ textAlign:"center" }}>
          <div style={{ fontSize:48, marginBottom:16 }}>☀️</div>
          <div style={{ fontSize:20, fontWeight:700, color:"#1e293b" }}>Chargement des projets...</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily:"'DM Sans', 'Segoe UI', sans-serif", background:"#f8fafc", minHeight:"100vh" }}>
      {/* HEADER */}
      <div style={{ background:"linear-gradient(135deg, #1e293b 0%, #0f172a 100%)", padding:"0 32px" }}>
        <div style={{ maxWidth:1400, margin:"0 auto", display:"flex", alignItems:"center", justifyContent:"space-between", height:64 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:36, height:36, borderRadius:10, background:"linear-gradient(135deg, #f59e0b, #fbbf24)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:20 }}>☀️</div>
            <div>
              <div style={{ color:"#fff", fontWeight:800, fontSize:18, letterSpacing:"-0.02em" }}>Solenergee</div>
              <div style={{ color:"#94a3b8", fontSize:11, fontWeight:500 }}>Suivi des Appels d'Offres</div>
            </div>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            {["Public","Privé"].map(t => (
              <button key={t} onClick={() => { setTab(t); setFilterStatus(""); setFilterDep(""); setFilterCharge(""); setSearch(""); }}
                style={{ padding:"8px 20px", borderRadius:9, border:"none", cursor:"pointer", fontWeight:700, fontSize:14, transition:"all .15s",
                  background: tab === t ? "#f59e0b" : "rgba(255,255,255,0.08)",
                  color: tab === t ? "#1e293b" : "#94a3b8" }}>
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth:1400, margin:"0 auto", padding:"28px 32px" }}>
        {/* STATS */}
        <div style={{ display:"flex", gap:14, marginBottom:24, flexWrap:"wrap" }}>
          <StatCard label="Total projets" value={stats.total} />
          <StatCard label={tab === "Public" ? "Envoyés" : "Répondus"} value={stats.envoyes} color="#1d6fe8" />
          <StatCard label="À étudier" value={stats.aEtudier} color="#d97706" />
          <StatCard label="Perdus" value={stats.perdu} color="#dc2626" />
          <StatCard label="CA en cours" value={fmtMoney(stats.totalMontant)} sub="dossiers envoyés" color="#059669" />
          <StatCard label="⚠ Alertes" value={stats.alertes} sub="échéances < 14j" color="#dc2626" />
        </div>

        {/* ALERTS */}
        <AlertBanner projects={allProjects} />

        {/* FILTERS */}
        <div style={{ background:"#fff", borderRadius:14, padding:"16px 20px", marginBottom:20, boxShadow:"0 1px 4px rgba(0,0,0,0.06)", display:"flex", gap:12, flexWrap:"wrap", alignItems:"center" }}>
          <input placeholder="🔍  Rechercher..." value={search} onChange={e => setSearch(e.target.value)}
            style={{ ...inputStyle, width:280 }} />
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width:170 }}>
            <option value="">Tous les statuts</option>
            {allStatuses.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          {tab === "Public" && (
            <select value={filterDep} onChange={e => setFilterDep(e.target.value)} style={{ ...inputStyle, width:130 }}>
              <option value="">Tous les dép.</option>
              {allDeps.map(d => <option key={d} value={d}>Dép. {d}</option>)}
            </select>
          )}
          <select value={filterCharge} onChange={e => setFilterCharge(e.target.value)} style={{ ...inputStyle, width:150 }}>
            <option value="">Tous les chargés</option>
            {allCharges.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <div style={{ marginLeft:"auto", display:"flex", gap:10, alignItems:"center" }}>
            <span style={{ fontSize:13, color:"#94a3b8" }}>{filtered.length} résultat{filtered.length !== 1 ? "s" : ""}</span>
            <button onClick={() => setEmailModal(true)}
              style={{ padding:"9px 18px", background:"#1e293b", border:"none", borderRadius:9, color:"#fff", fontWeight:700, fontSize:14, cursor:"pointer" }}>
              📧 Importer email
            </button>
            <button onClick={() => setModal({ ...EMPTY_PROJECT, statut: tab === "Public" ? "1. Envoyés" : "3. A étudier" })}
              style={{ padding:"9px 18px", background:"#f59e0b", border:"none", borderRadius:9, color:"#1e293b", fontWeight:700, fontSize:14, cursor:"pointer" }}>
              + Nouveau
            </button>
          </div>
        </div>

        {/* TABLE */}
        <div style={{ background:"#fff", borderRadius:14, boxShadow:"0 1px 4px rgba(0,0,0,0.06)", overflow:"hidden" }}>
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
              <thead>
                <tr style={{ background:"#f8fafc", borderBottom:"2px solid #e2e8f0" }}>
                  {tab === "Public" && <Th label="Référence" col="ref" onClick={handleSort} sortCol={sortCol} sortDir={sortDir} />}
                  <Th label="Statut" col="statut" onClick={handleSort} sortCol={sortCol} sortDir={sortDir} />
                  {tab === "Public" && <Th label="Dép." col="dep" onClick={handleSort} sortCol={sortCol} sortDir={sortDir} />}
                  <Th label="Client" col="client" onClick={handleSort} sortCol={sortCol} sortDir={sortDir} />
                  <Th label="Date limite" col="dateLimite" onClick={handleSort} sortCol={sortCol} sortDir={sortDir} />
                  <Th label="Date rendu" col="dateRendu" onClick={handleSort} sortCol={sortCol} sortDir={sortDir} />
                  <Th label="Montant HT" col="montant" onClick={handleSort} sortCol={sortCol} sortDir={sortDir} />
                  <Th label="Visite" col="visite" onClick={null} sortCol={sortCol} sortDir={sortDir} />
                  <Th label="Chargé" col="charge" onClick={handleSort} sortCol={sortCol} sortDir={sortDir} />
                  <th style={thStyle}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => {
                  const days = daysUntil(p.dateLimite);
                  const isUrgent = days !== null && days >= 0 && days <= 7 && p.statut !== "4. Perdu" && p.statut !== "5. No rep";
                  const rowBg = isUrgent ? "#fff7ed" : i % 2 === 0 ? "#fff" : "#fafafa";
                  return (
                    <tr key={p.id} style={{ background: rowBg, borderBottom:"1px solid #f1f5f9", transition:"background .1s" }}
                      onMouseEnter={e => e.currentTarget.style.background = "#f0f9ff"}
                      onMouseLeave={e => e.currentTarget.style.background = rowBg}>
                      {tab === "Public" && <td style={tdStyle}><span style={{ fontFamily:"monospace", fontSize:11, color:"#64748b" }}>{p.ref||"–"}</span></td>}
                      <td style={tdStyle}><StatusBadge status={p.statut} /></td>
                      {tab === "Public" && <td style={{...tdStyle, textAlign:"center"}}>{p.dep ? <span style={{ background:"#e0f2fe", color:"#0369a1", borderRadius:6, padding:"2px 7px", fontWeight:700, fontSize:12 }}>{p.dep}</span> : "–"}</td>}
                      <td style={{...tdStyle, fontWeight:600, color:"#1e293b", maxWidth:200}}>
                        <div style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.client}</div>
                        {p.commentaire && <div style={{ fontSize:11, color:"#94a3b8", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:200 }}>{p.commentaire}</div>}
                      </td>
                      <td style={tdStyle}>
                        {p.dateLimite ? (
                          <span style={{ color: days !== null && days <= 7 && days >= 0 ? "#dc2626" : days !== null && days <= 14 && days >= 0 ? "#d97706" : "#374151", fontWeight: days !== null && days <= 14 && days >= 0 ? 700 : 400 }}>
                            {fmtDate(p.dateLimite)}
                            {days !== null && days >= 0 && days <= 14 && <span style={{ display:"block", fontSize:11 }}>J-{days}</span>}
                          </span>
                        ) : "–"}
                      </td>
                      <td style={tdStyle}>{fmtDate(p.dateRendu)}</td>
                      <td style={{...tdStyle, fontWeight:600, color: p.montant > 0 ? "#059669" : "#94a3b8"}}>{fmtMoney(p.montant)}</td>
                      <td style={{...tdStyle, maxWidth:160}}>
                        <div style={{ fontSize:11, color:"#64748b", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.visite||"–"}</div>
                        {p.dateVisite && <div style={{ fontSize:11, color:"#94a3b8" }}>{p.dateVisite}</div>}
                      </td>
                      <td style={tdStyle}>
                        {p.charge ? <span style={{ background:"#f0fdf4", color:"#166534", borderRadius:6, padding:"2px 8px", fontWeight:600, fontSize:12 }}>{p.charge}</span> : "–"}
                      </td>
                      <td style={{...tdStyle, whiteSpace:"nowrap"}}>
                        <button onClick={() => setModal(p)} style={{ background:"#e0f2fe", color:"#0369a1", border:"none", borderRadius:7, padding:"5px 11px", cursor:"pointer", fontSize:12, fontWeight:600, marginRight:6 }}>✏️</button>
                        <button onClick={() => handleDelete(p.id)} style={{ background:"#fee2e2", color:"#dc2626", border:"none", borderRadius:7, padding:"5px 11px", cursor:"pointer", fontSize:12, fontWeight:600 }}>🗑</button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={10} style={{ textAlign:"center", padding:"48px", color:"#94a3b8", fontSize:15 }}>Aucun projet trouvé</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ textAlign:"center", marginTop:16, fontSize:12, color:"#cbd5e1" }}>
          Solenergee · Suivi AO · {new Date().getFullYear()} · Connecté à l'API Railway
        </div>
      </div>

      {emailModal && <EmailImportModal tab={tab} onClose={() => setEmailModal(false)} onImport={handleEmailImport} />}
      {modal && <Modal project={modal} tab={tab} onSave={handleSave} onClose={() => setModal(null)} />}
    </div>
  );
}

const thStyle = { padding:"12px 14px", textAlign:"left", fontSize:11, fontWeight:700, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.05em", whiteSpace:"nowrap" };
const tdStyle = { padding:"11px 14px", verticalAlign:"middle" };

function Th({ label, col, onClick, sortCol, sortDir }) {
  return (
    <th style={{ ...thStyle, cursor: onClick ? "pointer" : "default", userSelect:"none" }} onClick={() => onClick && onClick(col)}>
      {label}{onClick && <span style={{ opacity:0.5 }}>{sortCol === col ? (sortDir === "asc" ? " ▲" : " ▼") : " ⇅"}</span>}
    </th>
  );
}
