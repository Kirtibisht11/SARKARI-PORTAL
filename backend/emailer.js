/* ============================================================
   SarkariNiyukti — Email Notifier (emailer.js)
   Uses Nodemailer with Gmail / SMTP.
   Set env variables: EMAIL_USER, EMAIL_PASS, EMAIL_FROM
   ============================================================ */

const nodemailer = require('nodemailer');

/* ── Create transporter from env vars ── */
function getTransporter() {
  return nodemailer.createTransport({
    service: 'gmail',   // or use: host: 'smtp.yourprovider.com'
    auth: {
      user: process.env.EMAIL_USER,   // your Gmail address
      pass: process.env.EMAIL_PASS,   // Gmail App Password (not regular password)
    }
  });
}

/* ── Welcome email on subscription ── */
async function sendWelcome(toEmail, categories) {
  const transporter = getTransporter();
  const catList = categories.map(c => `<li>${c}</li>`).join('');

  await transporter.sendMail({
    from: `"SarkariNiyukti" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: '✅ You are subscribed to SarkariNiyukti Alerts',
    html: `
    <div style="font-family:sans-serif;max-width:560px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
      <div style="background:#1B2B4B;padding:24px;text-align:center">
        <h1 style="color:#fff;font-size:22px;margin:0">🇮🇳 SarkariNiyukti</h1>
        <p style="color:rgba(255,255,255,0.65);font-size:13px;margin-top:6px">Grade A & B Government Job Alerts</p>
      </div>
      <div style="padding:28px">
        <h2 style="font-size:18px;color:#1B2B4B">You're all set!</h2>
        <p style="color:#4B5563;font-size:14px;line-height:1.6">
          You have successfully subscribed to job alerts for the following categories:
        </p>
        <ul style="color:#1B2B4B;font-size:14px;line-height:2">${catList}</ul>
        <p style="color:#4B5563;font-size:14px;line-height:1.6">
          You will receive email notifications:<br>
          ✔ When new Grade A or B jobs are announced<br>
          ✔ 7 days before application deadlines
        </p>
        <div style="margin-top:24px;text-align:center">
          <a href="${process.env.SITE_URL || 'http://localhost:3000'}" 
             style="background:#E85D04;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:500">
            View Latest Jobs →
          </a>
        </div>
      </div>
      <div style="background:#F9FAFB;padding:16px;text-align:center;font-size:11px;color:#9CA3AF">
        Data sourced from upsc.gov.in · ssc.nic.in · ibps.in · rbi.org.in<br>
        <a href="${process.env.SITE_URL || 'http://localhost:3000'}/unsubscribe?email=${encodeURIComponent(toEmail)}" 
           style="color:#9CA3AF">Unsubscribe</a>
      </div>
    </div>`
  });
}

/* ── Deadline alert email ── */
async function sendDeadlineAlert(toEmail, jobs) {
  const transporter = getTransporter();

  const jobRows = jobs.map(j => {
    const d = new Date(j.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    return `
    <tr>
      <td style="padding:10px 12px;border-bottom:1px solid #f3f4f6">
        <strong style="color:#1B2B4B;font-size:14px">${j.title}</strong><br>
        <span style="color:#6B7280;font-size:12px">${j.org}</span>
      </td>
      <td style="padding:10px 12px;border-bottom:1px solid #f3f4f6;text-align:right;white-space:nowrap">
        <span style="background:#FEF6E4;color:#C9920A;padding:3px 8px;border-radius:20px;font-size:11px;font-weight:500">
          ${j.vacancies > 0 ? j.vacancies + ' posts' : ''}
        </span><br>
        <span style="color:#C0392B;font-size:12px;font-weight:500">⚠ Closes ${d}</span>
      </td>
    </tr>`;
  }).join('');

  await transporter.sendMail({
    from: `"SarkariNiyukti" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: `⚠️ ${jobs.length} Govt Job Deadline(s) in 7 Days — Apply Now`,
    html: `
    <div style="font-family:sans-serif;max-width:560px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
      <div style="background:#1B2B4B;padding:20px 24px">
        <h1 style="color:#fff;font-size:20px;margin:0">⏰ Deadline Alert</h1>
        <p style="color:rgba(255,255,255,0.65);font-size:12px;margin:4px 0 0">The following Grade A & B jobs close in 7 days</p>
      </div>
      <div style="padding:20px">
        <table style="width:100%;border-collapse:collapse">${jobRows}</table>
        <div style="margin-top:20px;text-align:center">
          <a href="${process.env.SITE_URL || 'http://localhost:3000'}"
             style="background:#E85D04;color:#fff;padding:11px 24px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:500">
            Apply on SarkariNiyukti →
          </a>
        </div>
      </div>
      <div style="background:#F9FAFB;padding:14px;text-align:center;font-size:11px;color:#9CA3AF">
        <a href="${process.env.SITE_URL || 'http://localhost:3000'}/unsubscribe?email=${encodeURIComponent(toEmail)}"
           style="color:#9CA3AF">Unsubscribe</a>
      </div>
    </div>`
  });
}

/* ── New job alert email (batch) ── */
async function sendNewJobAlert(toEmail, jobs) {
  const transporter = getTransporter();
  const count = jobs.length;

  const jobItems = jobs.slice(0, 5).map(j => `
    <div style="padding:12px 0;border-bottom:1px solid #f3f4f6">
      <div style="font-size:14px;color:#1B2B4B;font-weight:500">${j.title}</div>
      <div style="font-size:12px;color:#6B7280;margin-top:2px">${j.org} · ${j.vacancies > 0 ? j.vacancies + ' vacancies' : 'See notification'} · Grade ${j.grade}</div>
      <a href="${j.applyLink}" style="font-size:12px;color:#E85D04;margin-top:4px;display:inline-block">Apply Now →</a>
    </div>`).join('');

  await transporter.sendMail({
    from: `"SarkariNiyukti" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: `🆕 ${count} New Government Job${count > 1 ? 's' : ''} Posted — Grade A & B`,
    html: `
    <div style="font-family:sans-serif;max-width:560px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
      <div style="background:#1B2B4B;padding:20px 24px">
        <h1 style="color:#fff;font-size:20px;margin:0">🆕 ${count} New Job${count > 1 ? 's' : ''} Posted</h1>
        <p style="color:rgba(255,255,255,0.65);font-size:12px;margin:4px 0 0">Fresh Grade A & B government vacancies</p>
      </div>
      <div style="padding:20px">${jobItems}</div>
      <div style="padding:16px 20px;text-align:center">
        <a href="${process.env.SITE_URL || 'http://localhost:3000'}"
           style="background:#E85D04;color:#fff;padding:11px 24px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:500">
          View All Jobs →
        </a>
      </div>
      <div style="background:#F9FAFB;padding:14px;text-align:center;font-size:11px;color:#9CA3AF">
        <a href="${process.env.SITE_URL || 'http://localhost:3000'}/unsubscribe?email=${encodeURIComponent(toEmail)}"
           style="color:#9CA3AF">Unsubscribe</a>
      </div>
    </div>`
  });
}

module.exports = { sendWelcome, sendDeadlineAlert, sendNewJobAlert };
