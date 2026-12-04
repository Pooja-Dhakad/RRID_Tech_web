/**
 * utils/hackEmailService.js
 * Dual-delivery email service for HackInnovate registrations:
 *  1) Team Leader's Gmail: Clean "Form Submitted Successfully" confirmation with official RID Tech logo (NO Registration Summary section).
 *  2) Company Email(s): Full team application alert with squad details + Admin Panel link.
 */

const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const crypto = require('crypto');

const transporterCache = new Map();

function buildTransporterFromEnv(prefix) {
    const user = String(process.env[`${prefix}_USERNAME`] || '').trim();
    const pass = String(process.env[`${prefix}_PASSWORD`] || '').trim();
    if (!user || !pass) return null;
    const host = String(process.env[`${prefix}_HOST`] || process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const port = Number(process.env[`${prefix}_PORT`] || process.env.SMTP_PORT || 587);
    const cacheKey = `${host}:${port}:${user}:${crypto.createHash('sha1').update(pass).digest('hex').slice(0, 8)}`;
    if (transporterCache.has(cacheKey)) {
        return {
            transporter: transporterCache.get(cacheKey),
            fromEmail: String(process.env[`${prefix}_FROM_EMAIL`] || user).trim()
        };
    }
    const created = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
    });
    transporterCache.set(cacheKey, created);
    return {
        transporter: created,
        fromEmail: String(process.env[`${prefix}_FROM_EMAIL`] || user).trim()
    };
}

function getTransporter() {
    const primary = buildTransporterFromEnv('SMTP');
    return primary ? primary.transporter : null;
}

function formatSmtpError(err) {
    const raw = String((err && err.message) || err || 'Unknown SMTP error');
    if (/550[- ]5\.4\.5|daily user sending limit exceeded/i.test(raw)) {
        return 'Gmail daily sending limit exceeded on primary SMTP account (550 5.4.5). Add SMTP_FALLBACK_USERNAME/SMTP_FALLBACK_PASSWORD in .env or wait for Gmail quota reset.';
    }
    if (/535[- ]5\.7\.8|Username and Password not accepted/i.test(raw)) {
        return 'SMTP authentication failed (invalid username or Google App Password).';
    }
    return raw;
}

async function sendWithFallback(mailBuilder) {
    const candidates = [
        buildTransporterFromEnv('SMTP'),
        buildTransporterFromEnv('SMTP_FALLBACK')
    ].filter(Boolean);

    if (!candidates.length) {
        return { ok: false, error: 'SMTP credentials not configured' };
    }

    let lastErr = '';
    for (let i = 0; i < candidates.length; i++) {
        const { transporter, fromEmail } = candidates[i];
        try {
            const opts = mailBuilder(fromEmail);
            const info = await transporter.sendMail(opts);
            return { ok: true, messageId: info.messageId, usedFallback: i > 0 };
        } catch (err) {
            lastErr = formatSmtpError(err);
            console.error(`[HackEmail] Transport #${i + 1} failed:`, err.message);
        }
    }
    return { ok: false, error: lastErr || 'Email delivery failed' };
}

function escapeHtml(val) {
    return String(val == null ? '' : val)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDateTimeIST(dateVal) {
    try {
        const dt = dateVal ? new Date(dateVal) : new Date();
        return dt.toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        }) + ' IST';
    } catch (_) {
        return new Date().toUTCString();
    }
}

function getLogoAttachment() {
    const emailLogo = path.join(__dirname, '..', 'public', 'assets', 'email-logo.png');
    const fallbackLogo = path.join(__dirname, '..', 'public', 'assets', 'reverselogo.png');
    const chosen = fs.existsSync(emailLogo) ? emailLogo : (fs.existsSync(fallbackLogo) ? fallbackLogo : '');
    if (!chosen) return null;
    return {
        filename: 'rid-tech-logo.png',
        path: chosen,
        cid: 'ridtech-logo@ridtech.in',
        contentDisposition: 'inline'
    };
}

function getCompanyRecipients() {
    const raw = process.env.COMPANY_NOTIFICATION_EMAIL || process.env.SMTP_FROM_EMAIL || process.env.SMTP_USERNAME || 'ridorg.in@gmail.com';
    const list = String(raw)
        .split(',')
        .map((e) => e.trim())
        .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    return Array.from(new Set(list));
}

function renderBrandHeader(hasLogoCid, badgeText, badgeBg, headline, subtitle) {
    const logoBlock = hasLogoCid
        ? `<div style="display:inline-block;background:#ffffff;border-radius:12px;padding:10px 20px;box-shadow:0 4px 14px rgba(0,0,0,0.22);">
             <img src="cid:ridtech-logo@ridtech.in" alt="RID Tech Pvt Ltd - Research to Reality" width="220" style="display:block;width:220px;max-width:100%;height:auto;border:0;" />
           </div>`
        : `<div style="display:inline-block;background:#ffffff;color:#071739;font-weight:800;font-size:20px;letter-spacing:0.5px;border-radius:10px;padding:10px 22px;">
             RID TECH PVT LTD
           </div>`;

    return `
      <tr>
        <td align="center" bgcolor="#071739" style="background:linear-gradient(135deg,#071739 0%,#0d2b6b 100%);padding:30px 24px 28px;text-align:center;">
          ${logoBlock}
          <div style="margin-top:20px;">
            <span style="display:inline-block;background-color:${badgeBg};color:#ffffff;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;padding:5px 14px;border-radius:999px;">
              ${badgeText}
            </span>
          </div>
          <h1 style="margin:14px 0 6px;font-size:24px;line-height:1.3;font-weight:800;color:#ffffff;letter-spacing:-0.3px;">
            ${headline}
          </h1>
          <p style="margin:0;font-size:13.5px;color:#cbd5e1;">
            ${subtitle}
          </p>
        </td>
      </tr>`;
}

function renderBrandFooter(footerNote) {
    return `
      <tr>
        <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 28px;text-align:center;">
          <div style="font-size:13px;font-weight:800;color:#071739;">RRID TECH PRIVATE LIMITED</div>
          <div style="font-size:12px;color:#475569;margin-top:4px;line-height:1.5;">
            51 Indrapuri, Sector C, Jubali Gate, Near Croma, BHEL, Bhopal, Madhya Pradesh (462022)
          </div>
          <div style="font-size:12px;color:#475569;margin-top:4px;">
            Support: <a href="mailto:ridorg.in@gmail.com" style="color:#1d4ed8;text-decoration:none;font-weight:600;">ridorg.in@gmail.com</a> &bull; +91-9202707903
          </div>
          <div style="font-size:11px;color:#94a3b8;margin-top:10px;">
            ${footerNote}
          </div>
        </td>
      </tr>`;
}

/**
 * 1) Team Leader Confirmation HTML (Clean Form Submitted Successfully page, NO Registration Summary section).
 */
function buildConfirmationHtml(info, hasLogoCid) {
    const teamId = escapeHtml(info.teamId || 'HACK-REG');
    const teamName = escapeHtml(info.teamName || 'Your Team');
    const leaderName = escapeHtml(info.leaderName || 'Team Leader');
    const leaderEmail = escapeHtml(info.leaderEmail || '');
    const eventTitle = escapeHtml((info.campaign && info.campaign.title) || 'HackInnovate 2026');
    const venue = escapeHtml((info.campaign && info.campaign.venue) || 'RID Tech Innovation Studio, Bhopal');
    const eventDateText = escapeHtml((info.campaign && info.campaign.eventDateText) || '');
    const reportingTime = escapeHtml((info.campaign && info.campaign.reportingTimeText) || '');
    const websiteUrl = escapeHtml((process.env.WEBSITE_URL || 'https://www.ridtech.in').replace(/\/$/, ''));
    const portalUrl = `${websiteUrl}/hackathon`;
    const whatsappUrl = escapeHtml((info.campaign && info.campaign.whatsappGroupUrl) || 'https://wa.me/919202707903');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>HackInnovate Form Submitted Successfully - RID Tech Pvt Ltd</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f7;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dbe2ee;box-shadow:0 10px 30px rgba(7,23,57,0.08);">
          ${renderBrandHeader(
              hasLogoCid,
              '&#10003; Registration Successful',
              '#2563eb',
              `${eventTitle} &mdash; Registration Successful`,
              'Official Registration Receipt from <strong style="color:#ffffff;">RID Tech Pvt. Ltd.</strong> (Research to Reality)'
          )}

          <tr>
            <td style="padding:28px 28px 24px;">
              <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#1e293b;">
                Dear <strong>${leaderName}</strong>,
              </p>
              <p style="margin:0 0 20px;font-size:14.5px;line-height:1.65;color:#334155;">
                Your team <strong>"${teamName}"</strong> registration for <strong>${eventTitle}</strong> organized by <strong>RID Tech Pvt. Ltd.</strong> has been received! Our team is reviewing your submission and will send your official <strong>Event Invitation</strong> email once your participation is confirmed.
              </p>

              <!-- Official Team ID Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f0f6ff;border:1.5px solid #bfdbfe;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="vertical-align:middle;">
                          <div style="font-size:11px;font-weight:800;letter-spacing:0.9px;text-transform:uppercase;color:#1e40af;">Official Team ID</div>
                          <div style="margin-top:4px;font-size:22px;font-weight:800;color:#071739;font-family:'Courier New',Courier,monospace;letter-spacing:0.6px;">${teamId}</div>
                        </td>
                        <td align="right" style="vertical-align:middle;">
                          <span style="display:inline-block;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;font-size:12px;font-weight:700;padding:6px 12px;border-radius:8px;">
                            Status: Registration Successful
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Next Steps -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <div style="font-size:13px;font-weight:800;color:#071739;margin-bottom:8px;">Important Event Information &amp; Next Steps</div>
                    <p style="margin:0 0 6px;font-size:13px;line-height:1.55;color:#334155;"><strong>Venue:</strong> ${venue}</p>
                    ${eventDateText ? `<p style="margin:0 0 6px;font-size:13px;line-height:1.55;color:#334155;"><strong>Schedule:</strong> ${eventDateText}${reportingTime ? ` (${reportingTime})` : ''}</p>` : ''}
                    <p style="margin:0;font-size:13px;line-height:1.55;color:#475569;">Please carry your College ID cards and present your Team ID (<strong>${teamId}</strong>) at the check-in desk. Our team will reach out with further event updates.</p>
                  </td>
                </tr>
              </table>

              <!-- Action Buttons -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" style="padding:2px 0 4px;">
                    <a href="${portalUrl}" target="_blank" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:700;padding:12px 22px;border-radius:9px;margin:4px;">View Event Details &rarr;</a>
                    <a href="${whatsappUrl}" target="_blank" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:700;padding:12px 22px;border-radius:9px;margin:4px;">Join Participant Support</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${renderBrandFooter(`This automated confirmation was sent to Team Leader <strong>${leaderEmail}</strong> upon submitting the HackInnovate form.`)}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * 2) Company Notification HTML (Sent to company emails showing which team applied + full squad & Admin Panel link).
 */
function buildCompanyAlertHtml(info, hasLogoCid) {
    const teamId = escapeHtml(info.teamId || 'HACK-REG');
    const teamName = escapeHtml(info.teamName || 'Unnamed Team');
    const leaderName = escapeHtml(info.leaderName || '-');
    const leaderEmail = escapeHtml(info.leaderEmail || '-');
    const leaderMobile = escapeHtml(info.leaderMobile || '-');
    const leaderRollNo = escapeHtml(info.leaderRollNo || '');
    const institute = escapeHtml(info.institute || '-');
    const departmentRaw = [info.department, info.passingYear ? `Year: ${info.passingYear}` : ''].filter(Boolean).join(' • ');
    const department = escapeHtml(departmentRaw || '-');
    const selectedIdea = escapeHtml(info.selectedTheme || info.selectedIdea || '');
    const members = Array.isArray(info.members) ? info.members : [];
    const totalMembers = info.teamSize || (1 + members.length);
    const submittedAt = escapeHtml(formatDateTimeIST(info.createdAt));
    const adminBaseUrl = escapeHtml((process.env.ADMIN_PANEL_URL || 'http://localhost:9200').replace(/\/$/, ''));
    const adminHackUrl = `${adminBaseUrl}/hackathon`;

    const allRows = [
        {
            role: 'Team Leader',
            name: leaderName,
            contactOrRoll: leaderRollNo ? `${leaderEmail} • Roll: ${leaderRollNo}` : leaderEmail,
            skills: info.leaderMobile ? `Mobile: ${leaderMobile}` : 'Lead'
        }
    ].concat(members.map((m, idx) => {
        const contactOrRoll = m.college || m.email || (m.rollNo ? `Roll: ${m.rollNo}` : '-');
        const branchYear = [m.branch, m.passingYear ? `(${m.passingYear})` : ''].filter(Boolean).join(' ');
        const skills = branchYear || m.skills || (m.rollNo ? `Roll: ${m.rollNo}` : '-');
        return {
            role: `Member ${idx + 2}`,
            name: escapeHtml(m.name || '-'),
            contactOrRoll: escapeHtml(contactOrRoll),
            skills: escapeHtml(skills)
        };
    }));

    const memberRowsHtml = allRows.map((row, idx) => {
        const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
        return `
          <tr style="background:${bg};">
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#0f172a;">${row.name} <span style="font-size:11px;font-weight:600;color:#1d4ed8;">(${row.role})</span></td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12.5px;color:#334155;">${row.contactOrRoll}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12.5px;color:#475569;">${row.skills}</td>
          </tr>`;
    }).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New HackInnovate Team Applied - ${teamName}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f7;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dbe2ee;box-shadow:0 10px 30px rgba(7,23,57,0.08);">
          ${renderBrandHeader(
              hasLogoCid,
              'NEW HACKINNOVATE APPLICATION',
              '#2563eb',
              `New Team Applied: ${teamName}`,
              `Team ID <strong style="color:#ffffff;">${teamId}</strong> &bull; Record Saved in Database &amp; Admin Panel`
          )}

          <tr>
            <td style="padding:26px 28px 24px;">
              <p style="margin:0 0 18px;font-size:14.5px;line-height:1.6;color:#334155;">
                Hello RID Tech Team, a new squad <strong>"${teamName}"</strong> led by <strong>${leaderName}</strong> has submitted the HackInnovate registration form. The complete application record is now available in your Admin Panel.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;border-collapse:separate;margin-bottom:20px;">
                <tr>
                  <td width="36%" style="padding:9px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12.5px;font-weight:700;color:#475569;">Team ID</td>
                  <td style="padding:9px 14px;background:#ffffff;border-bottom:1px solid #e2e8f0;font-size:13.5px;font-weight:800;color:#1d4ed8;">${teamId}</td>
                </tr>
                <tr>
                  <td style="padding:9px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12.5px;font-weight:700;color:#475569;">Team Name</td>
                  <td style="padding:9px 14px;background:#ffffff;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#0f172a;">${teamName}</td>
                </tr>
                <tr>
                  <td style="padding:9px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12.5px;font-weight:700;color:#475569;">Team Leader</td>
                  <td style="padding:9px 14px;background:#ffffff;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">${leaderName} (${leaderEmail})</td>
                </tr>
                <tr>
                  <td style="padding:9px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12.5px;font-weight:700;color:#475569;">Leader Mobile</td>
                  <td style="padding:9px 14px;background:#ffffff;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">${leaderMobile}</td>
                </tr>
                <tr>
                  <td style="padding:9px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12.5px;font-weight:700;color:#475569;">College / Dept</td>
                  <td style="padding:9px 14px;background:#ffffff;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">${institute} (${department})</td>
                </tr>
                ${selectedIdea ? `
                <tr>
                  <td style="padding:9px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12.5px;font-weight:700;color:#475569;">Selected Idea</td>
                  <td style="padding:9px 14px;background:#ffffff;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">${selectedIdea}</td>
                </tr>` : ''}
                <tr>
                  <td style="padding:9px 14px;background:#f8fafc;font-size:12.5px;font-weight:700;color:#475569;">Team Size &amp; Time</td>
                  <td style="padding:9px 14px;background:#ffffff;font-size:13px;color:#0f172a;">${totalMembers} Member(s) &bull; ${submittedAt}</td>
                </tr>
              </table>

              <div style="font-size:12.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;color:#071739;margin-bottom:8px;">
                Team Members (${allRows.length})
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;border-collapse:collapse;margin-bottom:22px;">
                <thead>
                  <tr style="background:#071739;color:#ffffff;">
                    <th align="left" style="padding:9px 12px;font-size:11.5px;text-transform:uppercase;">Member</th>
                    <th align="left" style="padding:9px 12px;font-size:11.5px;text-transform:uppercase;">Email / Roll</th>
                    <th align="left" style="padding:9px 12px;font-size:11.5px;text-transform:uppercase;">Details / Skills</th>
                  </tr>
                </thead>
                <tbody>
                  ${memberRowsHtml}
                </tbody>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center">
                    <a href="${adminHackUrl}" target="_blank" style="display:inline-block;background:#071739;color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:700;padding:12px 24px;border-radius:9px;">Open HackInnovate Records in Admin Panel &rarr;</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${renderBrandFooter('Company Alert Notification &bull; Synced automatically with MongoDB Atlas &amp; RID Tech Admin Panel.')}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendHackInnovateConfirmationEmail(payload) {
    if (!getTransporter() && !buildTransporterFromEnv('SMTP_FALLBACK')) {
        console.error('[HackEmail] SMTP credentials missing in .env');
        return { sent: false, leaderSent: false, companySent: false, reason: 'SMTP credentials not configured' };
    }

    const leaderRecipient = String(payload && payload.leaderEmail || '').trim();
    const companyRecipients = getCompanyRecipients();
    const logoAttachment = getLogoAttachment();
    const hasLogo = Boolean(logoAttachment);
    const attachments = hasLogo ? [logoAttachment] : [];

    const teamName = String(payload.teamName || 'Your Team').trim();
    const teamId = String(payload.teamId || '').trim();

    let leaderSent = false;
    let leaderMessageId = '';
    let leaderError = '';

    let companySent = false;
    let companyMessageId = '';
    let companyError = '';

    const tasks = [];

    if (leaderRecipient) {
        const leaderHtml = buildConfirmationHtml(payload, hasLogo);
        const leaderText = [
            'RID TECH PVT LTD - HackInnovate Form Submitted Successfully',
            '==============================================================',
            `Dear ${payload.leaderName || 'Team Leader'},`,
            '',
            `Your team "${teamName}" registration for HackInnovate is successful!`,
            `Official Team ID: ${teamId} (Status: Registration Successful)`,
            '',
            'Please save your Team ID for verification and check-in.',
            'Support: ridorg.in@gmail.com | +91-9202707903',
            'RRID TECH PRIVATE LIMITED, Bhopal (MP)'
        ].join('\n');

        tasks.push(
            sendWithFallback((fromAddr) => ({
                from: `"RID Tech Pvt. Ltd." <${fromAddr}>`,
                to: leaderRecipient,
                subject: `Registration Successful: ${teamName} (${teamId}) | ${String((payload.campaign && payload.campaign.title) || 'HackInnovate 2026')} - RID Tech`,
                text: leaderText,
                html: leaderHtml,
                attachments
            })).then((res) => {
                if (res.ok) {
                    leaderSent = true;
                    leaderMessageId = res.messageId || '';
                    console.log(`[HackEmail] Leader confirmation sent to ${leaderRecipient}${res.usedFallback ? ' (via fallback SMTP)' : ''} | messageId=${leaderMessageId}`);
                } else {
                    leaderError = res.error || 'Failed sending leader email';
                }
            })
        );
    }

    if (companyRecipients.length) {
        const companyHtml = buildCompanyAlertHtml(payload, hasLogo);
        const companyText = [
            'NEW HACKINNOVATE TEAM APPLICATION',
            `Team ID: ${teamId}`,
            `Team Name: ${teamName}`,
            `Team Leader: ${payload.leaderName || '-'} (${leaderRecipient || '-'}, ${payload.leaderMobile || '-'})`,
            `Institute / College: ${payload.institute || '-'}`,
            `Team Size: ${payload.teamSize || 1} Member(s)`,
            '',
            'Full record saved in Admin Panel -> HackInnovate Teams.'
        ].join('\n');

        tasks.push(
            sendWithFallback((fromAddr) => ({
                from: `"RID Tech HackInnovate Portal" <${fromAddr}>`,
                to: companyRecipients.join(', '),
                replyTo: leaderRecipient || fromAddr,
                subject: `[New Team Applied] ${teamName} (${teamId}) - HackInnovate Registration`,
                text: companyText,
                html: companyHtml,
                attachments
            })).then((res) => {
                if (res.ok) {
                    companySent = true;
                    companyMessageId = res.messageId || '';
                    console.log(`[HackEmail] Company notification sent to [${companyRecipients.join(', ')}]${res.usedFallback ? ' (via fallback SMTP)' : ''} | messageId=${companyMessageId}`);
                } else {
                    companyError = res.error || 'Failed sending company email';
                }
            })
        );
    }

    await Promise.all(tasks);

    return {
        sent: leaderSent,
        leaderSent,
        leaderMessageId,
        leaderError,
        companySent,
        companyMessageId,
        companyError,
        companyRecipients
    };
}

/**
 * 3) Official Event Invite & Participation Confirmed HTML (Sent when admin confirms a team).
 */
function buildEventInviteHtml(info, hasLogoCid) {
    const teamId = escapeHtml(info.teamId || 'HACK-REG');
    const teamName = escapeHtml(info.teamName || 'Your Team');
    const leaderName = escapeHtml(info.leaderName || 'Team Leader');
    const leaderEmail = escapeHtml(info.leaderEmail || '');
    const selectedTheme = escapeHtml(info.selectedTheme || info.selectedIdea || '');
    const teamSize = Number(info.teamSize || (1 + (Array.isArray(info.members) ? info.members.length : 0)));
    const eventTitle = escapeHtml((info.campaign && info.campaign.title) || 'HackInnovate 2026');
    const venue = escapeHtml((info.campaign && info.campaign.venue) || 'RID Tech Innovation Studio, Bhopal');
    const eventDate = escapeHtml((info.campaign && (info.campaign.eventDate || info.campaign.eventDateText)) || 'TBA — Coming Soon');
    const websiteUrl = escapeHtml((process.env.WEBSITE_URL || 'https://www.ridtech.in').replace(/\/$/, ''));
    const portalUrl = `${websiteUrl}/hackathon`;
    const whatsappUrl = escapeHtml((info.campaign && info.campaign.whatsappGroupUrl) || 'https://wa.me/919202707903');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Official Event Invite - ${eventTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f7;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dbe2ee;box-shadow:0 10px 30px rgba(7,23,57,0.08);">
          ${renderBrandHeader(
              hasLogoCid,
              '&#127881; Official Event Invite',
              '#10b981',
              `You're Invited! ${eventTitle}`,
              'Participation Confirmed by <strong style="color:#ffffff;">RID Tech Pvt. Ltd.</strong> (Research to Reality)'
          )}

          <tr>
            <td style="padding:28px 28px 24px;">
              <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#1e293b;">
                Dear <strong>${leaderName}</strong>,
              </p>
              <p style="margin:0 0 20px;font-size:14.5px;line-height:1.65;color:#334155;">
                Congratulations! Your team <strong>"${teamName}"</strong> has been officially <strong>confirmed</strong> for <strong>${eventTitle}</strong>. Your participation is successful — please treat this email as your official <strong>Event Invitation</strong> and bring your Team ID below for venue check-in.
              </p>

              <!-- Official Team ID & Confirmed Status Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#ecfdf5;border:1.5px solid #86efac;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="vertical-align:middle;">
                          <div style="font-size:11px;font-weight:800;letter-spacing:0.9px;text-transform:uppercase;color:#166534;">Official Event Pass / Team ID</div>
                          <div style="margin-top:4px;font-size:22px;font-weight:800;color:#064e3b;font-family:'Courier New',Courier,monospace;letter-spacing:0.6px;">${teamId}</div>
                        </td>
                        <td align="right" style="vertical-align:middle;">
                          <span style="display:inline-block;background:#16a34a;color:#ffffff;font-size:12px;font-weight:700;padding:6px 12px;border-radius:8px;">
                            Status: Participation Confirmed
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Invitation Details -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <div style="font-size:13px;font-weight:800;color:#071739;margin-bottom:10px;">Your Official Event Invitation Details</div>
                    <p style="margin:0 0 6px;font-size:13px;line-height:1.55;color:#334155;"><strong>Team:</strong> ${teamName} (${teamSize} ${teamSize === 1 ? 'Member' : 'Members'})</p>
                    ${selectedTheme ? `<p style="margin:0 0 6px;font-size:13px;line-height:1.55;color:#334155;"><strong>Selected Theme:</strong> ${selectedTheme}</p>` : ''}
                    <p style="margin:0 0 6px;font-size:13px;line-height:1.55;color:#334155;"><strong>Event Date:</strong> ${eventDate}</p>
                    <p style="margin:0 0 8px;font-size:13px;line-height:1.55;color:#334155;"><strong>Venue:</strong> ${venue}</p>
                    <p style="margin:0;font-size:12.5px;line-height:1.55;color:#475569;">Please carry valid College ID cards for all team members and join the participant WhatsApp group for live schedule &amp; reporting updates.</p>
                  </td>
                </tr>
              </table>

              <!-- Action Buttons -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" style="padding:2px 0 4px;">
                    <a href="${portalUrl}" target="_blank" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:700;padding:12px 22px;border-radius:9px;margin:4px;">View Event Details &rarr;</a>
                    <a href="${whatsappUrl}" target="_blank" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:700;padding:12px 22px;border-radius:9px;margin:4px;">Join Participant Group</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${renderBrandFooter(`Official Event Invitation sent to Team Leader <strong>${leaderEmail}</strong> upon confirmation by RID Tech Admin.`)}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendHackathonInviteEmail(payload) {
    if (!getTransporter() && !buildTransporterFromEnv('SMTP_FALLBACK')) {
        console.warn('[HackEmail] SMTP credentials missing; skipping event invite email.');
        return { sent: false, reason: 'smtp_not_configured' };
    }

    const logoAttachment = getLogoAttachment();
    const attachments = logoAttachment ? [logoAttachment] : [];
    const hasLogo = Boolean(logoAttachment);

    const leaderRecipient = String(payload.leaderEmail || '').trim();
    if (!leaderRecipient) {
        return { sent: false, reason: 'missing_leader_email' };
    }

    const teamName = String(payload.teamName || 'Your Team').trim();
    const teamId = String(payload.teamId || '').trim();
    const eventTitle = String((payload.campaign && payload.campaign.title) || 'HackInnovate 2026').trim();

    const inviteHtml = buildEventInviteHtml(payload, hasLogo);
    const inviteText = [
        `RID TECH PVT LTD - Official Event Invite (${eventTitle})`,
        '==============================================================',
        `Dear ${payload.leaderName || 'Team Leader'},`,
        '',
        `Congratulations! Your team "${teamName}" is officially CONFIRMED for ${eventTitle}.`,
        `Official Team ID: ${teamId} (Status: Participation Confirmed)`,
        payload.selectedTheme ? `Selected Theme: ${payload.selectedTheme}` : '',
        `Event Date: ${(payload.campaign && payload.campaign.eventDate) || 'TBA'}`,
        `Venue: ${(payload.campaign && payload.campaign.venue) || 'RID Tech, Bhopal'}`,
        '',
        'Please carry your College ID cards and present your Team ID at check-in.',
        'Support: ridorg.in@gmail.com | +91-9202707903',
        'RRID TECH PRIVATE LIMITED, Bhopal (MP)'
    ].filter(Boolean).join('\n');

    const res = await sendWithFallback((fromAddr) => ({
        from: `"RID Tech Pvt. Ltd." <${fromAddr}>`,
        to: leaderRecipient,
        subject: `Official Event Invite & Participation Confirmed: ${teamName} (${teamId}) | ${eventTitle}`,
        text: inviteText,
        html: inviteHtml,
        attachments
    }));
    if (res.ok) {
        console.log(`[HackEmail] Event invite sent to ${leaderRecipient}${res.usedFallback ? ' (via fallback SMTP)' : ''} | messageId=${res.messageId}`);
        return { sent: true, messageId: res.messageId };
    }
    return { sent: false, error: res.error };
}

module.exports = {
    sendHackInnovateConfirmationEmail,
    sendHackathonInviteEmail,
    buildConfirmationHtml,
    buildEventInviteHtml,
    buildCompanyAlertHtml
};
