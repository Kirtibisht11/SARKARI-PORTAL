/* ============================================================
   SarkariNiyukti — Backend Server (server.js)
   Node.js + Express
   Run: node server.js
   ============================================================ */

const express    = require('express');
const cors       = require('cors');
const path       = require('path');
const fs         = require('fs');
const scraper    = require('./scraper');
const emailer    = require('./emailer');

const app  = express();
const PORT = process.env.PORT || 3000;

/* ── Middleware ── */
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

/* ── In-memory job store (replace with DB in production) ── */
let jobsCache  = [];
let lastFetch  = null;
const CACHE_TTL = 60 * 60 * 1000;  // 1 hour

/* ── Load jobs (from cache or scrape fresh) ── */
async function getJobs() {
  const now = Date.now();
  if (jobsCache.length && lastFetch && (now - lastFetch) < CACHE_TTL) {
    return jobsCache;
  }
  console.log('🔄 Fetching fresh job data from govt sites...');
  const fresh = await scraper.fetchAll();
  jobsCache = fresh;
  lastFetch = now;

  // Persist to disk as backup
  fs.writeFileSync(
    path.join(__dirname, 'data/jobs_cache.json'),
    JSON.stringify({ timestamp: new Date().toISOString(), jobs: fresh }, null, 2)
  );
  return fresh;
}

/* ── Routes ── */

// GET /api/jobs — return all jobs (with optional filtering)
app.get('/api/jobs', async (req, res) => {
  try {
    const jobs = await getJobs();
    const { category, grade, q } = req.query;
    let filtered = jobs;
    if (category && category !== 'All') filtered = filtered.filter(j => j.category === category);
    if (grade) filtered = filtered.filter(j => j.grade === grade);
    if (q) {
      const query = q.toLowerCase();
      filtered = filtered.filter(j =>
        j.title.toLowerCase().includes(query) ||
        j.org.toLowerCase().includes(query)
      );
    }
    res.json({ jobs: filtered, total: filtered.length, lastUpdated: new Date(lastFetch).toISOString() });
  } catch (err) {
    console.error('Jobs fetch error:', err.message);
    // Fallback: serve cached data from disk
    try {
      const cached = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/jobs_cache.json'), 'utf8'));
      res.json({ jobs: cached.jobs, total: cached.jobs.length, lastUpdated: cached.timestamp, source: 'cache' });
    } catch {
      res.status(500).json({ error: 'Could not load jobs', message: err.message });
    }
  }
});

// GET /api/stats — dashboard numbers
app.get('/api/stats', async (req, res) => {
  try {
    const jobs = await getJobs();
    const today = new Date();
    const weekFromNow = new Date(today.getTime() + 7 * 86400000);
    res.json({
      total: jobs.length,
      gradeA: jobs.filter(j => j.grade === 'A').length,
      gradeB: jobs.filter(j => j.grade === 'B').length,
      closingThisWeek: jobs.filter(j => {
        const d = new Date(j.deadline);
        return d >= today && d <= weekFromNow;
      }).length
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/alerts — latest announcement banner
app.get('/api/alerts', (req, res) => {
  // In production, pull this from your DB or CMS
  res.json({
    latest: 'UPSC CSE 2025 Notification released. 1,056 vacancies across IAS, IPS, IFS and allied services. Last date: 11 June 2025.'
  });
});

// POST /api/subscribe — save email subscription
app.post('/api/subscribe', async (req, res) => {
  const { email, phone, categories } = req.body;
  if (!email || !categories || !categories.length) {
    return res.status(400).json({ error: 'Email and categories required' });
  }

  // Save subscriber (use a DB like MongoDB/PostgreSQL in production)
  const subFile = path.join(__dirname, 'data/subscribers.json');
  let subs = [];
  try { subs = JSON.parse(fs.readFileSync(subFile, 'utf8')); } catch {}
  subs.push({ email, phone, categories, subscribedAt: new Date().toISOString() });
  fs.writeFileSync(subFile, JSON.stringify(subs, null, 2));

  // Send welcome email
  try {
    await emailer.sendWelcome(email, categories);
  } catch (e) {
    console.warn('Welcome email failed:', e.message);
  }

  res.json({ success: true, message: 'Subscribed successfully' });
});

// POST /api/force-refresh — manually trigger a fresh scrape (admin only)
app.post('/api/force-refresh', async (req, res) => {
  const { adminKey } = req.body;
  if (adminKey !== process.env.ADMIN_KEY) return res.status(403).json({ error: 'Unauthorized' });
  jobsCache = [];
  lastFetch = null;
  const jobs = await getJobs();
  res.json({ success: true, total: jobs.length });
});

// Fallback — serve frontend for all other routes (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

/* ── Start ── */
app.listen(PORT, () => {
  console.log(`✅ SarkariNiyukti running at http://localhost:${PORT}`);
  // Ensure data dir exists
  if (!fs.existsSync(path.join(__dirname, 'data'))) {
    fs.mkdirSync(path.join(__dirname, 'data'));
  }
});

/* ── Daily job: notify subscribers about upcoming deadlines ── */
const NOTIFY_INTERVAL = 24 * 60 * 60 * 1000; // every 24 hours
setInterval(async () => {
  console.log('📬 Running daily deadline notifications...');
  const jobs = await getJobs();
  let subs = [];
  try { subs = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/subscribers.json'), 'utf8')); } catch {}
  for (const sub of subs) {
    const relevantJobs = jobs.filter(j =>
      sub.categories.includes(j.category) &&
      daysUntil(j.deadline) === 7
    );
    if (relevantJobs.length) {
      await emailer.sendDeadlineAlert(sub.email, relevantJobs).catch(console.warn);
    }
  }
}, NOTIFY_INTERVAL);

function daysUntil(dateStr) {
  return Math.ceil((new Date(dateStr) - new Date()) / 86400000);
}
