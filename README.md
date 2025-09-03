# Tableau de Bord KPI Migration Jira

Application web Node.js native pour afficher des KPI de progression de migration basés sur Jira avec interface responsive et animations.

## 🚀 Fonctionnalités

- **5 KPI de migration** : Taux de modèles migrés, flux métiers validés, respect du planning, vitesse moyenne, lots pilotes
- **Interface responsive** : Grille adaptative (1/2/3 colonnes selon la taille d'écran)
- **Animations fluides** : Compteurs animés, graphiques sparkline SVG
- **Gauge charts** : Graphiques radiaux colorés pour les pourcentages
- **Rafraîchissement automatique** : Données mises à jour toutes les 60 secondes
- **Mode mock intégré** : Fonctionne sans configuration Jira avec des données fictives
- **API Jira v3** : Intégration complète avec l'API Search de Jira
- **JQL paramétrable** : Requêtes personnalisables via variables d'environnement

## 📋 Prérequis

- Node.js 14+ 
- Instance Jira Cloud ou Server (optionnel pour le mode mock)

## 🛠️ Installation

1. **Cloner le projet**
   ```bash
   git clone <repository-url>
   cd jira-kpi
   ```

2. **Lancer en mode mock** (sans configuration)
   ```bash
   node server.js
   ```
   L'application démarre sur http://localhost:3000 avec des données fictives.

## 🔧 Configuration Jira (optionnel)

1. **Créer le fichier de configuration**
   ```bash
   cp env.example .env
   ```

2. **Configurer les variables Jira**
   ```bash
   # Connexion Jira
   JIRA_BASE_URL=https://votre-instance.atlassian.net
   JIRA_EMAIL=prenom.nom@exemple.com
   JIRA_API_TOKEN=xxxxxxx
   
   # Projets
   JIRA_PROJECT_KEYS=PROJ,PROJ2
   ```

3. **Personnaliser les JQL** selon votre instance Jira
   ```bash
   # Exemple pour des issue types différents
   JQL_MODELES_TOTAUX=project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Story"
   JQL_MODELES_MIGRES=project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Story" AND status in ("Closed", "Done")
   ```

## 📊 KPI Disponibles

| KPI | Description | Formule |
|-----|-------------|---------|
| **Taux de modèles migrés** | Pourcentage de modèles migrés | (Modèles migrés / Total modèles) × 100 |
| **Taux de flux métiers validés** | Pourcentage de flux validés | (Flux validés / Total flux) × 100 |
| **Respect du planning** | Pourcentage de jalons respectés | (Jalons à l'heure / Total jalons) × 100 |
| **Vitesse moyenne de migration** | Modèles migrés par semaine | Moyenne sur 8 dernières semaines |
| **Lots pilotes validés** | Nombre de lots pilotes validés | Compteur simple |

## 🎨 Interface

- **Design moderne** : Inspiré Tailwind CSS mais vanilla
- **Grille responsive** : 1 colonne (<480px), 2 colonnes (<900px), 3 colonnes (≥900px)
- **Animations** : Compteurs animés, hover effects, transitions fluides
- **Gauge charts** : Graphiques radiaux colorés pour les pourcentages (rouge <30%, orange 30-70%, vert >70%)
- **Accessibilité** : Focus visibles, contrastes optimisés, navigation clavier
- **Graphiques** : Sparklines SVG pour les tendances

## 🔄 API Endpoints

### GET /api/kpis
Retourne les données KPI au format JSON :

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

## 🎯 Personnalisation

### Issue Types et Statuts
Modifiez les JQL dans `.env` selon votre schéma Jira :

```bash
# Issue types par défaut
JQL_MODELES_TOTAUX=project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Modèle"
JQL_FLUX_TOTAUX=project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Flux Métier"
JQL_JALONS_TOTAUX=project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Jalon"
JQL_LOTS_PILOTES_VALIDES=project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Lot Pilote"
```

### Champs personnalisés
Pour utiliser des champs custom Jira :

```bash
# Exemple avec un champ custom pour la date d'échéance
JQL_JALONS_ATTEINTS_DELAIS=project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Jalon" AND status in ("Done") AND resolutiondate <= cf_10001
```

## 🚀 Déploiement

### Local
```bash
node server.js
```

### Production
```bash
# Avec PM2
npm install -g pm2
pm2 start server.js --name "jira-kpi"

# Avec Docker (Dockerfile à créer)
docker build -t jira-kpi .
docker run -p 3000:3000 --env-file .env jira-kpi
```

## 🔍 Dépannage

### Mode mock activé
Si vous voyez "⚠️ Jira credentials not configured", l'application utilise des données fictives. Configurez les variables Jira pour utiliser les vraies données.

### Erreurs Jira API
- Vérifiez l'URL de votre instance Jira
- Vérifiez vos credentials (email + API token)
- Testez vos JQL dans l'interface Jira

### Performance
- Les requêtes Jira sont exécutées en parallèle
- Cache de 60 secondes pour éviter la surcharge
- Optimisation automatique quand la page n'est pas visible

## 📝 Structure du Projet

```
jira-kpi/
├── server.js          # Serveur Node.js natif
├── public/            # Fichiers statiques
│   ├── index.html     # Page principale
│   ├── styles.css     # Styles CSS
│   ├── app.js         # JavaScript frontend
│   └── assets/        # Ressources
│       └── favicon.svg
├── env.example        # Configuration d'exemple
└── README.md          # Documentation
```

## 🤝 Contribution

1. Fork le projet
2. Créez une branche feature (`git checkout -b feature/AmazingFeature`)
3. Commit vos changements (`git commit -m 'Add some AmazingFeature'`)
4. Push vers la branche (`git push origin feature/AmazingFeature`)
5. Ouvrez une Pull Request

## 📄 Licence

Ce projet est sous licence MIT. Voir le fichier `LICENSE` pour plus de détails.

---

**Note** : Cette application est conçue pour un usage interne. Aucune sécurité n'est implémentée pour la production.
