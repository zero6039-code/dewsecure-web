import './utils.js';
import { initComponentsPage } from './page-components.js';

async function initChangelogPage() {
    const listEl = document.getElementById('changelog-list');
    if (listEl) {
        try {
            const res = await fetch('/update/changelog.json');
            if (!res.ok) throw new Error("Fetch failed");
            const logs = await res.json();
            listEl.innerHTML = logs.map(l =>
                `<div class="log-entry"><div class="log-date">${l.date} - ${l.version}</div><div class="log-title">${l.title}</div><div class="log-content">${l.content}</div></div>`
            ).join('');
        } catch (e) {
            listEl.innerHTML = '<p style="color:#ff7b72;">Failed to load update data.</p>';
        }
    }
    const langSelect = document.getElementById('my-lang-select');
    if (langSelect) {
        const m = window.location.hash.match(/googtrans\(en\|(\w+)\)/);
        const cm = document.cookie.match(/googtrans=\/en\/(\w+)/);
        langSelect.value = (m && m[1]) || (cm && cm[1] && cm[1] !== 'en' ? cm[1] : 'en');
        const ns = langSelect.cloneNode(true);
        langSelect.parentNode.replaceChild(ns, langSelect);
        ns.addEventListener('change', function() {
            document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
            document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=" + window.location.hostname + "; path=/;";
            window.location.hash = this.value === 'en' ? 'googtrans(en|en)' : `googtrans(en|${this.value})`;
            window.location.reload();
        });
    }
    setInterval(() => {
        if (document.body.style.top !== '0px') document.body.style.setProperty('top', '0px', 'important');
    }, 300);
}

function routeAndInit() {
    if (window.location.pathname.includes('/update')) initChangelogPage();
    initComponentsPage();
}

document.addEventListener('DOMContentLoaded', () => {
    routeAndInit();
    if (window.Swup) {
        window.swup = new Swup({ containers: ['#swup'] });
        window.swup.hooks.on('page:view', async () => {
            routeAndInit();
            if (window.loadLanguage && window.currentLang) await window.loadLanguage(window.currentLang, false);
            else if (window.translatePage) window.translatePage();
            window.dispatchEvent(new Event('languageChanged'));
        });
    }
});
