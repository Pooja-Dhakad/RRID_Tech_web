/**
 * controllers/hackathonController.js
 * Public Hackathon campaign, team registration, and secure admin management.
 */

const crypto = require('crypto');
const siteModel = require('../models/siteModel');
const hackathonModel = require('../models/hackathonModel');
const cmsStore = require('../models/cmsStore');
const { sendHackInnovateConfirmationEmail, sendHackathonInviteEmail } = require('../utils/hackEmailService');

const COOKIE_NAME = 'rid_hack_admin';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

// Lightweight in-memory sliding-window rate limiter
function createRateLimiter(maxHits, windowMs, message) {
    const hits = new Map();
    return (req, res, next) => {
        const ip = (req.ip || req.headers['x-forwarded-for'] || 'unknown').toString().split(',')[0].trim();
        const now = Date.now();
        const recent = (hits.get(ip) || []).filter(ts => now - ts < windowMs);
        if (recent.length >= maxHits) {
            return res.status(429).json({
                success: false,
                message: message || 'Too many requests. Please wait a few minutes and try again.'
            });
        }
        recent.push(now);
        hits.set(ip, recent);
        if (hits.size > 2000) {
            for (const [k, list] of hits.entries()) {
                if (list.every(ts => now - ts >= windowMs)) hits.delete(k);
            }
        }
        next();
    };
}

const registerLimiter = createRateLimiter(
    10,
    10 * 60 * 1000,
    'Too many registration attempts from this network. Please wait a few minutes.'
);

const loginLimiter = createRateLimiter(
    8,
    15 * 60 * 1000,
    'Too many login attempts. Please try again in 15 minutes.'
);

function getSessionSecret() {
    return (process.env.SESSION_SECRET || process.env.JWT_SECRET || 'rid-hackathon-fallback-secret-change-me').trim();
}

function safeEqual(a, b) {
    const bufA = Buffer.from(String(a || ''), 'utf8');
    const bufB = Buffer.from(String(b || ''), 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function parseCookies(req) {
    const raw = req.headers.cookie || '';
    const out = {};
    raw.split(';').forEach(part => {
        const idx = part.indexOf('=');
        if (idx > 0) {
            const key = part.slice(0, idx).trim();
            const val = decodeURIComponent(part.slice(idx + 1).trim());
            out[key] = val;
        }
    });
    return out;
}

function createAdminToken(email) {
    const payload = Buffer.from(JSON.stringify({
        email,
        exp: Date.now() + SESSION_TTL_MS
    })).toString('base64url');
    const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
    return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
    if (!safeEqual(sig, expectedSig)) return null;
    try {
        const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (!parsed || !parsed.exp || Date.now() > parsed.exp) return null;
        return parsed;
    } catch (e) {
        return null;
    }
}

function requireAdminPage(req, res, next) {
    const cookies = parseCookies(req);
    const session = verifyAdminToken(cookies[COOKIE_NAME]);
    if (!session) {
        return res.redirect('/hackathon/admin/login');
    }
    req.adminUser = session;
    next();
}

function requireAdminApi(req, res, next) {
    const cookies = parseCookies(req);
    const session = verifyAdminToken(cookies[COOKIE_NAME]);
    if (!session) {
        return res.status(401).json({ success: false, message: 'Admin authentication required.' });
    }
    req.adminUser = session;
    next();
}

function escapeCsvCell(val) {
    let s = String(val == null ? '' : val).replace(/\r?\n/g, ' ');
    if (/^[=+\-@\t\r]/.test(s)) {
        s = "'" + s;
    }
    return '"' + s.replace(/"/g, '""') + '"';
}

function logAdminAction(adminEmail, action, details) {
    console.info(`[HackathonAdmin] ${new Date().toISOString()} | ${adminEmail} | ${action} | ${details || ''}`);
}

const hackathonController = {
    registerLimiter,
    loginLimiter,
    requireAdminPage,
    requireAdminApi,

    // Public Hackathon Page
    renderHackathon: async (req, res) => {
        try {
            const careersData = await cmsStore.getSection('careers');
            if (careersData && careersData.visibility && careersData.visibility.hackInnovates === false) {
                return res.status(404).render('404', {
                    page: 'careers',
                    pageTitle: 'HackInnovate Unavailable | RID Tech',
                    site: siteModel,
                    path: req.originalUrl
                });
            }
            const campaign = await hackathonModel.getPublicCampaign();
            res.render('hackathon', {
                page: 'hackathon',
                pageTitle: `${campaign.title} | ${campaign.tagline} - RID Tech`,
                site: siteModel,
                campaign,
                sections: hackathonModel.STATIC_SECTIONS
            });
        } catch (err) {
            console.error('Error rendering /hackathon:', err.message);
            res.status(500).render('404', {
                page: '404',
                pageTitle: 'Temporarily Unavailable | RID Tech',
                site: siteModel,
                path: req.originalUrl
            });
        }
    },

    // Public Campaign JSON API (never exposes draft problem statement)
    getPublicCampaignApi: async (req, res) => {
        try {
            const campaign = await hackathonModel.getPublicCampaign();
            res.json({ success: true, campaign });
        } catch (err) {
            console.error('Error fetching public campaign:', err.message);
            res.status(500).json({ success: false, message: 'Unable to load campaign details.' });
        }
    },

    // Team Registration API
    registerTeamApi: async (req, res) => {
        try {
            const result = await hackathonModel.createRegistration(req.body || {});
            if (!result.ok) {
                return res.status(result.status || 400).json({
                    success: false,
                    message: result.message
                });
            }
            let mailResult = { sent: false };
            try {
                const campaign = await hackathonModel.getPublicCampaign();
                mailResult = await sendHackInnovateConfirmationEmail({
                    ...result.registration,
                    campaign
                });
            } catch (mailErr) {
                console.warn('Hackathon confirmation email warning:', mailErr.message);
            }
            return res.status(201).json({
                success: true,
                message: mailResult.leaderSent
                    ? `Team "${result.registration.teamName}" registered successfully! A confirmation email has been sent to ${result.registration.leaderEmail}.`
                    : `Team "${result.registration.teamName}" registered successfully!`,
                emailSent: Boolean(mailResult.leaderSent),
                companyEmailSent: Boolean(mailResult.companySent),
                emailError: mailResult.leaderError || mailResult.companyError || mailResult.reason || '',
                registration: result.registration
            });
        } catch (err) {
            console.error('Error registering hackathon team:', err.message);
            return res.status(500).json({
                success: false,
                message: 'Server error while saving registration. Please try again.'
            });
        }
    },

    // Internal API called by ridadmin when a team is confirmed
    sendInviteInternalApi: async (req, res) => {
        try {
            const expectedKey = String(process.env.CMS_SYNC_KEY || 'ridtech-cms-sync-2026').trim();
            const providedKey = String(req.headers['x-cms-sync-key'] || '').trim();
            if (!expectedKey || !providedKey || !safeEqual(providedKey, expectedKey)) {
                return res.status(403).json({ success: false, message: 'Forbidden' });
            }

            const registration = req.body?.registration;
            if (!registration || !registration.leaderEmail) {
                return res.status(400).json({ success: false, message: 'Registration payload with leaderEmail is required.' });
            }

            const campaign = req.body?.campaign || await hackathonModel.getPublicCampaign();
            const result = await sendHackathonInviteEmail({ ...registration, campaign });
            return res.json({ success: Boolean(result.sent), ...result });
        } catch (err) {
            console.error('Error sending hackathon event invite:', err.message);
            return res.status(500).json({ success: false, message: err.message });
        }
    },

    // Admin Login Page
    renderAdminLogin: (req, res) => {
        const cookies = parseCookies(req);
        if (verifyAdminToken(cookies[COOKIE_NAME])) {
            return res.redirect('/hackathon/admin');
        }
        res.render('hackathon-admin-login', {
            page: 'hackathon-admin',
            pageTitle: 'Hackathon Admin Login | RID Tech',
            site: siteModel,
            error: null
        });
    },

    // Admin Login POST
    handleAdminLogin: (req, res) => {
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const expectedEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
        const expectedPassword = String(process.env.ADMIN_PASSWORD || '');

        if (!expectedEmail || !expectedPassword) {
            return res.status(500).render('hackathon-admin-login', {
                page: 'hackathon-admin',
                pageTitle: 'Hackathon Admin Login | RID Tech',
                site: siteModel,
                error: 'Admin credentials are not configured on the server.'
            });
        }

        if (!safeEqual(email, expectedEmail) || !safeEqual(password, expectedPassword)) {
            return res.status(401).render('hackathon-admin-login', {
                page: 'hackathon-admin',
                pageTitle: 'Hackathon Admin Login | RID Tech',
                site: siteModel,
                error: 'Invalid admin email or password.'
            });
        }

        const token = createAdminToken(expectedEmail);
        const isProd = process.env.NODE_ENV === 'production';
        res.cookie(COOKIE_NAME, token, {
            httpOnly: true,
            sameSite: 'lax',
            secure: isProd,
            maxAge: SESSION_TTL_MS,
            path: '/'
        });
        logAdminAction(expectedEmail, 'LOGIN', 'Admin signed in');
        return res.redirect('/hackathon/admin');
    },

    // Admin Logout
    handleAdminLogout: (req, res) => {
        res.clearCookie(COOKIE_NAME, { path: '/' });
        return res.redirect('/hackathon/admin/login');
    },

    // Admin Dashboard Page
    renderAdminDashboard: async (req, res) => {
        try {
            const [campaign, registrations] = await Promise.all([
                hackathonModel.getAdminCampaign(),
                hackathonModel.listRegistrations()
            ]);
            const activeTeams = registrations.filter(r => r.registrationStatus !== 'cancelled');
            const totalParticipants = activeTeams.reduce((sum, r) => sum + (Number(r.teamSize) || 0), 0);

            res.render('hackathon-admin', {
                page: 'hackathon-admin',
                pageTitle: 'Hackathon Admin Panel | RID Tech',
                site: siteModel,
                adminEmail: req.adminUser.email,
                campaign,
                registrations,
                stats: {
                    totalTeams: registrations.length,
                    activeTeams: activeTeams.length,
                    totalParticipants,
                    registrationStatus: campaign.registrationStatus
                }
            });
        } catch (err) {
            console.error('Error rendering hackathon admin:', err.message);
            res.status(500).send('Unable to load hackathon admin panel.');
        }
    },

    // Admin: List / Filter Registrations API
    getAdminRegistrationsApi: async (req, res) => {
        try {
            const search = String(req.query.q || '').trim().toLowerCase();
            const college = String(req.query.college || '').trim().toLowerCase();
            let list = await hackathonModel.listRegistrations();

            if (search) {
                list = list.filter(r =>
                    (r.teamId || '').toLowerCase().includes(search) ||
                    (r.teamName || '').toLowerCase().includes(search) ||
                    (r.leaderName || '').toLowerCase().includes(search)
                );
            }
            if (college) {
                list = list.filter(r => (r.institute || '').toLowerCase() === college);
            }

            res.json({ success: true, count: list.length, registrations: list });
        } catch (err) {
            console.error('Admin registrations fetch error:', err.message);
            res.status(500).json({ success: false, message: 'Unable to fetch registrations.' });
        }
    },

    // Admin: Export CSV
    exportRegistrationsCsv: async (req, res) => {
        try {
            const list = await hackathonModel.listRegistrations();
            const headers = [
                'Team ID', 'Team Name', 'Selected Theme', 'Status', 'Team Size',
                'Leader Name', 'Leader Email', 'Leader Mobile',
                'College / Institute', 'Branch', 'Passing Year', 'Additional Members', 'Registered At'
            ];
            const rows = [headers.map(escapeCsvCell).join(',')];

            for (const r of list) {
                const membersText = (r.members || [])
                    .map(m => m.college
                        ? `${m.name} (${m.college} · ${m.branch} · ${m.passingYear})`
                        : `${m.name} (${m.email || ''}${m.skills ? ' - ' + m.skills : ''})`
                    )
                    .join(' | ');
                rows.push([
                    r.teamId,
                    r.teamName,
                    r.selectedTheme || '',
                    r.registrationStatus,
                    r.teamSize,
                    r.leaderName,
                    r.leaderEmail,
                    r.leaderMobile,
                    r.institute,
                    r.department,
                    r.passingYear || '',
                    membersText,
                    r.createdAt || ''
                ].map(escapeCsvCell).join(','));
            }

            logAdminAction(req.adminUser.email, 'EXPORT_CSV', `Exported ${list.length} registrations`);
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename="hackathon-registrations.csv"');
            res.send(rows.join('\r\n'));
        } catch (err) {
            console.error('CSV export error:', err.message);
            res.status(500).json({ success: false, message: 'Unable to export registrations.' });
        }
    },

    // Admin: Update Registration Status
    updateRegistrationStatusApi: async (req, res) => {
        try {
            const teamId = req.params.teamId;
            const status = String(req.body.status || '').trim();
            const result = await hackathonModel.updateRegistrationStatus(teamId, status);
            if (!result.ok) {
                return res.status(result.status || 400).json({ success: false, message: result.message });
            }
            logAdminAction(req.adminUser.email, 'UPDATE_TEAM_STATUS', `${teamId} -> ${status}`);
            return res.json({ success: true, registration: result.registration });
        } catch (err) {
            console.error('Error updating registration status:', err.message);
            return res.status(500).json({ success: false, message: 'Unable to update registration status.' });
        }
    },

    // Admin: Update Campaign, Problem Statement, Mentors, Winners
    updateCampaignApi: async (req, res) => {
        try {
            const updated = await hackathonModel.updateCampaign(req.body || {});
            logAdminAction(
                req.adminUser.email,
                'UPDATE_CAMPAIGN',
                `regStatus=${updated.registrationStatus}, problemPublished=${updated.problemStatementPublished}, winnersPublished=${updated.winnersPublished}`
            );
            return res.json({ success: true, campaign: updated });
        } catch (err) {
            console.error('Error updating campaign:', err.message);
            return res.status(500).json({ success: false, message: 'Unable to update campaign settings.' });
        }
    }
};

module.exports = hackathonController;
