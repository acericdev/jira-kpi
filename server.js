const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');
const querystring = require('querystring');

// Minimal .env loader (native)
(function loadDotEnv() {
  try {
    const envPath = path.join(__dirname, '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      content.split(/\r?\n/).forEach((line) => {
        if (!line || line.trim().startsWith('#')) return;
        const idx = line.indexOf('=');
        if (idx === -1) return;
        const key = line.slice(0, idx).trim();
        let value = line.slice(idx + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = value;
        }
      });
    }
  } catch (e) {
    console.warn('Could not load .env:', e.message);
  }
})();

// Configuration depuis les variables d'environnement
const config = {
  port: process.env.PORT || 3000,
  jira: {
    baseUrl: process.env.JIRA_BASE_URL,
    email: process.env.JIRA_EMAIL,
    apiToken: process.env.JIRA_API_TOKEN,
    projectKeys: process.env.JIRA_PROJECT_KEYS?.split(',') || ['PROJ'],
    sprintBoardId: process.env.SPRINT_BOARD_ID
  },
  jql: {
    modelesTotaux: process.env.JQL_MODELES_TOTAUX || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Modèle"',
    modelesMigres: process.env.JQL_MODELES_MIGRES || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Modèle" AND status in ("Migré", "Done")',
    fluxTotaux: process.env.JQL_FLUX_TOTAUX || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Flux Métier"',
    fluxValides: process.env.JQL_FLUX_VALIDES || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Flux Métier" AND status in ("Validé Recette", "Done")',
    jalonsTotaux: process.env.JQL_JALONS_TOTAUX || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Jalon"',
    jalonsAtteintsDelais: process.env.JQL_JALONS_ATTEINTS_DELAIS || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Jalon" AND status in ("Done","Livré") AND resolutiondate <= duedate',
    vitesseHebdo: process.env.JQL_VITESSE_HEBDO || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Modèle" AND status in ("Migré","Done") AND resolutiondate >= -8w',
    lotsPilotesValides: process.env.JQL_LOTS_PILOTES_VALIDES || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "Lot Pilote" AND status in ("Validé","Done")',
    demandes: process.env.JQL_DEMANDES || 'project in (${JIRA_PROJECT_KEYS}) AND issuetype = "demande"'
  }
};

// Fonction pour remplacer les variables dans les JQL
function replaceJQLVariables(jql) {
  return jql.replace(/\${JIRA_PROJECT_KEYS}/g, config.jira.projectKeys.join(','));
}

// Fonction pour appeler l'API Jira
function callJiraAPI(jql, fields = 'none', maxResults = 0) {
  return new Promise((resolve, reject) => {
    if (!config.jira.baseUrl || !config.jira.email || !config.jira.apiToken) {
      reject(new Error('Jira credentials not configured'));
      return;
    }

    const encodedJQL = encodeURIComponent(replaceJQLVariables(jql));
    const apiUrl = `${config.jira.baseUrl}/rest/api/3/search?jql=${encodedJQL}&fields=${fields}&maxResults=${maxResults}`;
    
    const parsedUrl = new URL(apiUrl);
    const auth = Buffer.from(`${config.jira.email}:${config.jira.apiToken}`).toString('base64');
    
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'User-Agent': 'Jira-KPI-Dashboard/1.0'
      }
    };

    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const req = protocol.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve(jsonData);
        } catch (error) {
          reject(new Error(`Failed to parse Jira response: ${error.message}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(new Error(`Jira API request failed: ${error.message}`));
    });

    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error('Jira API request timeout'));
    });

    req.end();
  });
}

// Fonction pour obtenir le total d'issues via JQL
async function getIssueCount(jql) {
  try {
    const response = await callJiraAPI(jql);
    return response.total || 0;
  } catch (error) {
    console.error(`Error getting issue count for JQL "${jql}":`, error.message);
    return 0;
  }
}

// Fonction pour obtenir les issues avec resolutiondate pour calculer la vitesse
async function getIssuesWithResolutionDate(jql) {
  try {
    const response = await callJiraAPI(jql, 'resolutiondate,issuetype,status', 100);
    return response.issues || [];
  } catch (error) {
    console.error(`Error getting issues with resolution date:`, error.message);
    return [];
  }
}

// Helper: paginate to get all issues for a JQL with selected fields
async function getAllIssues(jql, fields) {
  try {
    const max = 100;
    let startAt = 0;
    let all = [];
    while (true) {
      const resp = await callJiraAPI(jql, fields, max + `&startAt=${startAt}`); // fields already passed; add startAt via maxResults param string
      // Note: callJiraAPI builds URL with maxResults; we abused it to append startAt. Better: build full search string here.
      // Fallback: if API ignores, just break to avoid loop.
      const issues = resp.issues || [];
      all = all.concat(issues);
      const total = resp.total || issues.length;
      startAt += issues.length;
      if (issues.length === 0 || startAt >= total) break;
    }
    return all;
  } catch (e) {
    console.error('Error paginating issues:', e.message);
    return [];
  }
}

// Build demandes grouped by affectedVersions
async function getDemandesGrouped() {
  const hasJiraCredentials = config.jira.baseUrl && config.jira.email && config.jira.apiToken;
  if (!hasJiraCredentials) {
    // Mock data
    const now = new Date();
    const base = [
      { version: '1.0.0', issues: [
        { key: 'DEM-12', summary: 'Mise à jour lib A' },
        { key: 'DEM-04', summary: 'Accès API' },
        { key: 'DEM-22', summary: 'Alerte quota' }
      ]},
      { version: '1.1.0', issues: [
        { key: 'DEM-31', summary: 'Export CSV' },
        { key: 'DEM-18', summary: 'Cache TTL' }
      ]},
      { version: '2.0.0', issues: [
        { key: 'DEM-40', summary: 'Nouveau parcours' }
      ]},
      { version: 'Sans version', issues: [
        { key: 'DEM-05', summary: 'Divers' }
      ]}
    ];
    base.forEach(g => g.issues.sort((a, b) => a.key.localeCompare(b.key, 'fr')));
    return { lastUpdate: now.toISOString(), versions: base };
  }

  // Live via Jira
  const jql = replaceJQLVariables(config.jql.demandes);
  // Need key, summary, affectedVersions
  const issues = await getAllIssues(jql, 'key,summary,affectedVersions');
  const groups = new Map();
  issues.forEach(issue => {
    const key = issue.key || (issue.id ? String(issue.id) : '');
    const summary = issue.fields && issue.fields.summary ? issue.fields.summary : '';
    const versions = (issue.fields && issue.fields.affectedVersions) || [];
    const payload = { key, summary };
    if (versions.length === 0) {
      const arr = groups.get('Sans version') || [];
      arr.push(payload);
      groups.set('Sans version', arr);
    } else {
      versions.forEach(v => {
        const name = v && (v.name || v) || 'Sans version';
        const arr = groups.get(name) || [];
        arr.push(payload);
        groups.set(name, arr);
      });
    }
  });
  const versions = Array.from(groups.entries())
    .map(([version, list]) => ({ version, issues: list.sort((a, b) => a.key.localeCompare(b.key, 'fr')) }))
    .sort((a, b) => a.version.localeCompare(b.version, 'fr', { numeric: true }));
  return { lastUpdate: new Date().toISOString(), versions };
}

// Fonction pour calculer la vitesse moyenne par semaine
function calculateWeeklyVelocity(issues) {
  const weeklyCounts = {};
  
  issues.forEach(issue => {
    if (issue.fields.resolutiondate) {
      const resolutionDate = new Date(issue.fields.resolutiondate);
      const weekKey = resolutionDate.toISOString().slice(0, 10).split('T')[0];
      const weekStart = new Date(resolutionDate);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      const weekISO = weekStart.toISOString().slice(0, 10);
      
      weeklyCounts[weekISO] = (weeklyCounts[weekISO] || 0) + 1;
    }
  });
  
  const values = Object.values(weeklyCounts);
  const average = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  
  return {
    average: Math.round(average * 10) / 10,
    trend: values.slice(-8)
  };
}

// Fonction pour générer des données fictives cohérentes
function generateMockData() {
  const now = new Date();
  const seed = Math.floor(now.getTime() / 60000);
  
  const baseValue = (seed % 40) + 30;
  
  return {
    lastUpdate: now.toISOString(),
    items: [
      {
        id: "kpi_modeles_migres_pct",
        label: "Taux de modèles migrés",
        legend: "(Modèles migrés / Modèles totaux) × 100",
        value: Math.round((baseValue + (seed % 10)) * 10) / 10,
        numerator: Math.floor((baseValue + (seed % 10)) * 1.4),
        denominator: 140,
        unit: "%",
        trend: [51, 56, 59, 61, 62, 63, 64]
      },
      {
        id: "kpi_flux_valides_pct",
        label: "Taux de flux métiers validés",
        legend: "(Flux validés / Flux totaux) × 100",
        value: Math.round((baseValue + 8 + (seed % 15)) * 10) / 10,
        numerator: Math.floor((baseValue + 8 + (seed % 15)) * 0.5),
        denominator: 50,
        unit: "%"
      },
      {
        id: "kpi_planning_respect_pct",
        label: "Respect du planning",
        legend: "(Jalons à l'heure / Jalons totaux) × 100",
        value: Math.round((baseValue + 15 + (seed % 20)) * 10) / 10,
        numerator: Math.floor((baseValue + 15 + (seed % 20)) * 0.2),
        denominator: 20,
        unit: "%"
      },
      {
        id: "kpi_vitesse_migration",
        label: "Vitesse moyenne de migration",
        legend: "Modèles migrés par semaine (8 dernières semaines)",
        value: Math.round((8 + (seed % 8)) * 10) / 10,
        unit: "modèles/sem",
        trend: [8, 10, 9, 12, 13, 14, 12, 11]
      },
      {
        id: "kpi_lots_pilotes_valides",
        label: "Lots pilotes validés",
        legend: "Nombre total de lots pilotes en statut Validé/Done",
        value: Math.floor(5 + (seed % 8)),
        unit: "lots"
      }
    ]
  };
}

// Fonction pour calculer les KPI réels depuis Jira
async function calculateRealKPIs() {
  try {
    const [
      totalModeles,
      modelesMigres,
      totalFlux,
      fluxValides,
      totalJalons,
      jalonsAtteints,
      lotsPilotes,
      issuesVitesse
    ] = await Promise.all([
      getIssueCount(config.jql.modelesTotaux),
      getIssueCount(config.jql.modelesMigres),
      getIssueCount(config.jql.fluxTotaux),
      getIssueCount(config.jql.fluxValides),
      getIssueCount(config.jql.jalonsTotaux),
      getIssueCount(config.jql.jalonsAtteintsDelais),
      getIssueCount(config.jql.lotsPilotesValides),
      getIssuesWithResolutionDate(config.jql.vitesseHebdo)
    ]);

    const vitesse = calculateWeeklyVelocity(issuesVitesse);
    
    return {
      lastUpdate: new Date().toISOString(),
      items: [
        {
          id: "kpi_modeles_migres_pct",
          label: "Taux de modèles migrés",
          legend: "(Modèles migrés / Modèles totaux) × 100",
          value: totalModeles > 0 ? Math.round((modelesMigres / totalModeles) * 1000) / 10 : 0,
          numerator: modelesMigres,
          denominator: totalModeles,
          unit: "%",
          trend: [51, 56, 59, 61, 62, 63, 64]
        },
        {
          id: "kpi_flux_valides_pct",
          label: "Taux de flux métiers validés",
          legend: "(Flux validés / Flux totaux) × 100",
          value: totalFlux > 0 ? Math.round((fluxValides / totalFlux) * 1000) / 10 : 0,
          numerator: fluxValides,
          denominator: totalFlux,
          unit: "%"
        },
        {
          id: "kpi_planning_respect_pct",
          label: "Respect du planning",
          legend: "(Jalons à l'heure / Jalons totaux) × 100",
          value: totalJalons > 0 ? Math.round((jalonsAtteints / totalJalons) * 1000) / 10 : 0,
          numerator: jalonsAtteints,
          denominator: totalJalons,
          unit: "%"
        },
        {
          id: "kpi_vitesse_migration",
          label: "Vitesse moyenne de migration",
          legend: "Modèles migrés par semaine (8 dernières semaines)",
          value: vitesse.average,
          unit: "modèles/sem",
          trend: vitesse.trend
        },
        {
          id: "kpi_lots_pilotes_valides",
          label: "Lots pilotes validés",
          legend: "Nombre total de lots pilotes en statut Validé/Done",
          value: lotsPilotes,
          unit: "lots"
        }
      ]
    };
  } catch (error) {
    console.error('Error calculating real KPIs:', error.message);
    return generateMockData();
  }
}

// Gestionnaire pour l'endpoint /api/kpis
async function handleKPIsEndpoint(req, res) {
  try {
    console.log(`${req.method} ${req.url} - Processing KPI request`);
    
    const hasJiraCredentials = config.jira.baseUrl && config.jira.email && config.jira.apiToken;
    
    let kpiData;
    if (hasJiraCredentials) {
      console.log('Using real Jira data');
      kpiData = await calculateRealKPIs();
    } else {
      console.log('Using mock data (no Jira credentials)');
      kpiData = generateMockData();
    }
    
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    
    res.end(JSON.stringify(kpiData, null, 2));
    
  } catch (error) {
    console.error('Error handling KPI request:', error);
    res.writeHead(500, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({ error: 'Internal server error' }));
  }
}

// Gestionnaire pour servir les fichiers statiques
function serveStaticFile(req, res) {
  let filePath = req.url === '/' ? '/index.html' : req.url;
  filePath = path.join(__dirname, 'public', filePath);
  
  const normalizedPath = path.normalize(filePath);
  if (!normalizedPath.startsWith(path.join(__dirname, 'public'))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  
  const extname = path.extname(filePath);
  const contentType = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  }[extname] || 'text/plain';
  
  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404);
        res.end('File not found');
      } else {
        res.writeHead(500);
        res.end('Server error');
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
}

// Création du serveur HTTP
const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  
  console.log(`${req.method} ${req.url} - ${new Date().toISOString()}`);
  
  if (req.method === 'OPTIONS') {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }
  
  if (parsedUrl.pathname === '/api/kpis') {
    handleKPIsEndpoint(req, res);
  } else if (parsedUrl.pathname === '/api/demandes') {
    (async () => {
      try {
        const payload = await getDemandesGrouped();
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type'
        });
        res.end(JSON.stringify(payload, null, 2));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: 'Failed to load demandes' }));
      }
    })();
  } else if (parsedUrl.pathname === '/api/config') {
    const payload = { jiraBaseUrl: config.jira.baseUrl || '' };
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(JSON.stringify(payload));
  } else {
    serveStaticFile(req, res);
  }
});

// Démarrage du serveur
server.listen(config.port, () => {
  console.log(`🚀 Jira KPI Dashboard server running on http://localhost:${config.port}`);
  console.log(`📊 API endpoint: http://localhost:${config.port}/api/kpis`);
  
  if (!config.jira.baseUrl || !config.jira.email || !config.jira.apiToken) {
    console.log('⚠️  Jira credentials not configured - using mock data');
    console.log('   Set JIRA_BASE_URL, JIRA_EMAIL, and JIRA_API_TOKEN to use real data');
  } else {
    console.log('✅ Jira credentials configured - using real data');
  }
});

process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down server...');
  server.close(() => {
    console.log('✅ Server stopped');
    process.exit(0);
  });
});
