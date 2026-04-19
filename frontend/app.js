/* ============================================================
   SarkariNiyukti — Frontend App (app.js)
   Connects to the backend API at /api/jobs
   ============================================================ */

const API_BASE = '/api';   // Change to full URL if hosting separately e.g. https://your-backend.com/api

let allJobs = [];
let currentPage = 1;
const PAGE_SIZE = 10;
let activeCategory = 'All';
let activeGender = '';
let activeEdu = '';
let activeGrade = '';
let activeAge = '';
let searchQuery = '';

document.addEventListener('DOMContentLoaded', async () => {
  await loadJobs();
  loadStats();
  loadLatestAlert();
  document.getElementById('lastUpdated').textContent = new Date().toLocaleString('en-IN');
});

async function loadJobs() {
  try {
    const res = await fetch(`${API_BASE}/jobs`);
    const data = await res.json();
    allJobs = data.jobs || [];
    renderJobs();
  } catch (err) {
    document.getElementById('jobsList').innerHTML =
      '<div class="no-results">⚠️ Could not load jobs. Please try again later.<br><small>' + err.message + '</small></div>';
  }
}

async function loadStats() {
  try {
    const res = await fetch(`${API_BASE}/stats`);
    const s = await res.json();
    document.getElementById('statActive').textContent  = s.total?.toLocaleString('en-IN') || '—';
    document.getElementById('statGradeA').textContent  = s.gradeA?.toLocaleString('en-IN') || '—';
    document.getElementById('statGradeB').textContent  = s.gradeB?.toLocaleString('en-IN') || '—';
    document.getElementById('statClosing').textContent = s.closingThisWeek || '—';
  } catch (_) {}
}

async function loadLatestAlert() {
  try {
    const res = await fetch(`${API_BASE}/alerts`);
    const data = await res.json();
    if (data.latest) {
      document.getElementById('alertText').textContent = data.latest;
      document.getElementById('alertBanner').style.display = 'flex';
    }
  } catch (_) {}
}

/* ── Education keyword map ── */
const EDU_KEYWORDS = {
  '10th':          ['10th', 'matriculation', 'matric', 'sslc'],
  '12th':          ['12th', 'intermediate', 'hsc', '10+2', 'higher secondary'],
  'graduate':      ['graduation', 'graduate', 'degree', 'bachelor', 'b.a', 'b.sc', 'b.com', 'b.b.a'],
  'postgraduate':  ['post-graduate', 'postgraduate', 'master', 'm.a', 'm.sc', 'm.com', 'mba', 'pg'],
  'engineer':      ['b.e', 'b.tech', 'engineering', 'engineer', 'technical degree'],
};

/* ── Gender keyword map ── */
const GENDER_KEYWORDS = {
  'female':        ['female', 'women', 'lady', 'ladies', 'mahila', 'girl'],
  'male':          ['male', 'men only', 'man only'],
};

/* ── Age relaxation keyword map ── */
const AGE_KEYWORDS = {
  'sc_st':        ['sc', 'st', 'scheduled caste', 'scheduled tribe'],
  'obc':          ['obc', 'other backward'],
  'pwd':          ['pwd', 'handicapped', 'disabled', 'divyang'],
  'exservicemen': ['ex-servicemen', 'ex servicemen', 'defence', 'veteran'],
};

function jobMatchesFilters(job) {
  const text = (job.title + ' ' + job.qualification + ' ' + job.org).toLowerCase();

  if (activeCategory !== 'All' && job.category !== activeCategory) return false;
  if (activeGrade && job.grade !== activeGrade) return false;

  if (activeGender) {
    const keywords = GENDER_KEYWORDS[activeGender] || [];
    // 'female' filter: show jobs that mention female OR are open to all (no gender restriction)
    if (activeGender === 'female') {
      const hasMaleOnly = GENDER_KEYWORDS['male'].some(k => text.includes(k));
      if (hasMaleOnly) return false;
    } else if (activeGender === 'male') {
      const hasFemaleOnly = GENDER_KEYWORDS['female'].some(k => text.includes(k));
      if (hasFemaleOnly) return false;
    } else if (activeGender === 'any') {
      // Show jobs explicitly open to all — no strict gender keyword
    }
  }

  if (activeEdu) {
    const keywords = EDU_KEYWORDS[activeEdu] || [];
    const qual = (job.qualification || '').toLowerCase();
    // Graduate filter: also includes postgrad and engineer (they're qualified too)
    if (activeEdu === 'graduate') {
      const gradMatch = keywords.some(k => qual.includes(k));
      const pgMatch   = EDU_KEYWORDS['postgraduate'].some(k => qual.includes(k));
      const engMatch  = EDU_KEYWORDS['engineer'].some(k => qual.includes(k));
      const isHigher  = qual.includes('graduation') || qual.includes('degree') || qual.includes('graduate') || qual.includes('any degree');
      if (!gradMatch && !pgMatch && !engMatch && !isHigher) return false;
    } else {
      if (!keywords.some(k => qual.includes(k))) return false;
    }
  }

  if (activeAge) {
    const keywords = AGE_KEYWORDS[activeAge] || [];
    const ageText = (job.ageLimit || '' + job.title + job.org).toLowerCase();
    if (!keywords.some(k => ageText.includes(k))) return false;
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    const searchText = (job.title + job.org + (job.location || '')).toLowerCase();
    if (!searchText.includes(q)) return false;
  }

  return true;
}

function getFilteredJobs() {
  return allJobs.filter(jobMatchesFilters);
}

function renderJobs() {
  const filtered = getFilteredJobs();
  const total = filtered.length;
  const start = (currentPage - 1) * PAGE_SIZE;
  const page  = filtered.slice(start, start + PAGE_SIZE);
  const list  = document.getElementById('jobsList');

  if (!page.length) {
    list.innerHTML = `<div class="no-results">No jobs match your filters.<br><small style="color:var(--text-muted)">Try relaxing the qualification or gender filter.</small></div>`;
    document.getElementById('pagination').innerHTML = '';
    return;
  }

  list.innerHTML = page.map(jobCard).join('');
  renderPagination(total);
  updateActiveFilterBar();
}

function jobCard(job) {
  const today = new Date();
  const deadline = new Date(job.deadline);
  const daysLeft = Math.ceil((deadline - today) / 86400000);
  const isNew     = job.postedDaysAgo <= 3;
  const isClosing = daysLeft <= 7 && daysLeft >= 0;

  const cardClass = isNew ? 'job-card is-new' : isClosing ? 'job-card is-closing' : 'job-card';
  const deadlineClass = isClosing ? 'deadline urgent' : 'deadline';
  const deadlineStr = deadline.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const qualLower = (job.qualification || '').toLowerCase();
  const isGradJob = qualLower.includes('graduation') || qualLower.includes('degree') || qualLower.includes('graduate') || qualLower.includes('any degree');
  const eduBadge  = isGradJob ? '<span class="badge grade-b" style="background:#FFF3EB;color:#C94F02">Graduate</span>' : '';

  return `
  <div class="${cardClass}">
    <div class="job-header">
      <div>
        <div class="job-org">${escHtml(job.org)} · ${escHtml(job.category)}</div>
        <div class="job-title">${escHtml(job.title)}</div>
      </div>
      <div class="badges">
        ${isNew     ? '<span class="badge new">New</span>' : ''}
        ${isClosing ? '<span class="badge closing">Closing Soon</span>' : ''}
        <span class="badge grade-${job.grade.toLowerCase()}">${escHtml('Grade ' + job.grade)}</span>
        ${eduBadge}
      </div>
    </div>
    <div class="job-meta">
      <span class="meta-item">📍 ${escHtml(job.location || 'All India')}</span>
      <span class="meta-item">💼 ${escHtml(String(job.vacancies || 0))} Vacancies</span>
      <span class="meta-item">🎓 ${escHtml(job.qualification || 'See notification')}</span>
      ${job.ageLimit ? `<span class="meta-item">📅 Age: ${escHtml(job.ageLimit)}</span>` : ''}
    </div>
    <div class="job-footer">
      <div class="${deadlineClass}">Last date: <strong>${deadlineStr}</strong>
        ${daysLeft >= 0 ? ` (${daysLeft}d left)` : ' <strong style="color:var(--red)">Expired</strong>'}
      </div>
      <div class="btn-row">
        <button class="btn-notify" onclick="setAlert('${escHtml(job.title)}')">🔔 Alert</button>
        <a class="btn-apply" href="${escHtml(job.applyLink)}" target="_blank" rel="noopener">Apply ↗</a>
      </div>
    </div>
  </div>`;
}

function renderPagination(total) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) { document.getElementById('pagination').innerHTML = ''; return; }
  let html = '';
  for (let i = 1; i <= pages; i++) {
    html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="goPage(${i})">${i}</button>`;
  }
  document.getElementById('pagination').innerHTML = html;
}

function goPage(n) {
  currentPage = n;
  renderJobs();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Pill filter handler ── */
function setPill(groupId, el) {
  document.querySelectorAll(`#${groupId} .pill`).forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  const val = el.dataset.val;
  if (groupId === 'genderPills') activeGender = val;
  if (groupId === 'eduPills')    activeEdu    = val;
  if (groupId === 'gradePills')  activeGrade  = val;
  if (groupId === 'agePills')    activeAge    = val;
  currentPage = 1;
  renderJobs();
}

/* ── Active filter summary bar ── */
const FILTER_LABELS = {
  genderPills: { female: 'Female eligible', male: 'Male only', any: 'Open to all' },
  eduPills:    { '10th': '10th pass', '12th': '12th / Intermediate', graduate: 'Graduate', postgraduate: 'Post-Graduate', engineer: 'B.E. / B.Tech' },
  gradePills:  { A: 'Grade A', B: 'Grade B' },
  agePills:    { sc_st: 'SC/ST relaxation', obc: 'OBC relaxation', pwd: 'PwD', exservicemen: 'Ex-servicemen' },
};

function updateActiveFilterBar() {
  const bar  = document.getElementById('activeFilterBar');
  const tags = document.getElementById('activeFilterTags');
  const active = [
    activeGender && { group: 'genderPills', val: activeGender, label: FILTER_LABELS.genderPills[activeGender] },
    activeEdu    && { group: 'eduPills',    val: activeEdu,    label: FILTER_LABELS.eduPills[activeEdu] },
    activeGrade  && { group: 'gradePills',  val: activeGrade,  label: FILTER_LABELS.gradePills[activeGrade] },
    activeAge    && { group: 'agePills',    val: activeAge,    label: FILTER_LABELS.agePills[activeAge] },
    activeCategory !== 'All' && { group: 'tabs', val: activeCategory, label: activeCategory },
  ].filter(Boolean);

  if (!active.length) { bar.style.display = 'none'; return; }
  bar.style.display = 'flex';
  tags.innerHTML = active.map(f =>
    `<span class="af-tag">${f.label} <span class="af-tag-remove" onclick="clearFilter('${f.group}','${f.val}')">×</span></span>`
  ).join('');
}

function clearFilter(group, val) {
  if (group === 'genderPills') { activeGender = ''; document.querySelector('#genderPills .pill[data-val=""]').click(); }
  if (group === 'eduPills')    { activeEdu    = ''; document.querySelector('#eduPills .pill[data-val=""]').click(); }
  if (group === 'gradePills')  { activeGrade  = ''; document.querySelector('#gradePills .pill[data-val=""]').click(); }
  if (group === 'agePills')    { activeAge    = ''; document.querySelector('#agePills .pill[data-val=""]').click(); }
  if (group === 'tabs')        { activeCategory = 'All'; document.querySelector('.tab[data-cat="All"]').click(); }
  currentPage = 1;
  renderJobs();
}

function clearAllFilters() {
  activeGender = ''; activeEdu = ''; activeGrade = ''; activeAge = ''; activeCategory = 'All';
  document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
  document.querySelector('#genderPills .pill[data-val=""]').classList.add('active');
  document.querySelector('#eduPills .pill[data-val=""]').classList.add('active');
  document.querySelector('#gradePills .pill[data-val=""]').classList.add('active');
  document.querySelector('#agePills .pill[data-val=""]').classList.add('active');
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector('.tab[data-cat="All"]').classList.add('active');
  currentPage = 1;
  renderJobs();
}

/* ── Board tab ── */
function setTab(el) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  activeCategory = el.dataset.cat;
  currentPage = 1;
  renderJobs();
}

/* ── Search ── */
function searchJobs() {
  searchQuery = document.getElementById('searchInput').value.trim();
  currentPage = 1;
  renderJobs();
}

document.addEventListener('DOMContentLoaded', () => {
  const si = document.getElementById('searchInput');
  if (si) si.addEventListener('keydown', e => { if (e.key === 'Enter') searchJobs(); });
});

/* ── Notifications ── */
function setAlert(jobTitle) {
  alert('🔔 Alert set for: ' + jobTitle + '\n\nYou\'ll receive an email reminder 7 days before the deadline.');
}

function toggleChip(el) { el.classList.toggle('selected'); }

async function subscribeAlerts() {
  const email    = document.getElementById('emailInput').value.trim();
  const phone    = document.getElementById('phoneInput').value.trim();
  const selected = [...document.querySelectorAll('#chips .chip.selected')].map(c => c.textContent);
  const msg      = document.getElementById('subscribeMsg');

  if (!email || !email.includes('@')) {
    msg.style.color = '#ff8a80';
    msg.textContent = '⚠️ Please enter a valid email address.';
    return;
  }
  if (!selected.length) {
    msg.style.color = '#ff8a80';
    msg.textContent = '⚠️ Please select at least one category.';
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, phone, categories: selected })
    });
    if (res.ok) {
      msg.style.color = '#7ee8b0';
      msg.textContent = '✓ Subscribed! Alerts for: ' + selected.join(', ');
      document.getElementById('emailInput').value = '';
      document.getElementById('phoneInput').value = '';
    } else throw new Error('Server error');
  } catch (_) {
    msg.style.color = '#ff8a80';
    msg.textContent = '⚠️ Could not subscribe. Please try again.';
  }
}

/* ── Util ── */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ── Bootstrap ── */
document.addEventListener('DOMContentLoaded', async () => {
  await loadJobs();
  loadStats();
  loadLatestAlert();
  document.getElementById('lastUpdated').textContent = new Date().toLocaleString('en-IN');
});

/* ── Load all jobs from API ── */
async function loadJobs() {
  try {
    const res = await fetch(`${API_BASE}/jobs`);
    const data = await res.json();
    allJobs = data.jobs || [];
    renderJobs();
  } catch (err) {
    document.getElementById('jobsList').innerHTML =
      '<div class="no-results">⚠️ Could not load jobs. Please try again later.<br><small>' + err.message + '</small></div>';
  }
}

/* ── Load dashboard stats ── */
async function loadStats() {
  try {
    const res = await fetch(`${API_BASE}/stats`);
    const s = await res.json();
    document.getElementById('statActive').textContent  = s.total?.toLocaleString('en-IN') || '—';
    document.getElementById('statGradeA').textContent  = s.gradeA?.toLocaleString('en-IN') || '—';
    document.getElementById('statGradeB').textContent  = s.gradeB?.toLocaleString('en-IN') || '—';
    document.getElementById('statClosing').textContent = s.closingThisWeek || '—';
  } catch (_) {}
}

/* ── Load latest announcement ── */
async function loadLatestAlert() {
  try {
    const res = await fetch(`${API_BASE}/alerts`);
    const data = await res.json();
    if (data.latest) {
      document.getElementById('alertText').textContent = data.latest;
      document.getElementById('alertBanner').style.display = 'flex';
    }
  } catch (_) {}
}

/* ── Filter & Render ── */
function getFilteredJobs() {
  return allJobs.filter(job => {
    const catMatch   = activeCategory === 'All' || job.category === activeCategory;
    const gradeMatch = !activeGrade || job.grade === activeGrade;
    const q = searchQuery.toLowerCase();
    const searchMatch = !q ||
      job.title.toLowerCase().includes(q) ||
      job.org.toLowerCase().includes(q) ||
      (job.location || '').toLowerCase().includes(q);
    return catMatch && gradeMatch && searchMatch;
  });
}

function renderJobs() {
  const filtered = getFilteredJobs();
  const total = filtered.length;
  const start = (currentPage - 1) * PAGE_SIZE;
  const page  = filtered.slice(start, start + PAGE_SIZE);
  const list  = document.getElementById('jobsList');

  if (!page.length) {
    list.innerHTML = '<div class="no-results">No jobs found. Try a different filter.</div>';
    document.getElementById('pagination').innerHTML = '';
    return;
  }

  list.innerHTML = page.map(jobCard).join('');
  renderPagination(total);
}

function jobCard(job) {
  const today = new Date();
  const deadline = new Date(job.deadline);
  const daysLeft = Math.ceil((deadline - today) / 86400000);
  const isNew     = job.postedDaysAgo <= 3;
  const isClosing = daysLeft <= 7 && daysLeft >= 0;

  const cardClass = isNew ? 'job-card is-new' : isClosing ? 'job-card is-closing' : 'job-card';
  const deadlineClass = isClosing ? 'deadline urgent' : 'deadline';
  const deadlineStr = deadline.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return `
  <div class="${cardClass}">
    <div class="job-header">
      <div>
        <div class="job-org">${escHtml(job.org)} · ${escHtml(job.category)}</div>
        <div class="job-title">${escHtml(job.title)}</div>
      </div>
      <div class="badges">
        ${isNew     ? '<span class="badge new">New</span>' : ''}
        ${isClosing ? '<span class="badge closing">Closing Soon</span>' : ''}
        <span class="badge grade-${job.grade.toLowerCase()}">${escHtml('Grade ' + job.grade)}</span>
      </div>
    </div>
    <div class="job-meta">
      <span class="meta-item">📍 ${escHtml(job.location || 'All India')}</span>
      <span class="meta-item">💼 ${escHtml(String(job.vacancies))} Vacancies</span>
      <span class="meta-item">🎓 ${escHtml(job.qualification || 'See notification')}</span>
      ${job.ageLimit ? `<span class="meta-item">📅 Age: ${escHtml(job.ageLimit)}</span>` : ''}
    </div>
    <div class="job-footer">
      <div class="${deadlineClass}">Last date: <strong>${deadlineStr}</strong>
        ${daysLeft >= 0 ? ` (${daysLeft}d left)` : ' <strong style="color:var(--red)">Expired</strong>'}
      </div>
      <div class="btn-row">
        <button class="btn-notify" onclick="setAlert('${escHtml(job.title)}')">🔔 Alert</button>
        <a class="btn-apply" href="${escHtml(job.applyLink)}" target="_blank" rel="noopener">Apply ↗</a>
      </div>
    </div>
  </div>`;
}

function renderPagination(total) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) { document.getElementById('pagination').innerHTML = ''; return; }
  let html = '';
  for (let i = 1; i <= pages; i++) {
    html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="goPage(${i})">${i}</button>`;
  }
  document.getElementById('pagination').innerHTML = html;
}

function goPage(n) {
  currentPage = n;
  renderJobs();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Filters ── */
function setTab(el) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  activeCategory = el.dataset.cat;
  currentPage = 1;
  renderJobs();
}

function applyFilters() {
  activeGrade = document.getElementById('gradeFilter').value;
  currentPage = 1;
  renderJobs();
}

function searchJobs() {
  searchQuery = document.getElementById('searchInput').value.trim();
  currentPage = 1;
  renderJobs();
}

document.getElementById && document.getElementById('searchInput') &&
  document.getElementById('searchInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') searchJobs();
  });

/* ── Notifications ── */
function setAlert(jobTitle) {
  alert(`🔔 Alert set for: ${jobTitle}\n\nYou'll receive an email/WhatsApp reminder 7 days before the deadline.`);
  // In production: POST to /api/alerts with { jobTitle, userEmail }
}

function toggleChip(el) { el.classList.toggle('selected'); }

async function subscribeAlerts() {
  const email    = document.getElementById('emailInput').value.trim();
  const phone    = document.getElementById('phoneInput').value.trim();
  const selected = [...document.querySelectorAll('#chips .chip.selected')].map(c => c.textContent);
  const msg      = document.getElementById('subscribeMsg');

  if (!email || !email.includes('@')) {
    msg.style.color = '#ff8a80';
    msg.textContent = '⚠️ Please enter a valid email address.';
    return;
  }
  if (!selected.length) {
    msg.style.color = '#ff8a80';
    msg.textContent = '⚠️ Please select at least one category.';
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, phone, categories: selected })
    });
    if (res.ok) {
      msg.style.color = '#7ee8b0';
      msg.textContent = `✓ Subscribed! You'll get alerts for: ${selected.join(', ')}`;
      document.getElementById('emailInput').value = '';
      document.getElementById('phoneInput').value = '';
    } else {
      throw new Error('Server error');
    }
  } catch (_) {
    msg.style.color = '#ff8a80';
    msg.textContent = '⚠️ Could not subscribe. Please try again.';
  }
}

/* ── Util ── */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
