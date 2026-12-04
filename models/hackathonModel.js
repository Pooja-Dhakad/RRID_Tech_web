/**
 * models/hackathonModel.js
 * Hackathon campaign & registration data store with MongoDB Atlas + JSON file fallback.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const HackathonCampaign = require('./HackathonCampaign');
const HackathonRegistration = require('./HackathonRegistration');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CAMPAIGN_FILE = path.join(DATA_DIR, 'hackathon_campaign.json');
const REGISTRATIONS_FILE = path.join(DATA_DIR, 'hackathon_registrations.json');

const DEFAULT_CAMPAIGN = {
    slug: 'default',
    title: 'RID Tech HackInnovate 2026',
    tagline: 'RESEARCH. INNOVATE. DISCOVERY.',
    description: 'An intensive 4–5 hour offline on-campus hackathon where student teams collaborate with industry mentors to build working prototypes for real-world challenges revealed live at the institute.',
    theme: 'Applied Software Engineering, Smart Campus & Practical AI',
    eventDate: 'TBA — Coming Soon',
    venue: 'RID Tech, Indrapuri',
    whatsappGroupUrl: 'https://chat.whatsapp.com/JHKKSBqQY4tIRcLWHV30SS?s=sh&p=a&iam=2',
    contactAddress: 'RID Tech, Indrapuri, 51 Indrapuri, Sector C. Jubali Gate, Near Croma, Bhel, Bhopal, Huzur, Madhya Pradesh, India, (402022)',
    contactMapUrl: 'https://maps.google.com/?q=RID+Tech+Indrapuri,Bhopal,MP',
    contactPhone: '+91- 9202707903',
    contactEmail: 'ridorg.in@gmail.com',
    registrationDeadline: 'Open Until Slots Fill',
    registrationStatus: 'open',
    minTeamSize: 1,
    maxTeamSize: 3,
    duration: '4–5 Hours',
    entryFee: 'Free Entry',
    prizePool: '₹5,000 + Trophies',
    themes: [
        'Artificial Intelligence (AI & GenAI)',
        'Blockchain & Web3',
        'Cybersecurity & Ethical Hacking',
        'Machine Learning & Deep Learning',
        'Cloud Computing & DevOps',
        'FinTech & Digital Payments'
    ],
    prizes: [
        { rank: 'First Prize', reward: '₹2,500 + Trophy' },
        { rank: 'Second Prize', reward: '₹1,500 + Trophy' },
        { rank: 'Third Prize', reward: '₹1,000 + Trophy' }
    ],
    mentors: [],
    guidelines: [
        'Team size must be between 1 and 3 members (including the team leader).',
        'Physical participation at the institute venue is mandatory.',
        'Only the broad theme is announced beforehand; the actual problem statement is revealed live on event day.',
        'Teams must complete their prototype within the allotted 4–5 hour build window.',
        'Mentors provide guidance and architectural feedback only—they do not write code or build projects for teams.',
        'Judges’ evaluation and decisions are final.'
    ],
    problemStatement: '',
    problemStatementPublished: false,
    winnersPublished: false,
    winners: {
        first: { teamId: '', teamName: '', remark: '' },
        second: { teamId: '', teamName: '', remark: '' },
        third: { teamId: '', teamName: '', remark: '' }
    }
};

const STATIC_SECTIONS = {
    timeline: [
        { step: '01', title: 'Team Registration', desc: 'Team leader registers the 1–3 member squad online.' },
        { step: '02', title: 'Event Check-in', desc: 'On-campus verification and workspace allotment at the institute.' },
        { step: '03', title: 'Live Problem Statement Reveal', desc: 'The actual challenge statement is unveiled live at the venue.' },
        { step: '04', title: 'Ideation and Development', desc: 'Teams brainstorm and build working prototypes within 4–5 hours.' },
        { step: '05', title: 'Mentor Guidance', desc: 'Mentors review architecture, unblock hurdles, and refine scope.' },
        { step: '06', title: 'Project Demonstration', desc: 'Teams pitch and demo their live working solutions to judges.' },
        { step: '07', title: 'Project Evaluation', desc: 'Judges score each team across the 100-mark evaluation rubric.' },
        { step: '08', title: 'Winner Announcement', desc: 'Top 3 teams win cash prizes, trophies, and internship opportunities.' }
    ],
    evaluation: [
        { criterion: 'Innovation and Creativity', marks: 20 },
        { criterion: 'Problem Understanding', marks: 20 },
        { criterion: 'Technical Implementation', marks: 25 },
        { criterion: 'Working Prototype', marks: 20 },
        { criterion: 'Presentation', marks: 15 }
    ],
    benefits: [
        'Participation certificates for all attending members',
        'Tea and refreshments during the build hours',
        'Free internship opportunities for selected participants'
    ],
    faqs: [
        { q: 'What is the required team size?', a: 'Each team must have a minimum of 1 and a maximum of 3 members, including the team leader.' },
        { q: 'Is online or remote participation allowed?', a: 'No. This is an offline, on-campus hackathon. Physical presence at the institute is required.' },
        { q: 'When will the problem statement be announced?', a: 'Only the broad theme is shared before the event. The actual problem statement will be revealed live at the event.' },
        { q: 'How long do teams get to build?', a: 'Teams have 4–5 hours to ideate, build a working prototype, and prepare for demonstration.' },
        { q: 'What role do mentors play?', a: 'Mentors guide teams on architecture, debugging, and presentation, but do not build projects for participants.' },
        { q: 'What do participants need to bring?', a: 'Bring your own laptop, charger, and creativity! Workspace, mentor guidance, tea & refreshments will be provided on campus.' },
        { q: 'Is using AI tools allowed?', a: 'Yes! Using AI tools and coding assistants is allowed for ideation, coding, and debugging, provided your team understands and can explain the complete solution.' },
        { q: 'How are winners decided?', a: 'Judges evaluate prototypes out of 100 marks across innovation, problem understanding, implementation, working prototype, and presentation. Judges’ decisions are final.' }
    ]
};

function isDbReady() {
    return mongoose.connection && mongoose.connection.readyState === 1;
}

function ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

function readJsonFile(filePath, fallback) {
    try {
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
    } catch (e) {
        console.warn('Hackathon JSON read fallback:', e.message);
    }
    return fallback;
}

function writeJsonFile(filePath, data) {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function cleanText(val, maxLen = 200) {
    if (typeof val !== 'string') return '';
    return val
        .replace(/[\u0000-\u001F\u007F]/g, ' ')
        .replace(/[<>]/g, '')
        .trim()
        .slice(0, maxLen);
}

function normalizeMobile(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
    return digits;
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidMobile(mobile) {
    return /^[6-9]\d{9}$/.test(mobile);
}

async function getCampaignDoc() {
    if (isDbReady()) {
        let doc = await HackathonCampaign.findOne({ slug: 'default' }).lean();
        if (!doc) {
            const created = await HackathonCampaign.create(DEFAULT_CAMPAIGN);
            doc = created.toObject();
        }
        return { ...DEFAULT_CAMPAIGN, ...doc };
    }
    const stored = readJsonFile(CAMPAIGN_FILE, null);
    if (!stored) {
        writeJsonFile(CAMPAIGN_FILE, DEFAULT_CAMPAIGN);
        return { ...DEFAULT_CAMPAIGN };
    }
    return { ...DEFAULT_CAMPAIGN, ...stored };
}

function toPublicCampaign(doc) {
    const published = Boolean(doc.problemStatementPublished);
    const winnersPublished = Boolean(doc.winnersPublished);
    return {
        title: String(doc.title || DEFAULT_CAMPAIGN.title).replace(/HackInnovates/g, 'HackInnovate'),
        tagline: doc.tagline,
        description: doc.description,
        theme: doc.theme,
        eventDate: doc.eventDate,
        venue: (!doc.venue || /Main Auditorium|Innovation Lab|Main Lab/i.test(doc.venue)) ? 'RID Tech, Indrapuri' : doc.venue,
        whatsappGroupUrl: (!doc.whatsappGroupUrl || doc.whatsappGroupUrl.includes('wa.me/918240740018')) ? DEFAULT_CAMPAIGN.whatsappGroupUrl : doc.whatsappGroupUrl,
        contactAddress: doc.contactAddress || DEFAULT_CAMPAIGN.contactAddress,
        contactMapUrl: doc.contactMapUrl || DEFAULT_CAMPAIGN.contactMapUrl,
        contactPhone: doc.contactPhone || DEFAULT_CAMPAIGN.contactPhone,
        contactEmail: doc.contactEmail || DEFAULT_CAMPAIGN.contactEmail,
        registrationDeadline: doc.registrationDeadline,
        registrationStatus: doc.registrationStatus,
        minTeamSize: Math.min(3, Math.max(1, Number(doc.minTeamSize) || 1)),
        maxTeamSize: Math.min(3, Math.max(1, Number(doc.maxTeamSize) || 3)),
        duration: doc.duration || '4–5 Hours',
        entryFee: doc.entryFee || 'Free Entry',
        prizePool: doc.prizePool || '₹5,000 + Trophies',
        themes: Array.isArray(doc.themes) && doc.themes.length ? doc.themes : DEFAULT_CAMPAIGN.themes,
        prizes: Array.isArray(doc.prizes) && doc.prizes.length ? doc.prizes : DEFAULT_CAMPAIGN.prizes,
        faqs: Array.isArray(doc.faqs) && doc.faqs.length ? doc.faqs : STATIC_SECTIONS.faqs,
        mentors: Array.isArray(doc.mentors) ? doc.mentors : [],
        guidelines: Array.isArray(doc.guidelines) && doc.guidelines.length ? doc.guidelines : DEFAULT_CAMPAIGN.guidelines,
        problemStatementPublished: published,
        problemStatement: published ? (doc.problemStatement || '') : null,
        problemPlaceholder: 'The Problem Statement Will Be Revealed Live at the Event.',
        winnersPublished: winnersPublished,
        winners: winnersPublished ? (doc.winners || DEFAULT_CAMPAIGN.winners) : null
    };
}

async function getPublicCampaign() {
    const doc = await getCampaignDoc();
    return toPublicCampaign(doc);
}

async function getAdminCampaign() {
    const doc = await getCampaignDoc();
    return {
        title: String(doc.title || DEFAULT_CAMPAIGN.title).replace(/HackInnovates/g, 'HackInnovate'),
        tagline: doc.tagline,
        description: doc.description,
        theme: doc.theme,
        eventDate: doc.eventDate,
        venue: (!doc.venue || /Main Auditorium|Innovation Lab|Main Lab/i.test(doc.venue)) ? 'RID Tech, Indrapuri' : doc.venue,
        whatsappGroupUrl: (!doc.whatsappGroupUrl || doc.whatsappGroupUrl.includes('wa.me/918240740018')) ? DEFAULT_CAMPAIGN.whatsappGroupUrl : doc.whatsappGroupUrl,
        contactAddress: doc.contactAddress || DEFAULT_CAMPAIGN.contactAddress,
        contactMapUrl: doc.contactMapUrl || DEFAULT_CAMPAIGN.contactMapUrl,
        contactPhone: doc.contactPhone || DEFAULT_CAMPAIGN.contactPhone,
        contactEmail: doc.contactEmail || DEFAULT_CAMPAIGN.contactEmail,
        registrationDeadline: doc.registrationDeadline,
        registrationStatus: doc.registrationStatus,
        minTeamSize: Math.min(3, Math.max(1, Number(doc.minTeamSize) || 1)),
        maxTeamSize: Math.min(3, Math.max(1, Number(doc.maxTeamSize) || 3)),
        duration: doc.duration || '4–5 Hours',
        entryFee: doc.entryFee || 'Free Entry',
        prizePool: doc.prizePool || '₹5,000 + Trophies',
        themes: Array.isArray(doc.themes) && doc.themes.length ? doc.themes : DEFAULT_CAMPAIGN.themes,
        prizes: Array.isArray(doc.prizes) && doc.prizes.length ? doc.prizes : DEFAULT_CAMPAIGN.prizes,
        faqs: Array.isArray(doc.faqs) && doc.faqs.length ? doc.faqs : STATIC_SECTIONS.faqs,
        mentors: Array.isArray(doc.mentors) ? doc.mentors : [],
        guidelines: Array.isArray(doc.guidelines) && doc.guidelines.length ? doc.guidelines : DEFAULT_CAMPAIGN.guidelines,
        problemStatement: doc.problemStatement || '',
        problemStatementPublished: Boolean(doc.problemStatementPublished),
        winnersPublished: Boolean(doc.winnersPublished),
        winners: doc.winners || DEFAULT_CAMPAIGN.winners,
        updatedAt: doc.updatedAt || null
    };
}

async function updateCampaign(payload) {
    const current = await getCampaignDoc();
    const next = {
        slug: 'default',
        title: cleanText(payload.title, 120) || current.title,
        tagline: cleanText(payload.tagline, 80) || current.tagline,
        description: cleanText(payload.description, 800) || current.description,
        theme: cleanText(payload.theme, 180) || current.theme,
        eventDate: cleanText(payload.eventDate, 80) || current.eventDate,
        venue: cleanText(payload.venue, 160) || current.venue,
        registrationDeadline: cleanText(payload.registrationDeadline, 80) || current.registrationDeadline,
        registrationStatus: payload.registrationStatus === 'closed' ? 'closed' : (payload.registrationStatus === 'open' ? 'open' : current.registrationStatus),
        minTeamSize: Math.min(3, Math.max(1, Number(payload.minTeamSize) || current.minTeamSize || 1)),
        maxTeamSize: Math.min(3, Math.max(1, Number(payload.maxTeamSize) || current.maxTeamSize || 3)),
        duration: cleanText(payload.duration, 40) || current.duration,
        entryFee: cleanText(payload.entryFee, 40) || current.entryFee || 'Free Entry',
        whatsappGroupUrl: cleanText(payload.whatsappGroupUrl, 300) || current.whatsappGroupUrl || DEFAULT_CAMPAIGN.whatsappGroupUrl,
        contactAddress: cleanText(payload.contactAddress, 300) || current.contactAddress || DEFAULT_CAMPAIGN.contactAddress,
        contactMapUrl: cleanText(payload.contactMapUrl, 400) || current.contactMapUrl || DEFAULT_CAMPAIGN.contactMapUrl,
        contactPhone: cleanText(payload.contactPhone, 40) || current.contactPhone || DEFAULT_CAMPAIGN.contactPhone,
        contactEmail: cleanText(payload.contactEmail, 120) || current.contactEmail || DEFAULT_CAMPAIGN.contactEmail,
        prizePool: cleanText(payload.prizePool, 60) || current.prizePool,
        themes: Array.isArray(payload.themes) && payload.themes.length
            ? payload.themes.slice(0, 15).map(t => cleanText(t, 100)).filter(Boolean)
            : (Array.isArray(current.themes) && current.themes.length ? current.themes : DEFAULT_CAMPAIGN.themes),
        prizes: Array.isArray(payload.prizes) && payload.prizes.length
            ? payload.prizes.slice(0, 5).map(p => ({
                rank: cleanText(p.rank, 40),
                reward: cleanText(p.reward, 60)
            })).filter(p => p.rank && p.reward)
            : current.prizes,
        faqs: Array.isArray(payload.faqs) && payload.faqs.length
            ? payload.faqs.slice(0, 20).map(f => ({
                q: cleanText(f.q, 200),
                a: cleanText(f.a, 600)
            })).filter(f => f.q && f.a)
            : (Array.isArray(current.faqs) && current.faqs.length ? current.faqs : STATIC_SECTIONS.faqs),
        mentors: Array.isArray(payload.mentors)
            ? payload.mentors.slice(0, 20).map(m => ({
                name: cleanText(m.name, 80),
                role: cleanText(m.role, 80),
                expertise: cleanText(m.expertise, 120)
            })).filter(m => m.name)
            : current.mentors,
        guidelines: Array.isArray(payload.guidelines)
            ? payload.guidelines.slice(0, 15).map(g => cleanText(g, 240)).filter(Boolean)
            : current.guidelines,
        problemStatement: typeof payload.problemStatement === 'string'
            ? cleanText(payload.problemStatement, 4000)
            : current.problemStatement,
        problemStatementPublished: typeof payload.problemStatementPublished === 'boolean'
            ? payload.problemStatementPublished
            : current.problemStatementPublished,
        winnersPublished: typeof payload.winnersPublished === 'boolean'
            ? payload.winnersPublished
            : current.winnersPublished,
        winners: payload.winners && typeof payload.winners === 'object'
            ? {
                first: {
                    teamId: cleanText(payload.winners.first?.teamId, 30),
                    teamName: cleanText(payload.winners.first?.teamName, 80),
                    remark: cleanText(payload.winners.first?.remark, 180)
                },
                second: {
                    teamId: cleanText(payload.winners.second?.teamId, 30),
                    teamName: cleanText(payload.winners.second?.teamName, 80),
                    remark: cleanText(payload.winners.second?.remark, 180)
                },
                third: {
                    teamId: cleanText(payload.winners.third?.teamId, 30),
                    teamName: cleanText(payload.winners.third?.teamName, 80),
                    remark: cleanText(payload.winners.third?.remark, 180)
                }
            }
            : current.winners,
        updatedAt: new Date().toISOString()
    };

    if (next.minTeamSize > next.maxTeamSize) {
        next.minTeamSize = 1;
        next.maxTeamSize = 3;
    }

    if (isDbReady()) {
        await HackathonCampaign.findOneAndUpdate(
            { slug: 'default' },
            { $set: next },
            { upsert: true, new: true }
        );
    } else {
        writeJsonFile(CAMPAIGN_FILE, next);
    }

    return getAdminCampaign();
}

async function listRegistrations() {
    if (isDbReady()) {
        return HackathonRegistration.find({}, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).lean();
    }
    const list = readJsonFile(REGISTRATIONS_FILE, []);
    return list.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function generateNextTeamId() {
    const year = new Date().getFullYear();
    const prefix = `HACK-${year}-`;
    let maxSeq = 0;

    if (isDbReady()) {
        const latest = await HackathonRegistration
            .find({ teamId: { $regex: `^${prefix}` } }, { teamId: 1, _id: 0 })
            .sort({ teamId: -1 })
            .limit(1)
            .lean();
        if (latest.length > 0) {
            const num = parseInt(latest[0].teamId.replace(prefix, ''), 10);
            if (!Number.isNaN(num)) maxSeq = num;
        }
    } else {
        const list = readJsonFile(REGISTRATIONS_FILE, []);
        for (const item of list) {
            if (item.teamId && item.teamId.startsWith(prefix)) {
                const num = parseInt(item.teamId.replace(prefix, ''), 10);
                if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
            }
        }
    }

    return prefix + String(maxSeq + 1).padStart(4, '0');
}

async function createRegistration(body) {
    const campaign = await getCampaignDoc();
    if (campaign.registrationStatus !== 'open') {
        return { ok: false, status: 403, message: 'Team registrations are currently closed.' };
    }

    const teamName = cleanText(body.teamName, 80);
    const selectedTheme = cleanText(body.selectedTheme, 120);
    const leaderName = cleanText(body.leaderName, 80);
    const leaderEmail = cleanText(body.leaderEmail, 120).toLowerCase();
    const leaderMobile = normalizeMobile(body.leaderMobile);
    const institute = cleanText(body.institute, 140);
    const department = cleanText(body.department, 100);
    const passingYear = cleanText(body.passingYear, 20);
    const rawMembers = Array.isArray(body.members) ? body.members : [];
    const teamSize = Number(body.teamSize) || (1 + rawMembers.length);
    const agreedToRules = body.agreedToRules === true || body.agreedToRules === 'true' || body.agreedToRules === 'on';

    const minSize = campaign.minTeamSize || 1;
    const maxSize = campaign.maxTeamSize || 3;

    if (!teamName || teamName.length < 2) {
        return { ok: false, status: 400, message: 'Please enter a valid team name (at least 2 characters).' };
    }
    if (!selectedTheme || selectedTheme.length < 2) {
        return { ok: false, status: 400, message: 'Please select a hackathon theme.' };
    }
    if (!leaderName || leaderName.length < 2) {
        return { ok: false, status: 400, message: 'Please enter the team leader name.' };
    }
    if (!isValidEmail(leaderEmail)) {
        return { ok: false, status: 400, message: 'Please enter a valid team leader email address.' };
    }
    if (!isValidMobile(leaderMobile)) {
        return { ok: false, status: 400, message: 'Please enter a valid 10-digit Indian mobile number.' };
    }
    if (!institute || institute.length < 2) {
        return { ok: false, status: 400, message: 'Please enter your college or institute name.' };
    }
    if (!department || department.length < 2) {
        return { ok: false, status: 400, message: 'Please enter your branch.' };
    }
    if (!passingYear) {
        return { ok: false, status: 400, message: 'Please select the team leader passing year.' };
    }
    if (!Number.isInteger(teamSize) || teamSize < minSize || teamSize > maxSize) {
        return { ok: false, status: 400, message: `Team size must be between ${minSize} and ${maxSize} members.` };
    }
    if (!agreedToRules) {
        return { ok: false, status: 400, message: 'You must agree to the event rules before submitting.' };
    }

    const expectedExtra = teamSize - 1;
    if (rawMembers.length !== expectedExtra) {
        return { ok: false, status: 400, message: `Please provide details for all ${expectedExtra} additional team member(s).` };
    }

    const members = [];

    for (let i = 0; i < expectedExtra; i++) {
        const m = rawMembers[i] || {};
        const name = cleanText(m.name, 80);
        const college = cleanText(m.college, 140);
        const mPassingYear = cleanText(m.passingYear, 20);
        const branch = cleanText(m.branch, 100);

        if (!name || name.length < 2) {
            return { ok: false, status: 400, message: `Please enter a valid name for Member ${i + 2}.` };
        }
        if (!college || college.length < 2) {
            return { ok: false, status: 400, message: `Please enter the college name for Member ${i + 2}.` };
        }
        if (!mPassingYear) {
            return { ok: false, status: 400, message: `Please select the passing year for Member ${i + 2}.` };
        }
        if (!branch || branch.length < 2) {
            return { ok: false, status: 400, message: `Please enter the branch for Member ${i + 2}.` };
        }
        members.push({ name, college, passingYear: mPassingYear, branch });
    }

    // Prevent duplicate submissions (by leaderEmail or teamName+institute)
    if (isDbReady()) {
        const existing = await HackathonRegistration.findOne({
            registrationStatus: { $ne: 'cancelled' },
            $or: [
                { leaderEmail: leaderEmail },
                { teamName: new RegExp(`^${teamName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), institute: new RegExp(`^${institute.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
            ]
        }).lean();

        if (existing) {
            return { ok: false, status: 409, message: `A registration already exists for this team or leader email (Team ID: ${existing.teamId}).` };
        }
    } else {
        const list = readJsonFile(REGISTRATIONS_FILE, []);
        const duplicate = list.find(r =>
            r.registrationStatus !== 'cancelled' && (
                r.leaderEmail === leaderEmail ||
                (r.teamName.toLowerCase() === teamName.toLowerCase() && r.institute.toLowerCase() === institute.toLowerCase())
            )
        );
        if (duplicate) {
            return { ok: false, status: 409, message: `A registration already exists for this team or leader email (Team ID: ${duplicate.teamId}).` };
        }
    }

    // Generate unique backend Team ID with retry guard on unique collision
    let saved = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const teamId = await generateNextTeamId();
        const record = {
            teamId,
            teamName,
            selectedTheme,
            leaderName,
            leaderEmail,
            leaderMobile,
            institute,
            department,
            passingYear,
            teamSize,
            members,
            registrationStatus: 'registered',
            agreedToRules: true
        };

        if (isDbReady()) {
            try {
                const created = await HackathonRegistration.create(record);
                saved = {
                    teamId: created.teamId,
                    teamName: created.teamName,
                    selectedTheme: created.selectedTheme,
                    leaderName: created.leaderName,
                    leaderEmail: created.leaderEmail,
                    leaderMobile: created.leaderMobile,
                    institute: created.institute,
                    department: created.department,
                    passingYear: created.passingYear,
                    teamSize: created.teamSize,
                    members: created.members,
                    registrationStatus: created.registrationStatus,
                    createdAt: created.createdAt
                };
                break;
            } catch (err) {
                if (err.code === 11000 && err.keyPattern && err.keyPattern.teamId) {
                    continue;
                }
                throw err;
            }
        } else {
            const list = readJsonFile(REGISTRATIONS_FILE, []);
            const nowIso = new Date().toISOString();
            const fullRecord = { ...record, createdAt: nowIso, updatedAt: nowIso };
            list.push(fullRecord);
            writeJsonFile(REGISTRATIONS_FILE, list);
            saved = fullRecord;
            break;
        }
    }

    return { ok: true, status: 201, registration: saved };
}

async function updateRegistrationStatus(teamId, nextStatus) {
    const allowed = ['registered', 'confirmed', 'cancelled'];
    if (!allowed.includes(nextStatus)) {
        return { ok: false, status: 400, message: 'Invalid registration status.' };
    }
    const cleanId = cleanText(teamId, 30);

    if (isDbReady()) {
        const updated = await HackathonRegistration.findOneAndUpdate(
            { teamId: cleanId },
            { $set: { registrationStatus: nextStatus } },
            { new: true, projection: { _id: 0, __v: 0 } }
        ).lean();
        if (!updated) return { ok: false, status: 404, message: 'Team registration not found.' };
        return { ok: true, registration: updated };
    }

    const list = readJsonFile(REGISTRATIONS_FILE, []);
    const idx = list.findIndex(r => r.teamId === cleanId);
    if (idx === -1) return { ok: false, status: 404, message: 'Team registration not found.' };
    list[idx].registrationStatus = nextStatus;
    list[idx].updatedAt = new Date().toISOString();
    writeJsonFile(REGISTRATIONS_FILE, list);
    return { ok: true, registration: list[idx] };
}

module.exports = {
    STATIC_SECTIONS,
    DEFAULT_CAMPAIGN,
    getPublicCampaign,
    getAdminCampaign,
    updateCampaign,
    listRegistrations,
    createRegistration,
    updateRegistrationStatus
};
