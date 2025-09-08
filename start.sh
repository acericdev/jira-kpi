#!/bin/bash

# Script de démarrage rapide pour Jira KPI Dashboard
# Usage: ./start.sh [port]

set -e

# Configuration
DEFAULT_PORT=3001
PORT=${1:-$DEFAULT_PORT}

echo "🚀 Démarrage du Tableau de Bord KPI Migration Jira..."
echo "📍 Port: $PORT"
echo "🌐 URL: http://localhost:$PORT"
echo ""

# Vérifier que Node.js est installé
if ! command -v node &> /dev/null; then
    echo "❌ Node.js n'est pas installé. Veuillez installer Node.js 14+"
    exit 1
fi

# Vérifier la version de Node.js
NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 14 ]; then
    echo "❌ Node.js version $NODE_VERSION détectée. Version 14+ requise."
    exit 1
fi

echo "✅ Node.js version $(node --version) détectée"

# Vérifier que server.js existe
if [ ! -f "server.js" ]; then
    echo "❌ Fichier server.js non trouvé. Assurez-vous d'être dans le bon répertoire."
    exit 1
fi

# Vérifier la configuration Jira
if [ -f ".env" ]; then
    echo "✅ Fichier .env détecté - Mode Jira réel activé"
    source .env
    if [ -n "$JIRA_BASE_URL" ] && [ -n "$JIRA_EMAIL" ] && [ -n "$JIRA_API_TOKEN" ]; then
        echo "✅ Configuration Jira complète détectée"
    else
        echo "⚠️  Configuration Jira incomplète - Mode mock activé"
    fi
else
    echo "⚠️  Fichier .env non trouvé - Mode mock activé"
    echo "   Copiez env.example vers .env et configurez vos credentials Jira"
fi

echo ""
echo "🎯 Démarrage du serveur..."
echo "📊 Dashboard: http://localhost:$PORT"
echo "🔌 API: http://localhost:$PORT/api/kpis"
echo ""
echo "💡 Raccourcis:"
echo "   - Ctrl+C: Arrêter le serveur"
echo "   - Ctrl+R: Rafraîchir les données (dans le navigateur)"
echo ""

# Démarrer le serveur
PORT=$PORT node server.js
