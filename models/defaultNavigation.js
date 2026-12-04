/**
 * defaultNavigation.js
 * Single source of truth for Navbar menus, Header branding, and Footer configuration.
 * Overridable dynamically from MongoDB Atlas CmsContent collection via Admin Panel.
 */

const defaultHeaderConfig = {
    logoUrl: '/assets/rid-theme-logo.svg',
    logoAlt: 'RID Tech Pvt Ltd',
    homeLabel: 'Home',
    quickAppsHeading: 'Explore RID Tech Products',
    quickApps: [
        { label: 'All India Test', href: '/about#cap-0', icon: 'globe', iconImage: '', openInNewTab: false },
        { label: 'Courses', href: '/about#cap-1', icon: 'smartphone', iconImage: '', openInNewTab: false },
        { label: 'News', href: '/projects#featured-projects', icon: 'shoppingBag', iconImage: '', openInNewTab: false },
        { label: 'AI Solutions', href: '/about#cap-4', icon: 'cpu', iconImage: '', openInNewTab: false },
        { label: 'ResearchPapers', href: '/about#cap-3', icon: 'database', iconImage: '', openInNewTab: false },
        { label: 'Tech Notes', href: '/about#tech-stack', icon: 'code', iconImage: '', openInNewTab: false },
        { label: 'Projects', href: '/projects', icon: 'folderKanban', iconImage: '', openInNewTab: false },
        { label: 'About Us', href: '/about', icon: 'users', iconImage: '', openInNewTab: false },
        { label: 'Contact Us', href: '/contact', icon: 'quote', iconImage: '', openInNewTab: false }
    ],
    navMenus: [
        {
            id: 'about',
            label: 'About Us',
            activePages: ['about'],
            overviewHref: '/about',
            columns: [
                {
                    heading: 'Company Identity',
                    items: [
                        { title: 'Company Overview', desc: 'Specialized IT engineering studio in Bhopal, India.', href: '/about', icon: 'building' },
                        { title: 'Our Story', desc: 'Bridging ambitious business vision with clean execution.', href: '/about#company-story', icon: 'book' }
                    ]
                },
                {
                    heading: 'Leadership & Values',
                    items: [
                        { title: 'Our Team', desc: 'Meet our founders, solution architects & engineers.', href: '/about#our_team', icon: 'users' },
                        { title: 'Why Choose Us', desc: '100% bespoke code, full IP ownership & guaranteed SLAs.', href: '/about#why-choose-us', icon: 'shield' }
                    ]
                },
                {
                    heading: 'Purpose & Process',
                    items: [
                        { title: 'Mission & Vision', desc: 'Scalable digital software empowering modern growth.', href: '/about#mission-vision', icon: 'compass' },
                        { title: 'Studio & Process', desc: 'Explore our Bhopal studio & 6-step agile build pipeline.', href: '/about#studio-engineering', icon: 'layers' }
                    ]
                }
            ]
        },
        {
            id: 'services',
            label: 'Services',
            activePages: ['services'],
            overviewHref: '/services',
            columns: [
                {
                    heading: 'Development & Commerce',
                    items: [
                        { title: 'Web Development', desc: 'High-performance websites, portals & scalable web apps.', href: '/services/web-development', icon: 'globe' },
                        { title: 'Mobile Development', desc: 'Native and cross-platform Android & iOS applications.', href: '/services/mobile-app-development', icon: 'smartphone' },
                        { title: 'Custom E-Commerce', desc: 'Scalable online stores and custom e-commerce platforms.', href: '/services/ecommerce-development', icon: 'shoppingBag' }
                    ]
                },
                {
                    heading: 'Enterprise & Cloud',
                    items: [
                        { title: 'SaaS Development', desc: 'Multi-tenant cloud software & subscription platforms.', href: '/services/saas-development', icon: 'layers' },
                        { title: 'ERP & CRM Systems', desc: 'Advanced ERP, CRM and enterprise management systems.', href: '/services/enterprise-application-development', icon: 'building' },
                        { title: 'Cloud Solutions', desc: 'Cloud infrastructure, hosting & scalable cloud applications.', href: '/services/cloud-solutions', icon: 'cloud' }
                    ]
                },
                {
                    heading: 'AI, DevOps & Growth',
                    items: [
                        { title: 'AI Consultancy', desc: 'Intelligent AI strategy, predictive systems & automation.', href: '/services/ai-machine-learning', icon: 'cpu' },
                        { title: 'DevOps & Deployment', desc: 'CI/CD pipelines, server management & automated deployments.', href: '/services/devops-deployment', icon: 'wrench' },
                        { title: 'Digital Marketing', desc: 'Complete digital strategies to grow your online business.', href: '/services/digital-marketing', icon: 'megaphone' }
                    ]
                }
            ]
        },
        {
            id: 'technologies',
            label: 'Technologies',
            isDirectLink: true,
            href: '/technologies',
            activePages: ['technologies']
        },
        {
            id: 'our-work',
            label: 'Our Work',
            isDirectLink: true,
            href: '/projects',
            activePages: ['projects']
        },
        {
            id: 'insights',
            label: 'Insights',
            activePages: ['insights'],
            overviewHref: '/insights/technology-blog',
            columns: [
                {
                    heading: 'Engineering & Updates',
                    items: [
                        { title: 'Technology & Blog', desc: 'Architecture walkthroughs, AI demos & video insights.', href: '/insights/technology-blog', icon: 'fileText' },
                        { title: 'Latest News', desc: 'Recent platform launches & digital milestones.', href: '/projects#featured-projects', icon: 'newspaper' }
                    ]
                },
                {
                    heading: 'Guides & Research',
                    items: [
                        { title: 'Event Gallery', desc: 'Studio moments, product launches & event photo news.', href: '/insights/event-gallery', icon: 'award' },
                        { title: 'Research & Innovation', desc: 'Next-gen AI automation & multi-platform engineering.', href: '/#platform-engine', icon: 'sparkles' }
                    ]
                }
            ]
        },
        {
            id: 'careers',
            label: 'Careers',
            activePages: ['careers'],
            overviewHref: '/careers/current-openings',
            columns: [
                {
                    heading: 'Hiring & Roles',
                    items: [
                        { title: 'Join Our Team', desc: 'Submit your engineering or creative profile directly.', href: '/careers/join-team', icon: 'users' },
                        { title: 'Current Openings', desc: 'Explore active job roles, required skills & apply.', href: '/careers/current-openings', icon: 'briefcase' }
                    ]
                },
                {
                    heading: 'Programs & Innovation',
                    items: [
                        { title: 'Internship Programs', desc: 'Hands-on mentorship on production full-stack software.', href: '/careers/internship-programs', icon: 'rocket' },
                        { title: 'HackInnovate', desc: 'Offline on-campus hackathon — register a 1–3 member team.', href: '/hackathon', icon: 'sparkles' }
                    ]
                }
            ]
        }
    ]
};

const defaultFooterConfig = {
    logoUrl: '/assets/rid-theme-logo.svg',
    logoAlt: 'RID Tech Pvt Ltd',
    address: '51 Indrapuri, Sector C. Jubali Gate, Near Croma, Bhel, Bhopal, Huzur, Madhya Pradesh, India, (402022)',
    whatsappUrl: 'https://wa.me/919202707903?text=Hello%20RID%20Tech%20team',
    instagramUrl: 'https://www.instagram.com',
    linkedinUrl: 'https://www.linkedin.com',
    youtubeUrl: 'https://www.youtube.com',
    servicesHeading: 'Services',
    servicesLinks: [
        { label: 'Web Development', href: '/services/web-development' },
        { label: 'Mobile App Development', href: '/services/mobile-app-development' },
        { label: 'SaaS Development', href: '/services/saas-development' },
        { label: 'AI & Machine Learning', href: '/services/ai-machine-learning' },
        { label: 'DevOps & Deployment', href: '/services/devops-deployment' },
        { label: 'Backend & API Development', href: '/services/backend-api-development' }
    ],
    exploreHeading: 'Explore',
    exploreLinks: [
        { label: 'About Us', href: '/about' },
        { label: 'Featured Projects', href: '/projects' },
        { label: 'All Services', href: '/services' },
        { label: 'Careers & Openings', href: '/careers/current-openings' },
        { label: 'Contact Our Team', href: '/contact' }
    ],
    contactHeading: 'Contact',
    email: 'ridorg.in@gmail.com',
    phone: '+91- 9202707903',
    phoneHref: 'tel:+919202707903',
    copyrightText: 'Copyright ©2025, RRID | (RRID TECH PRIVATE LIMITED). All Rights Reserved.',
    bottomLinks: [
        { label: 'About Us', href: '/about' },
        { label: 'Terms & Conditions', href: '/terms-and-conditions' },
        { label: 'My Teams', href: '/about#our_team' },
        { label: 'Privacy Policy', href: '/privacy-policy' },
        { label: 'Disclaimer', href: '/disclaimer' },
        { label: 'Contact', href: '/contact' }
    ]
};

module.exports = {
    defaultHeaderConfig,
    defaultFooterConfig
};
