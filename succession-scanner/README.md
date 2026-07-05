# Veille Successions Immobilières

Tableau de bord pour prioriser des ventes immobilières de succession **déjà
publiées publiquement**, et préparer rapidement une offre.

## Ce que fait l'outil

1. **Ingestion d'annonces publiques.** L'outil ne suit que des biens dont la
   mise en vente a déjà été officiellement annoncée par un notaire, une étude
   ou une plateforme de ventes notariales (ex. `immobilier.notaires.fr`,
   `interencheres.com`, `licitor.com`). Voir `src/data/sampleListings.json`
   pour le format attendu — à remplacer par un flux réel (export CSV/API de
   ces plateformes, ou saisie manuelle).
2. **Benchmark de marché (DVF).** Chaque annonce est comparée au prix médian
   au m² des transactions réelles de la commune, via les données ouvertes
   DVF (Demandes de Valeurs Foncières, publiées par la DGFiP sur
   data.gouv.fr). Voir `src/lib/dvf.js`.
3. **Score d'opportunité.** Combine l'écart au marché et l'ancienneté de
   publication pour trier les annonces (`src/lib/scoring.js`).
4. **Génération d'offre.** Pour chaque annonce, un brouillon d'email est
   généré, adressé au **contact publiquement indiqué sur l'annonce**
   (notaire/étude). Le brouillon est éditable et **n'est jamais envoyé
   automatiquement** — l'utilisateur relit et clique lui-même sur "Ouvrir
   dans ma messagerie" ou copie le texte.

## Ce que l'outil ne fait volontairement PAS

Ce projet fait suite à une demande initiale de scanner les avis de décès pour
identifier des futurs biens en succession et démarcher les familles avant
qu'elles ne décident de vendre. Ce périmètre a été explicitement écarté pour
les raisons suivantes, et ne doit pas être ajouté :

- **Pas de scraping d'avis de décès** ni de croisement avec des données
  cadastrales pour identifier des héritiers. Cela reviendrait à profiler des
  personnes en deuil à des fins de prospection commerciale, en dehors de
  toute base légale RGPD.
- **Pas de démarchage à froid** de particuliers endeuillés. L'outil ne
  contacte que des professionnels (notaires/études) qui ont eux-mêmes publié
  l'information et un moyen de contact dans un but commercial.
- **Pas d'envoi automatique d'email.** Toute offre nécessite une validation
  humaine explicite avant envoi.

Si l'un de ces points est reconsidéré, il doit faire l'objet d'une revue
juridique (RGPD, réglementation du démarchage) avant implémentation.

## Sources de données à connecter (à faire)

Le fichier `sampleListings.json` contient des données **fictives** d'exemple.
Pour un usage réel, connecter une ou plusieurs sources légitimes :

- Annonces notariales : `immobilier.notaires.fr`
- Ventes aux enchères notariales : `interencheres.com`, `licitor.com`
- Prix de marché : API DVF (déjà intégrée, `src/lib/dvf.js`)

Vérifier les CGU de chaque plateforme avant toute automatisation de collecte
(scraping) — privilégier un export/API officiel quand il existe.

## Développement local

```bash
npm install
npm run dev
```

Puis ouvrir [http://localhost:5173](http://localhost:5173)
