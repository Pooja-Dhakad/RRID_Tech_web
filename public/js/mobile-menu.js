/**
 * Mobile Navigation Drawer & Accordion Controller
 * Works reliably alongside lazy-load click interceptors using capture-phase delegation.
 */
(function () {
    'use strict';

    if (window.__ridMobileMenuBound) return;
    window.__ridMobileMenuBound = true;

    function getMobileElements() {
        return {
            toggle: document.getElementById('fd-mobile-toggle'),
            menu: document.getElementById('fd-mobile-menu'),
            overlay: document.getElementById('fd-mobile-overlay')
        };
    }

    function closeAllAccordions(menu) {
        if (!menu) return;
        menu.querySelectorAll('.rid-mob-acc-btn').forEach(function (btn) {
            btn.classList.remove('fd-open');
            btn.setAttribute('aria-expanded', 'false');
        });
        menu.querySelectorAll('.rid-mob-acc-panel').forEach(function (panel) {
            panel.classList.remove('fd-open');
        });
    }

    function openMobileMenu() {
        var els = getMobileElements();
        if (!els.menu) return;
        if (typeof window.__ridCloseDesktopOverlays === 'function') {
            window.__ridCloseDesktopOverlays();
        }
        els.menu.classList.add('fd-open');
        els.menu.setAttribute('aria-hidden', 'false');
        if (els.overlay) {
            els.overlay.classList.add('fd-open');
            els.overlay.setAttribute('aria-hidden', 'false');
        }
        if (els.toggle) {
            els.toggle.setAttribute('aria-expanded', 'true');
        }
        document.body.classList.add('fd-menu-open');
    }

    function setMobAppsOpen(open) {
        var appsWrap = document.getElementById('ridMobAppsWrap');
        var appsBtn = document.getElementById('ridMobAppsTrigger');
        if (!appsWrap) return;
        appsWrap.classList.toggle('is-open', Boolean(open));
        if (appsBtn) appsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function closeMobileMenu() {
        var els = getMobileElements();
        if (els.menu) {
            els.menu.classList.remove('fd-open');
            els.menu.setAttribute('aria-hidden', 'true');
        }
        if (els.overlay) {
            els.overlay.classList.remove('fd-open');
            els.overlay.setAttribute('aria-hidden', 'true');
        }
        if (els.toggle) {
            els.toggle.setAttribute('aria-expanded', 'false');
        }
        setMobAppsOpen(false);
        document.body.classList.remove('fd-menu-open');
    }

    window.__ridCloseMobileMenu = closeMobileMenu;

    function toggleAccordion(btn) {
        var panelId = btn.getAttribute('aria-controls');
        var panel = panelId ? document.getElementById(panelId) : btn.nextElementSibling;
        if (!panel) return;

        var isCurrentlyOpen = btn.classList.contains('fd-open');
        var menu = btn.closest('.fd-mobile-menu');
        closeAllAccordions(menu);

        if (!isCurrentlyOpen) {
            btn.classList.add('fd-open');
            btn.setAttribute('aria-expanded', 'true');
            panel.classList.add('fd-open');
        }
    }

    function toggleSubAccordion(btn) {
        var panelId = btn.getAttribute('aria-controls');
        var panel = panelId ? document.getElementById(panelId) : btn.nextElementSibling;
        if (!panel) return;

        var willOpen = !btn.classList.contains('fd-open');
        var group = btn.closest('.rid-mob-srv-categories');
        if (group) {
            group.querySelectorAll('.rid-mob-subacc-btn').forEach(function (b) {
                b.classList.remove('fd-open');
                b.setAttribute('aria-expanded', 'false');
            });
            group.querySelectorAll('.rid-mob-subacc-panel').forEach(function (p) {
                p.classList.remove('fd-open');
            });
        }
        if (willOpen) {
            btn.classList.add('fd-open');
            btn.setAttribute('aria-expanded', 'true');
            panel.classList.add('fd-open');
        }
    }

    window.addEventListener('click', function (e) {
        if (e.target.closest('#fd-mobile-toggle')) {
            e.preventDefault();
            e.stopPropagation();
            var els = getMobileElements();
            if (els.menu && els.menu.classList.contains('fd-open')) {
                closeMobileMenu();
            } else {
                openMobileMenu();
            }
            return;
        }

        if (e.target.closest('#fd-mobile-close') || e.target.closest('#fd-mobile-overlay')) {
            e.preventDefault();
            e.stopPropagation();
            closeMobileMenu();
            return;
        }

        var subAccBtn = e.target.closest('.rid-mob-subacc-btn');
        if (subAccBtn) {
            e.preventDefault();
            e.stopPropagation();
            toggleSubAccordion(subAccBtn);
            return;
        }

        var accBtn = e.target.closest('.rid-mob-acc-btn');
        if (accBtn) {
            e.preventDefault();
            e.stopPropagation();
            toggleAccordion(accBtn);
            return;
        }

        var appsBtn = e.target.closest('#ridMobAppsTrigger');
        if (appsBtn) {
            e.preventDefault();
            e.stopPropagation();
            setMobAppsOpen(true);
            return;
        }

        var appsCloseBtn = e.target.closest('#ridMobAppsClose');
        if (appsCloseBtn) {
            e.preventDefault();
            e.stopPropagation();
            setMobAppsOpen(false);
            return;
        }

        if (e.target.closest('.fd-mobile-link, .fd-mobile-subitem a, .rid-mob-explore-all, .rid-mobile-brand, .rid-mob-app-tile')) {
            closeMobileMenu();
        }
    }, true);

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            var els = getMobileElements();
            if (els.menu && els.menu.classList.contains('fd-open')) {
                closeMobileMenu();
                if (els.toggle) els.toggle.focus();
            }
        }
    });

    window.addEventListener('resize', function () {
        if (window.innerWidth >= 1024) {
            var els = getMobileElements();
            if (els.menu && els.menu.classList.contains('fd-open')) {
                closeMobileMenu();
            }
        }
    });
})();
