# Guide de Développement - Jira KPI Dashboard

## 🏗️ Architecture

### Serveur (server.js)
- **Node.js natif** : Utilise uniquement les modules intégrés (`http`, `https`, `fs`, `path`, `url`)
- **API REST** : Endpoint `/api/kpis` pour récupérer les données
- **Sécurité** : Validation des chemins, CORS configuré
- **Performance** : Requêtes Jira parallèles, timeout de 10s

### Frontend (public/)
- **Vanilla JavaScript** : Aucun framework, ES6+ natif
- **CSS Grid** : Layout responsive avec breakpoints
- **Animations** : `requestAnimationFrame` pour les compteurs
- **Accessibilité** : Focus visibles, navigation clavier

## 🔧 Structure des Données

### Format API Response
```json
{
  "lastUpdate": "2025-01-03T10:00:00Z",
  "items": [
    {
      "id": "kpi_modeles_migres_pct",
      "label": "Taux de modèles migrés",
      "legend": "(Modèles migrés / Modèles totaux) × 100",
      "value": 64.3,
      "numerator": 90,
      "denominator": 140,
      "unit": "%",
      "trend": [51, 56, 59, 61, 62, 63, 64]
    }
  ]
}
```

### Champs KPI
- `id` : Identifiant unique du KPI
- `label` : Titre affiché
- `legend` : Description de la formule
- `value` : Valeur numérique principale
- `numerator` : Numérateur (pour les pourcentages)
- `denominator` : Dénominateur (pour les pourcentages)
- `unit` : Unité de mesure
- `trend` : Tableau des valeurs historiques (optionnel)

### Visualisations
- **Gauge charts** : Graphiques radiaux pour les pourcentages (unit === '%')
- **Sparklines** : Graphiques linéaires pour les tendances
- **Compteurs animés** : Animation des valeurs numériques

## 🎨 Interface Utilisateur

### Grille Responsive
```css
/* Mobile (<480px) */
.kpi-grid { grid-template-columns: 1fr; }

/* Tablet (480px-900px) */
.kpi-grid { grid-template-columns: repeat(2, 1fr); }

/* Desktop (≥900px) */
.kpi-grid { grid-template-columns: repeat(3, 1fr); }
```

### Animations
- **Compteurs** : Animation ease-out de 800ms
- **Hover** : Translation Y(-2px) + ombre
- **Loading** : Skeleton avec animation de balayage
- **Fade-in** : Apparition progressive des cartes
- **Gauge charts** : Graphiques radiaux avec couleurs dynamiques

### Couleurs
```css
:root {
  --color-primary: #0052cc;      /* Bleu Jira */
  --color-success: #36b37e;      /* Vert */
  --color-warning: #ffab00;      /* Orange */
  --color-danger: #ff5630;       /* Rouge */
  --text-primary: #172b4d;       /* Texte principal */
  --text-secondary: #5e6c84;    /* Texte secondaire */
}
```

## 🔌 Intégration Jira

### API Calls
```javascript
// Exemple d'appel Jira API v3
const response = await callJiraAPI(jql, 'none', 0);
// Retourne { total: 123 } pour les comptages
```

### JQL Configuration
```bash
# Variables disponibles
${JIRA_PROJECT_KEYS}  # Remplacé par les clés de projet

# Exemple de JQL
JQL_MODELES_TOTAUX=project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Modèle"
```

### Gestion d'Erreurs
- **Timeout** : 10 secondes par requête
- **Fallback** : Mode mock si Jira indisponible
- **Logging** : Erreurs détaillées en console

## 🚀 Optimisations

### Performance
- **Requêtes parallèles** : `Promise.all()` pour les JQL
- **Cache** : Rafraîchissement toutes les 60s
- **Lazy loading** : Pause auto-refresh si page cachée
- **Compression** : `maxResults=0` pour les comptages

### UX
- **Skeleton loading** : Feedback visuel immédiat
- **Error boundaries** : Gestion gracieuse des erreurs
- **Keyboard navigation** : Ctrl+R pour rafraîchir
- **Responsive** : Adaptation automatique aux écrans

## 🧪 Tests

### Tests Manuels
```bash
# Test API
curl http://localhost:3000/api/kpis

# Test HTML
curl http://localhost:3000/

# Test de charge
for i in {1..10}; do curl -s http://localhost:3000/api/kpis > /dev/null; done
```

### Validation
- ✅ Format JSON valide
- ✅ Tous les KPI présents
- ✅ Données cohérentes (numérateur ≤ dénominateur)
- ✅ Timestamps ISO 8601

## 🔄 Workflow de Développement

### Ajouter un KPI
1. **Backend** : Ajouter la JQL dans `server.js`
2. **Frontend** : Le KPI s'affiche automatiquement
3. **Test** : Vérifier les données via `/api/kpis`

### Modifier le Design
1. **CSS** : Modifier `public/styles.css`
2. **Variables** : Utiliser les CSS custom properties
3. **Responsive** : Tester sur mobile/tablet/desktop

### Déboguer
```javascript
// Logs côté serveur
console.log('📊 Fetching KPI data...');

// Logs côté client
console.log('🚀 Initializing Jira KPI Dashboard...');
```

## 📚 Ressources

### Documentation
- [Jira REST API v3](https://developer.atlassian.com/cloud/jira/platform/rest/v3/)
- [CSS Grid](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Grid_Layout)
- [Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API)

### Outils
- **Node.js** : Runtime JavaScript
- **curl** : Tests API
- **jq** : Parsing JSON
- **Chrome DevTools** : Debug frontend

## 🐛 Problèmes Courants

### "Jira credentials not configured"
- Vérifier le fichier `.env`
- S'assurer que les variables sont définies
- Tester la connexion Jira manuellement

### "CORS error"
- Le serveur gère CORS automatiquement
- Vérifier que l'URL est correcte
- Contrôler les headers de réponse

### "Data not updating"
- Vérifier le rafraîchissement automatique (60s)
- Contrôler les logs de console
- Tester l'API directement

---

**Note** : Ce guide est destiné aux développeurs travaillant sur le projet.
