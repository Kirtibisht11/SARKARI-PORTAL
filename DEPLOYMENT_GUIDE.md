# 🇮🇳 SarkariNiyukti — Complete Deployment Guide

## Project Structure

```
sarkari-portal/
├── frontend/
│   ├── index.html       ← Main page (UI)
│   ├── style.css        ← Styling
│   └── app.js           ← Frontend logic (fetches from API)
└── backend/
    ├── server.js        ← Express API server
    ├── scraper.js       ← Scrapes UPSC, SSC, IBPS, RBI
    ├── emailer.js       ← Email alert system
    ├── package.json     ← Node.js dependencies
    ├── .env.example     ← Environment variable template
    └── data/            ← Auto-created: jobs cache + subscribers
```

---

## Step 1 — Install Node.js

Download and install Node.js (v18 or higher) from:
👉 https://nodejs.org/en/download

Verify installation:
```bash
node --version    # should show v18.x.x or higher
npm --version
```

---

## Step 2 — Install backend dependencies

```bash
cd sarkari-portal/backend
npm install
```

This installs: express, axios, cheerio, cors, nodemailer, nodemon.

---

## Step 3 — Set up your email (for alerts)

**Option A — Gmail (Recommended for beginners)**

1. Go to your Google Account → Security
2. Enable **2-Step Verification**
3. Go to Security → **App Passwords**
4. Create a new App Password for "Mail"
5. Copy the 16-character password

**Option B — Use any SMTP provider**
(Brevo, SendGrid, Mailgun — all have free tiers)

---

## Step 4 — Create your .env file

```bash
cd sarkari-portal/backend
cp .env.example .env
```

Open `.env` and fill in:
```
PORT=3000
EMAIL_USER=your-gmail@gmail.com
EMAIL_PASS=abcd efgh ijkl mnop    ← your App Password
ADMIN_KEY=pick-any-secret-string
SITE_URL=http://localhost:3000
```

---

## Step 5 — Run locally

```bash
cd sarkari-portal/backend
npm start
```

Open your browser at: **http://localhost:3000**

The server will:
- Serve the frontend at `/`
- Try to scrape UPSC, SSC, IBPS, RBI
- Fall back to pre-loaded data if scraping fails
- Cache job data for 1 hour

To run in development mode (auto-restarts on code changes):
```bash
npm run dev
```

To test the scraper:
```bash
npm test
```

---

## Step 6 — Deploy to the Internet (Free)

### Option A — Render.com (Easiest, Free)

1. Push your project to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   # Create a repo on github.com, then:
   git remote add origin https://github.com/YOUR_USERNAME/sarkari-portal.git
   git push -u origin main
   ```

2. Go to **https://render.com** → Sign up free

3. Click **"New Web Service"** → Connect your GitHub repo

4. Set the following:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`

5. Add Environment Variables (under "Environment"):
   ```
   EMAIL_USER     = your-gmail@gmail.com
   EMAIL_PASS     = your-app-password
   ADMIN_KEY      = your-secret
   SITE_URL       = https://your-app.onrender.com
   ```

6. Click **Deploy** — your site will be live in ~2 minutes!

Your URL will be: `https://sarkari-niyukti.onrender.com`

---

### Option B — Railway.app (Also free, fast)

1. Go to **https://railway.app** → Sign in with GitHub
2. Click **"New Project"** → Deploy from GitHub repo
3. Set root to `backend/`
4. Add the same env variables as above
5. Done — Railway auto-deploys on every Git push

---

### Option C — VPS / Linux Server (DigitalOcean, Hostinger, etc.)

```bash
# On your server (Ubuntu/Debian):
sudo apt update
sudo apt install nodejs npm nginx -y

# Clone your project
git clone https://github.com/YOUR_USERNAME/sarkari-portal.git
cd sarkari-portal/backend

# Install and start
npm install
npm install -g pm2
cp .env.example .env   # then edit with your values
pm2 start server.js --name sarkari
pm2 save
pm2 startup

# Configure Nginx to proxy to Node
sudo nano /etc/nginx/sites-available/sarkari
```

Nginx config:
```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/sarkari /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Add free SSL certificate:
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d yourdomain.com
```

---

## Step 7 — Custom Domain (Optional)

1. Buy a domain from GoDaddy / Namecheap (~₹800/year)
   - Suggested: `sarkariniyukti.in` or `govtjobsalert.in`

2. In your domain DNS settings, add:
   - **Type:** A record
   - **Name:** @
   - **Value:** your server's IP address

3. For Render/Railway — use their "Custom Domain" settings panel
   and add a CNAME record pointing to their URL

---

## How the Scraper Works

The scraper in `scraper.js`:

1. **Tries** to fetch the official UPSC / SSC / IBPS / RBI websites
2. **Parses** the HTML using `cheerio` (like jQuery for Node.js)
3. **Extracts** job titles, deadlines, apply links
4. **Falls back** to reliable hardcoded listings if any site is down or blocks the request

> **Note:** Government websites sometimes block automated requests or change their HTML structure. 
> When this happens, the scraper uses the fallback data automatically. 
> You can update the selectors in `scraper.js` when site layouts change.

---

## Auto-refresh schedule

The server refreshes job data every **1 hour** automatically.

To manually force a refresh:
```bash
curl -X POST http://localhost:3000/api/force-refresh \
  -H "Content-Type: application/json" \
  -d '{"adminKey": "your-admin-key"}'
```

---

## API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/jobs` | GET | All jobs (supports `?category=UPSC&grade=A&q=search`) |
| `/api/stats` | GET | Dashboard numbers |
| `/api/alerts` | GET | Latest announcement banner text |
| `/api/subscribe` | POST | Subscribe email to alerts |
| `/api/force-refresh` | POST | Re-scrape all sites (needs admin key) |

---

## Upgrading to a Database (When you grow)

When you get more users, replace the JSON file storage with MongoDB Atlas (free):

1. Sign up at https://www.mongodb.com/atlas/database
2. Create a free cluster
3. Add `MONGODB_URI` to your `.env`
4. Install: `npm install mongoose`
5. Replace the `fs.readFileSync` calls in `server.js` with Mongoose queries

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `Cannot find module 'express'` | Run `npm install` in the `backend/` folder |
| Scraper returns 0 jobs | Govt site blocked request — fallback data will show |
| Emails not sending | Check Gmail App Password is correct; enable "Less secure apps" or use App Password |
| Port 3000 already in use | Change `PORT=3001` in `.env` |
| Site shows old jobs | Hit `/api/force-refresh` or wait 1 hour for auto-refresh |

---

## Future Features You Can Add

- [ ] WhatsApp alerts via Twilio API
- [ ] State government jobs (BPSC, UPPSC, MPSC, etc.)
- [ ] PDF admit card / syllabus downloader
- [ ] Exam date calendar with reminders
- [ ] User dashboard to track applied jobs
- [ ] Android/iOS app (React Native reusing the same API)

---

*Built for Indian government job aspirants. Data sourced from official websites.*
*upsc.gov.in · ssc.nic.in · ibps.in · rbi.org.in*
