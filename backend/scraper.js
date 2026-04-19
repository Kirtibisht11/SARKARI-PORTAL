// scraper.js — RSS-based real data fetcher
const axios   = require('axios');
const xml2js  = require('xml2js');

const RSS_FEEDS = [
  { url: 'https://www.employmentnews.gov.in/rss/EN_Advertisement.xml', category: 'UPSC',    source: 'Employment News' },
  { url: 'https://govtjobsblog.in/feed',                               category: 'SSC',     source: 'GovtJobsBlog' },
  { url: 'https://sarkarinaukriblog.com/feed',                         category: 'Banking', source: 'SarkariNaukriBlog' },
  { url: 'https://www.freejobalert.com/feed/',                         category: 'UPSC',    source: 'FreeJobAlert' },
  { url: 'https://www.indgovtjobs.in/feeds/posts/default',             category: 'SSC',     source: 'IndGovtJobs' },
];

async function fetchRSS(feedUrl) {
  const { data } = await axios.get(feedUrl, { timeout: 10000,
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  const parsed = await xml2js.parseStringPromise(data, { explicitArray: false });
  // Handle both RSS and Atom formats
  const items = parsed?.rss?.channel?.item || parsed?.feed?.entry || [];
  return Array.isArray(items) ? items : [items];
}

async function fetchAll() {
  const results = await Promise.allSettled(
    RSS_FEEDS.map(async (feed) => {
      const items = await fetchRSS(feed.url);
      return items.map(item => ({
        id: Buffer.from(item.title || item.title?._ || '').toString('base64').slice(0, 12),
        title: (item.title?._ || item.title || '').slice(0, 120),
        org: feed.source,
        category: guessCategory(item.title?._ || item.title || ''),
        grade: guessGrade(item.title?._ || item.title || ''),
        vacancies: guessVacancies(item.title?._ || item.title || ''),
        location: 'All India',
        qualification: 'See notification',
        ageLimit: 'See notification',
        deadline: guessDeadline(item.pubDate || item.updated || ''),
        applyLink: item.link?._ || item.link || item.guid?._ || '#',
        postedDaysAgo: daysSince(item.pubDate || item.updated || ''),
        source: feed.source
      }));
    })
  );

  const allJobs = results
    .filter(r => r.status === 'fulfilled')
    .flatMap(r => r.value)
    .filter(j => j.title.length > 5 && isGovtJob(j.title));

  // Deduplicate by title
  const seen = new Set();
  return allJobs
    .filter(j => { if (seen.has(j.title)) return false; seen.add(j.title); return true; })
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
}

function isGovtJob(title) {
  return /upsc|ssc|ibps|rbi|rrb|psu|recruitment|vacancy|vacanc|officer|clerk|grade|post|notification/i.test(title);
}

function guessCategory(title) {
  if (/upsc|ias|ips|ifs|civil service/i.test(title)) return 'UPSC';
  if (/ssc|cgl|chsl|mts|cpo/i.test(title))           return 'SSC';
  if (/bank|ibps|rbi|sbi|po|clerk/i.test(title))     return 'Banking';
  if (/rail|rrb|rrc/i.test(title))                   return 'Railways';
  if (/army|navy|air force|defence|crpf|bsf/i.test(title)) return 'Defence';
  return 'PSU';
}

function guessGrade(title) {
  if (/grade.?a|ias|ips|ifs|officer.*group.*a/i.test(title)) return 'A';
  return 'B';
}

function guessVacancies(title) {
  const m = title.match(/(\d[\d,]*)\s*(post|vacanc|seat)/i);
  return m ? parseInt(m[1].replace(/,/g, '')) : 0;
}

function guessDeadline(pubDate) {
  // Assume ~45 days from publication as typical notification window
  const d = pubDate ? new Date(pubDate) : new Date();
  d.setDate(d.getDate() + 45);
  return d.toISOString().split('T')[0];
}

function daysSince(pubDate) {
  if (!pubDate) return 0;
  return Math.floor((Date.now() - new Date(pubDate)) / 86400000);
}

module.exports = { fetchAll };