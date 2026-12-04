const mongoose = require('mongoose');

const prizeSchema = new mongoose.Schema({
    rank: { type: String, required: true, trim: true },
    reward: { type: String, required: true, trim: true }
}, { _id: false });

const mentorSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    role: { type: String, default: '', trim: true },
    expertise: { type: String, default: '', trim: true }
}, { _id: false });

const winnerEntrySchema = new mongoose.Schema({
    teamId: { type: String, default: '', trim: true },
    teamName: { type: String, default: '', trim: true },
    remark: { type: String, default: '', trim: true }
}, { _id: false });

const faqSchema = new mongoose.Schema({
    q: { type: String, required: true, trim: true },
    a: { type: String, required: true, trim: true }
}, { _id: false });

const hackathonCampaignSchema = new mongoose.Schema({
    slug: {
        type: String,
        default: 'default',
        unique: true,
        trim: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    tagline: {
        type: String,
        default: 'BUILD. INNOVATE. COMPETE.',
        trim: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    theme: {
        type: String,
        required: true,
        trim: true
    },
    eventDate: {
        type: String,
        default: 'TBA — Coming Soon',
        trim: true
    },
    venue: {
        type: String,
        default: 'Institute Innovation Lab & Main Auditorium',
        trim: true
    },
    registrationDeadline: {
        type: String,
        default: 'TBA',
        trim: true
    },
    registrationStatus: {
        type: String,
        enum: ['open', 'closed'],
        default: 'open'
    },
    minTeamSize: {
        type: Number,
        default: 1,
        min: 1,
        max: 3
    },
    maxTeamSize: {
        type: Number,
        default: 3,
        min: 1,
        max: 3
    },
    duration: {
        type: String,
        default: '4–5 Hours',
        trim: true
    },
    entryFee: {
        type: String,
        default: 'Free Entry',
        trim: true
    },
    prizePool: {
        type: String,
        default: '₹5,000 + Trophies',
        trim: true
    },
    whatsappGroupUrl: {
        type: String,
        default: 'https://chat.whatsapp.com/JHKKSBqQY4tIRcLWHV30SS?s=sh&p=a&iam=2',
        trim: true
    },
    contactAddress: {
        type: String,
        default: 'RID Tech, Indrapuri, 51 Indrapuri, Sector C. Jubali Gate, Near Croma, Bhel, Bhopal, Huzur, Madhya Pradesh, India, (402022)',
        trim: true
    },
    contactMapUrl: {
        type: String,
        default: 'https://maps.google.com/?q=RID+Tech+Indrapuri,Bhopal,MP',
        trim: true
    },
    contactPhone: {
        type: String,
        default: '+91- 9202707903',
        trim: true
    },
    contactEmail: {
        type: String,
        default: 'ridorg.in@gmail.com',
        trim: true
    },
    themes: [{ type: String, trim: true }],
    prizes: [prizeSchema],
    faqs: [faqSchema],
    mentors: [mentorSchema],
    guidelines: [{ type: String, trim: true }],
    problemStatement: {
        type: String,
        default: '',
        trim: true
    },
    problemStatementPublished: {
        type: Boolean,
        default: false
    },
    winnersPublished: {
        type: Boolean,
        default: false
    },
    winners: {
        first: { type: winnerEntrySchema, default: () => ({}) },
        second: { type: winnerEntrySchema, default: () => ({}) },
        third: { type: winnerEntrySchema, default: () => ({}) }
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('HackathonCampaign', hackathonCampaignSchema);
