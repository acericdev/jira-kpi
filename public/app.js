// Configuration
const CONFIG = {
    apiEndpoint: '/api/kpis',
    refreshInterval: 60000, // 60 secondes
    animationDuration: 800, // 800ms pour l'animation des compteurs
    animationSteps: 60 // Nombre d'étapes pour l'animation
};

// État global de l'application
let appState = {
    kpiData: null,
    lastUpdate: null,
    isLoading: false,
    refreshTimer: null
};

// Éléments DOM
const elements = {
    kpiGrid: document.getElementById('kpiGrid'),
    refreshBtn: document.getElementById('refreshBtn'),
    lastUpdateTime: document.querySelector('.last-update-time'),
    cardTemplate: document.getElementById('kpiCardTemplate')
};

let runtimeConfig = {
    jiraBaseUrl: ''
};

async function loadRuntimeConfig() {
    try {
        const res = await fetch('/api/config');
        if (res.ok) {
            const cfg = await res.json();
            runtimeConfig.jiraBaseUrl = cfg.jiraBaseUrl || '';
        }
    } catch {}
}

// Initialisation de l'application
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Initializing Jira KPI Dashboard...');
    
    // Charger les données initiales
    loadKPIData();
    
    // Configurer les événements
    setupEventListeners();
    
    // Démarrer le rafraîchissement automatique
    startAutoRefresh();
});

// Configuration des événements
function setupEventListeners() {
    // Bouton de rafraîchissement
    elements.refreshBtn.addEventListener('click', () => {
        loadKPIData(true);
    });
    
    // Raccourci clavier Ctrl+R pour rafraîchir
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
            e.preventDefault();
            loadKPIData(true);
        }
    });
}

// Charger les données KPI
async function loadKPIData(showLoading = false) {
    if (appState.isLoading) {
        console.log('⏳ Request already in progress, skipping...');
        return;
    }
    
    appState.isLoading = true;
    
    if (showLoading) {
        showLoadingState();
    }
    
    try {
        console.log('📊 Fetching KPI data...');
        const response = await fetch(CONFIG.apiEndpoint);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('✅ KPI data received:', data);
        
        appState.kpiData = data;
        appState.lastUpdate = new Date(data.lastUpdate);
        
        updateUI(data);
        
    } catch (error) {
        console.error('❌ Error loading KPI data:', error);
        showErrorState(error.message);
    } finally {
        appState.isLoading = false;
        hideLoadingState();
    }
}

// Charger les demandes groupées par version affectée
async function loadDemandes() {
    try {
        await loadRuntimeConfig();
        const res = await fetch('/api/demandes');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        renderDemandesTable(data.versions || []);
    } catch (e) {
        console.error('❌ Error loading demandes:', e);
        renderDemandesTable([]);
    }
}

function renderDemandesTable(groups) {
    const table = document.getElementById('demandesTable');
    if (!table) return;
    const tbody = table.querySelector('tbody');
    tbody.innerHTML = '';

    if (!groups || groups.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 2;
        td.textContent = 'Aucune demande trouvée';
        td.style.color = 'var(--text-secondary)';
        td.style.textAlign = 'center';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    groups.forEach(group => {
        const tr = document.createElement('tr');
        const tdVersion = document.createElement('td');
        tdVersion.textContent = group.version || 'Sans version';
        tr.appendChild(tdVersion);

        const tdTickets = document.createElement('td');
        const issues = Array.isArray(group.issues) ? group.issues.slice().sort((a, b) => (a.key || '').localeCompare(b.key || '', 'fr')) : [];
        if (issues.length === 0) {
            tdTickets.textContent = '-';
        } else {
            issues.forEach(it => {
                const pill = document.createElement('a');
                pill.className = 'ticket-pill';
                pill.textContent = it.key + (it.summary ? ' - ' + it.summary : '');
                pill.href = runtimeConfig.jiraBaseUrl ? `${runtimeConfig.jiraBaseUrl.replace(/\/$/, '')}/browse/${encodeURIComponent(it.key)}` : '#';
                pill.target = '_blank';
                pill.rel = 'noopener noreferrer';
                if (!runtimeConfig.jiraBaseUrl) pill.setAttribute('aria-disabled', 'true');
                tdTickets.appendChild(pill);
            });
        }
        tr.appendChild(tdTickets);

        tbody.appendChild(tr);
    });
}

// Hook: après chargement des KPI, charger les demandes
document.addEventListener('DOMContentLoaded', () => {
    loadDemandes();
});

// Afficher l'état de chargement
function showLoadingState() {
    elements.refreshBtn.disabled = true;
    elements.refreshBtn.innerHTML = `
        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor" style="animation: spin 1s linear infinite;">
            <path d="M12 4V2A10 10 0 0 0 2 12h2a8 8 0 0 1 8-8z"/>
        </svg>
        Chargement...
    `;
}

// Masquer l'état de chargement
function hideLoadingState() {
    elements.refreshBtn.disabled = false;
    elements.refreshBtn.innerHTML = `
        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>
        </svg>
        Rafraîchir
    `;
}

// Afficher l'état d'erreur
function showErrorState(message) {
    elements.kpiGrid.innerHTML = `
        <div class="kpi-card error" style="grid-column: 1 / -1; text-align: center; padding: 2rem;">
            <div style="color: var(--color-danger); margin-bottom: 1rem;">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                </svg>
            </div>
            <h3 style="color: var(--text-primary); margin-bottom: 0.5rem;">Erreur de chargement</h3>
            <p style="color: var(--text-secondary); margin-bottom: 1rem;">${message}</p>
            <button class="btn btn-primary" onclick="loadKPIData(true)">
                Réessayer
            </button>
        </div>
    `;
}

// Mettre à jour l'interface utilisateur
function updateUI(data) {
    // Mettre à jour l'heure de dernière mise à jour
    updateLastUpdateTime(data.lastUpdate);
    
    // Générer les cartes KPI
    generateKPICards(data.items);
}

// Mettre à jour l'heure de dernière mise à jour
function updateLastUpdateTime(isoString) {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffMinutes = Math.floor(diffMs / 60000);
    
    let timeText;
    if (diffMinutes < 1) {
        timeText = 'À l\'instant';
    } else if (diffMinutes === 1) {
        timeText = 'Il y a 1 minute';
    } else if (diffMinutes < 60) {
        timeText = `Il y a ${diffMinutes} minutes`;
    } else {
        const diffHours = Math.floor(diffMinutes / 60);
        timeText = `Il y a ${diffHours} heure${diffHours > 1 ? 's' : ''}`;
    }
    
    elements.lastUpdateTime.textContent = timeText;
    elements.lastUpdateTime.title = date.toLocaleString('fr-FR');
}

// Générer les cartes KPI
function generateKPICards(kpiItems) {
    // Vider la grille
    elements.kpiGrid.innerHTML = '';
    
    // Créer une carte pour chaque KPI
    kpiItems.forEach((kpi, index) => {
        const card = createKPICard(kpi, index);
        elements.kpiGrid.appendChild(card);
    });
}

// Créer une carte KPI
function createKPICard(kpi, index) {
    // Cloner le template
    const template = elements.cardTemplate;
    const card = template.content.cloneNode(true);
    const cardElement = card.querySelector('.kpi-card');
    
    // Configurer la carte
    cardElement.setAttribute('data-kpi-id', kpi.id);
    cardElement.style.animationDelay = `${index * 0.1}s`;
    
    // Remplir le contenu
    cardElement.querySelector('.kpi-title').textContent = kpi.label;
    cardElement.querySelector('.kpi-number').textContent = '0';
    cardElement.querySelector('.kpi-unit').textContent = kpi.unit;
    cardElement.querySelector('.kpi-legend').textContent = kpi.legend;
    
    // Ajouter les détails si disponibles
    if (kpi.numerator !== undefined && kpi.denominator !== undefined) {
        const detailsElement = cardElement.querySelector('.kpi-details');
        detailsElement.innerHTML = `
            <span class="kpi-numerator">${kpi.numerator}</span>
            <span class="kpi-denominator">${kpi.denominator}</span>
        `;
        detailsElement.style.display = 'block';
    }
    
    // Ajouter la tendance si disponible
    if (kpi.trend && kpi.trend.length > 0) {
        const trendElement = cardElement.querySelector('.kpi-trend');
        trendElement.innerHTML = createSparklineSVG(kpi.trend);
        trendElement.style.display = 'block';
    }
    
    // Ajouter le gauge chart pour les pourcentages
    if (kpi.unit === '%' && kpi.value !== undefined) {
        const gaugeElement = cardElement.querySelector('.kpi-gauge');
        gaugeElement.innerHTML = createGaugeSVG(kpi.value);
        gaugeElement.style.display = 'block';
    }
    
    // Animer le compteur
    setTimeout(() => {
        animateCounter(cardElement.querySelector('.kpi-number'), kpi.value);
    }, index * 100 + 200);
    
    return cardElement;
}

// Créer un graphique sparkline SVG
function createSparklineSVG(data) {
    if (!data || data.length === 0) return '';
    
    const width = 60;
    const height = 20;
    const padding = 2;
    const chartWidth = width - (padding * 2);
    const chartHeight = height - (padding * 2);
    
    // Normaliser les données
    const max = Math.max(...data);
    const min = Math.min(...data);
    const range = max - min || 1;
    
    const points = data.map((value, index) => {
        const x = padding + (index / (data.length - 1)) * chartWidth;
        const y = padding + chartHeight - ((value - min) / range) * chartHeight;
        return `${x},${y}`;
    }).join(' ');
    
    return `
        <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
            <polyline
                points="${points}"
                fill="none"
                stroke="var(--color-primary)"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
            />
        </svg>
    `;
}

// Créer un gauge chart SVG
function createGaugeSVG(percentage) {
    const size = 80;
    const strokeWidth = 8;
    const radius = (size - strokeWidth) / 2;
    const center = size / 2;
    
    // Limiter le pourcentage entre 0 et 100
    const clampedPercentage = Math.max(0, Math.min(100, percentage));
    
    // Calculer l'angle de l'arc (de -135° à 135° = 270° total)
    const startAngle = -135;
    const endAngle = startAngle + (clampedPercentage / 100) * 270;
    
    // Convertir les angles en radians
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    
    // Calculer les points de l'arc
    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);
    
    // Déterminer si l'arc est grand (plus de 180°)
    const largeArcFlag = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;
    
    // Créer le path de l'arc
    const arcPath = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`;
    
    // Déterminer la couleur selon le pourcentage
    let color;
    if (clampedPercentage < 30) {
        color = 'var(--color-danger)';
    } else if (clampedPercentage < 70) {
        color = 'var(--color-warning)';
    } else {
        color = 'var(--color-success)';
    }
    
    return `
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
            <!-- Arc de fond -->
            <path
                d="M ${center + radius * Math.cos(startRad)} ${center + radius * Math.sin(startRad)} A ${radius} ${radius} 0 1 1 ${center + radius * Math.cos((startAngle + 270) * Math.PI / 180)} ${center + radius * Math.sin((startAngle + 270) * Math.PI / 180)}"
                fill="none"
                stroke="var(--bg-tertiary)"
                stroke-width="${strokeWidth}"
                stroke-linecap="round"
            />
            <!-- Arc de progression -->
            <path
                d="${arcPath}"
                fill="none"
                stroke="${color}"
                stroke-width="${strokeWidth}"
                stroke-linecap="round"
                style="transition: stroke-dasharray 0.8s ease-out;"
            />
            <!-- Texte central -->
            <text
                x="${center}"
                y="${center + 4}"
                text-anchor="middle"
                font-size="12"
                font-weight="600"
                fill="var(--text-primary)"
            >${Math.round(clampedPercentage)}%</text>
        </svg>
    `;
}

// Animer un compteur
function animateCounter(element, targetValue) {
    const startValue = 0;
    const startTime = performance.now();
    const duration = CONFIG.animationDuration;
    
    function updateCounter(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Fonction d'easing (ease-out)
        const easeOut = 1 - Math.pow(1 - progress, 3);
        
        const currentValue = startValue + (targetValue - startValue) * easeOut;
        
        // Formater la valeur selon le type
        let displayValue;
        if (Number.isInteger(targetValue)) {
            displayValue = Math.round(currentValue);
        } else {
            displayValue = Math.round(currentValue * 10) / 10;
        }
        
        element.textContent = displayValue;
        
        if (progress < 1) {
            requestAnimationFrame(updateCounter);
        }
    }
    
    requestAnimationFrame(updateCounter);
}

// Démarrer le rafraîchissement automatique
function startAutoRefresh() {
    appState.refreshTimer = setInterval(() => {
        console.log('🔄 Auto-refreshing KPI data...');
        loadKPIData();
    }, CONFIG.refreshInterval);
}

// Arrêter le rafraîchissement automatique
function stopAutoRefresh() {
    if (appState.refreshTimer) {
        clearInterval(appState.refreshTimer);
        appState.refreshTimer = null;
    }
}

// Gestion de la visibilité de la page pour optimiser les requêtes
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        console.log('📱 Page hidden, pausing auto-refresh');
        stopAutoRefresh();
    } else {
        console.log('📱 Page visible, resuming auto-refresh');
        startAutoRefresh();
        // Recharger les données si la page était cachée depuis plus de 2 minutes
        if (appState.lastUpdate && (Date.now() - appState.lastUpdate.getTime()) > 120000) {
            loadKPIData();
        }
    }
});

// Gestion de l'erreur réseau
window.addEventListener('online', () => {
    console.log('🌐 Connection restored');
    if (!appState.kpiData) {
        loadKPIData();
    }
});

window.addEventListener('offline', () => {
    console.log('🌐 Connection lost');
    showErrorState('Connexion réseau perdue');
});

// Animation CSS pour le bouton de rafraîchissement
const style = document.createElement('style');
style.textContent = `
    @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }
    
    .kpi-card.error {
        border-left: 4px solid var(--color-danger);
    }
    
    .kpi-card.error::before {
        display: none;
    }
`;
document.head.appendChild(style);

console.log('✅ Jira KPI Dashboard initialized successfully');
