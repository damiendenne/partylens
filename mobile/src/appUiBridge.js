export function appUiBridge(dark, language = 'fr') {
  const theme = dark ? 'dark' : 'light';
  const appLanguage = language === 'en' ? 'en' : 'fr';
  return `(() => {
    try {
      const styleId = 'partylens-native-app-style';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = String.raw\`\
          [aria-label="Changer le mode d'affichage"], button[aria-label*="mode d'affichage" i] { display:none !important; }
          [role="dialog"][aria-label*="cookie" i] { display:none !important; }
          a[aria-label^="Retour" i],button[aria-label^="Retour" i],a[title^="Retour" i],button[title^="Retour" i] { display:none !important; }
          .party-logo { display:none !important; }
          img[alt*="partylens" i],img[alt*="logo" i] { display:none !important; }
          .pl-native-create-step { box-sizing:border-box !important; width:min(calc(100% - 24px),460px) !important; max-width:460px !important; margin:12px auto !important; padding:clamp(16px,4vw,24px) !important; border-radius:24px !important; }
          .pl-native-create-step h2 { font-size:clamp(24px,6.5vw,32px) !important; line-height:1.12 !important; margin:8px 0 20px !important; }
          .pl-native-create-step input { box-sizing:border-box !important; width:100% !important; min-width:0 !important; padding:13px 15px !important; border-radius:15px !important; font-size:15px !important; }
          .pl-native-create-step > button:last-child { padding:14px !important; margin-top:14px !important; border-radius:16px !important; }
          .pl-native-create-step [class*="p-6"] { padding:14px !important; border-radius:18px !important; }
          .pl-native-icon-action { width:42px !important; min-width:42px !important; max-width:42px !important; height:42px !important; min-height:42px !important; padding:0 !important; margin:0 !important; overflow:hidden !important; flex:0 0 42px !important; border-radius:14px !important; display:inline-flex !important; align-items:center !important; justify-content:center !important; gap:0 !important; font-size:0 !important; line-height:1 !important; letter-spacing:0 !important; white-space:nowrap !important; }
          .pl-native-icon-action > svg, .pl-native-icon-action > .pl-native-action-icon { flex:none !important; width:19px !important; height:19px !important; }
          .pl-native-action-icon { display:inline-flex; align-items:center; justify-content:center; }
          .admin-dashboard { padding:12px !important; }
          .admin-dashboard header .flex.flex-wrap.items-center.justify-end { display:none !important; }
          .admin-dashboard-card div.flex.flex-wrap.items-center > a,
          .admin-dashboard-card div.flex.flex-wrap.items-center > button,
          .admin-dashboard-card .admin-dashboard-action { box-sizing:border-box !important; width:42px !important; min-width:42px !important; max-width:42px !important; height:42px !important; min-height:42px !important; padding:0 !important; margin:0 !important; flex:0 0 42px !important; display:inline-flex !important; align-items:center !important; justify-content:center !important; gap:0 !important; overflow:hidden !important; font-size:0 !important; line-height:1 !important; white-space:nowrap !important; }
          .admin-dashboard-card div.flex.flex-wrap.items-center > a svg,
          .admin-dashboard-card div.flex.flex-wrap.items-center > button svg,
          .admin-dashboard-card .admin-dashboard-action svg { width:19px !important; height:19px !important; flex:none !important; }
          .admin-dashboard-card a[href*="/catalogue-cadres"],
          .admin-dashboard-card a[href$="/live"] { display:none !important; }
          .pl-native-regie { width:100% !important; max-width:900px !important; margin:0 auto !important; padding:clamp(12px,3vw,24px) !important; }
          .pl-native-regie > div.relative.z-10 { width:100% !important; max-width:860px !important; }
          .pl-native-regie header { width:100% !important; min-width:0 !important; padding:clamp(14px,3.8vw,22px) !important; margin-bottom:16px !important; border-radius:20px !important; gap:12px !important; }
          .pl-native-regie header h1 { min-width:0 !important; font-size:clamp(18px,5vw,25px) !important; line-height:1.25 !important; overflow-wrap:anywhere !important; }
          .pl-native-regie header > div:last-child { width:auto !important; max-width:100% !important; display:flex !important; flex-wrap:wrap !important; align-items:center !important; gap:8px !important; }
          .pl-native-regie header > div:last-child > a,.pl-native-regie header > div:last-child > button { width:auto !important; min-width:0 !important; max-width:100% !important; flex:0 1 auto !important; padding:10px 12px !important; font-size:clamp(11px,3vw,14px) !important; line-height:1.2 !important; white-space:normal !important; overflow-wrap:anywhere !important; }
          .pl-native-regie .mb-6.flex.w-full.flex-wrap { width:100% !important; display:grid !important; grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr)) !important; gap:9px !important; }
          .pl-native-regie .mb-6.flex.w-full.flex-wrap button { min-width:0 !important; width:100% !important; padding:11px 9px !important; font-size:clamp(11px,2.7vw,14px) !important; line-height:1.2 !important; white-space:normal !important; overflow-wrap:anywhere !important; }
          .pl-native-regie [class*="grid-cols-"] { grid-template-columns:minmax(0,1fr) !important; }
          .admin-dashboard > div.max-w-6xl { margin-left:auto !important; margin-right:auto !important; }
          .admin-dashboard header { margin-bottom:18px !important; gap:10px !important; }
          .admin-dashboard-card { padding:16px !important; border-radius:22px !important; gap:14px !important; }
          .admin-dashboard-card h3 { font-size:20px !important; line-height:1.15 !important; }
          .admin-dashboard-card .admin-dashboard-options { width:100% !important; max-width:none !important; padding:12px !important; }
          .admin-dashboard-options > div { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:10px !important; }
          .admin-dashboard-option-label { min-width:0 !important; align-items:flex-start !important; line-height:1.25 !important; }
          .admin-dashboard-option-label input { flex:none !important; width:18px !important; height:18px !important; margin:0 !important; }
          .pl-native-create-card { box-sizing:border-box !important; width:min(100%,460px) !important; max-width:460px !important; padding:clamp(16px,4vw,24px) !important; margin:8px auto !important; border-radius:22px !important; }
          .pl-native-create-card h2 { font-size:clamp(23px,6vw,30px) !important; line-height:1.12 !important; margin:4px 0 16px !important; }
          .pl-native-create-card input { box-sizing:border-box !important; width:100% !important; min-width:0 !important; padding:12px 14px !important; border-radius:14px !important; font-size:15px !important; }
          .pl-native-create-card > button:last-child { width:100% !important; padding:13px !important; margin-top:14px !important; border-radius:15px !important; letter-spacing:.04em !important; }
          .pl-native-create-card [class*="p-6"] { padding:14px !important; border-radius:18px !important; }
          main:has(input[placeholder="NOM COMPLET"]) { padding:14px !important; }
          main:has(input[placeholder="NOM COMPLET"]) header { margin-bottom:18px !important; }
          main:has(input[placeholder="NOM COMPLET"]) h1 { font-size:27px !important; }
          main:has(input[placeholder="NOM COMPLET"]) [class*="rounded-[45px]"] { padding:18px !important; border-radius:22px !important; }
          main:has(input[placeholder="NOM COMPLET"]) form { gap:12px !important; }
          .pl-native-provider-button { width:58px !important; height:48px !important; padding:0 !important; font-size:0 !important; display:inline-flex !important; align-items:center !important; justify-content:center !important; border-radius:15px !important; }
          .pl-native-provider-mark { width:25px; height:25px; display:block; }
          .pl-native-music-link { min-width:90px !important; min-height:42px !important; padding:8px 13px !important; display:inline-flex !important; align-items:center !important; justify-content:center !important; gap:10px !important; font-size:0 !important; }
          .pl-native-music-link .pl-native-provider-mark { width:23px; height:23px; }
          @media (max-width:520px) {
            .admin-dashboard { padding:10px !important; }
            .admin-dashboard-card { padding:13px !important; border-radius:18px !important; }
            .admin-dashboard-card > div.flex.flex-wrap { gap:7px !important; }
            .admin-dashboard-card .pl-native-icon-action { width:39px !important; min-width:39px !important; height:39px !important; min-height:39px !important; }
            .admin-dashboard-options > div { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
            .pl-native-create-card { padding:17px !important; }
          }
        \`;
        document.head.appendChild(style);
      }
      const translations = {
        'MON COMPTE':'My account','CRÉER UNE SOIRÉE':'Create event','CREER UNE SOIREE':'Create event','MES ÉVÉNEMENTS':'My events','MES EVENEMENTS':'My events',
        'DÉCONNEXION':'Sign out','DECONNEXION':'Sign out','AVIS':'Reviews','RÉGIE':'Control room','REGIE':'Control room','INVITÉS':'Guests','INVITES':'Guests',
        'GALERIE':'Gallery','LIVRE D’OR':'Guestbook','LIVRE D OR':'Guestbook','PHOTOBOOTH':'Photobooth','MASQUER':'Hide','TÉLÉCHARGER':'Download','TELECHARGER':'Download',
        'OPTIONS PAGE INVITÉS':'Guest page options','PHOTOBOTH':'Photobooth','AJOUT MÉDIAS':'Upload media','DEMANDES DJ':'DJ requests','DEMANDES KARAOKÉ':'Karaoke requests',
        'SE CONNECTER':'Sign in','CONNEXION':'Sign in','CRÉER UN COMPTE':'Create account','MOT DE PASSE OUBLIÉ ?':'Forgot password?','MOT DE PASSE OUBLIE ?':'Forgot password?',
        'ADRESSE E-MAIL':'Email address','MOT DE PASSE':'Password','CONFIRMER LE MOT DE PASSE':'Confirm password','NOM ET PRÉNOM':'Full name','NOM ET PRENOM':'Full name',
        'SCANNER VOTRE QR CODE INVITÉ':'Scan your guest QR code','SCANNER VOTRE QR CODE INVITE':'Scan your guest QR code','SCANNER QR INVITÉ':'Scan guest QR','SCANNER QR INVITE':'Scan guest QR',
        'GALERIE PHOTOS':'Photo gallery','AJOUTER DES MÉDIAS':'Upload media','AJOUTER DES MEDIAS':'Upload media','DEMANDES MUSICALES':'Music requests','DEMANDES KARAOKÉ':'Karaoke requests',
        'DEMANDER UN TITRE':'Request a song','ENVOYER':'Send','ENVOYER LE MESSAGE':'Send message','PRÉNOM':'First name','PRENOM':'First name','MESSAGE':'Message',
        'AUCUNE DEMANDE REÇUE':'No requests yet','AUCUNE DEMANDE RECUE':'No requests yet','AUCUNE PHOTO POUR LE MOMENT':'No photos yet','AJOUTER UNE PHOTO':'Add a photo',
        'ENREGISTRER LA VOIX':'Record a voice message','ARRÊTER L’ENREGISTREMENT':'Stop recording','ARRETER L’ENREGISTREMENT':'Stop recording','LIVRE D’OR & MÉMO VOCAL':'Guestbook & voice message',
        'OUVRIR YOUTUBE MUSIC':'Open YouTube Music','OUVRIR SPOTIFY':'Open Spotify','CONNECTER YOUTUBE':'Connect YouTube','CONNECTER SPOTIFY':'Connect Spotify',
        'CRÉER MA SOIRÉE':'Create my event','CRÉER MA SOIREE':'Create my event','NOUVELLE SOIRÉE':'New event','NOUVELLE SOIREE':'New event',
        'NOM DE LA SOIRÉE':'Event name','DATE DE LA SOIRÉE':'Event date','ENREGISTRER':'Save','ANNULER':'Cancel','SUPPRIMER':'Delete','MODIFIER':'Edit',
        'RETOUR':'Back','CONTINUER':'Continue','SUIVANT':'Next','PRÉCÉDENT':'Previous','FERMER':'Close','CONTACT':'Contact',
        'VOTRE GALERIE':'Your gallery','MÉDIAS EN DIRECT':'Live media','MEDIAS EN DIRECT':'Live media','RÉGIE LIVE':'Live control room','REGIE LIVE':'Live control room',
        'FIN DE SOIRÉE':'End event','FIN DE SOIREE':'End event','CODE DJ':'DJ code','DEMANDES MUSICALES (0)':'Music requests (0)','AUCUNE SOIRÉE':'No events',
        'AUCUNE SOIREE':'No events','AJOUTER UNE SOIRÉE':'Add an event','AJOUTER UNE SOIREE':'Add an event','CHARGEMENT...':'Loading...','ENVOI EN COURS...':'Sending...',
        'MODE SOMBRE':'Dark mode','MODE CLAIR':'Light mode','FOND DIAPO':'Slideshow background','DIAPORAMA':'Slideshow','DESIGN':'Design','DÉCO':'Logout','DECO':'Logout',
      };
      const normalizeTranslationKey = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
      const englishTranslations = new Map(Object.entries(translations).map(([key, value]) => [normalizeTranslationKey(key), value]));
      const translateVisibleText = () => {
        window.__plTranslatedNodes ||= new Set();
        if ('${appLanguage}' !== 'en') {
          window.__plTranslatedNodes.forEach(node => { if (node.isConnected && node.__plOriginal != null) node.nodeValue = node.__plOriginal; delete node.__plOriginal; });
          window.__plTranslatedNodes.clear();
          return;
        }
        const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          if (!node.parentElement || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT)$/.test(node.parentElement.tagName)) continue;
          if (node.__plOriginal == null) node.__plOriginal = node.nodeValue;
          window.__plTranslatedNodes.add(node);
          const original = node.__plOriginal;
          const trimmed = original.trim();
          const translated = englishTranslations.get(normalizeTranslationKey(trimmed));
          if (translated) {
            const replacement = trimmed === trimmed.toUpperCase() ? translated.toUpperCase() : translated;
            node.nodeValue = original.replace(trimmed, replacement);
          }
        }
      };
      window.__partylensTranslateVisibleText = translateVisibleText;
      const applyTheme = value => {
        const root = document.documentElement;
        if (!root) return;
        root.dataset.theme = value;
        root.style.colorScheme = value;
        try { localStorage.setItem('partylens_theme_preference', value); } catch {}
        window.dispatchEvent(new Event('partylens:theme-change'));
      };
      window.__partylensApplyNativeTheme = applyTheme;
      applyTheme('${theme}');

      const normalize = value => String(value || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/\\s+/g, ' ').trim().toUpperCase();
      const fallbackIcons = {
        'DECO':'<path d="M10 17l5-5-5-5M15 12H3"/><path d="M21 19V5a2 2 0 0 0-2-2h-6"/>',
        'REGIE':'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>',
        'INVITES':'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/>',
        'GALERIE':'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
        'LIVRE D OR':'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
        'PHOTOBOOTH':'<path d="M14 4h-4L8 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
        'TELECHARGER':'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
        'MASQUER':'<path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5 0 9 7 9 7a15.7 15.7 0 0 1-3.1 3.7M6.2 6.2C3.6 8 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 3-.5"/>',
        'CREER SOIREE':'<path d="M12 5v14M5 12h14"/>',
        'AVIS':'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
        'MON COMPTE':'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="8" r="3"/><path d="M6.5 19a6 6 0 0 1 11 0"/>'
      };
      const decorate = () => {
        try {
          if (/^\\/(login|register|forgot-password|reset-password|verify-email)(\\/|$)/i.test(location.pathname)) {
            sessionStorage.removeItem('__partylensNativeAction');
          } else {
            const pendingAction = sessionStorage.getItem('__partylensNativeAction');
            if (pendingAction === 'create' || pendingAction === 'logout') {
              const target = [...document.querySelectorAll('button,a')].find(element => {
                const label = normalize(element.innerText || element.getAttribute('aria-label'));
                return pendingAction === 'create'
                  ? label.includes('CREER SOIREE')
                  : /^(DECO|DECONNEXION|SE DECONNECTER|DECONNECTER)$/.test(label);
              });
              if (target) {
                sessionStorage.removeItem('__partylensNativeAction');
                target.click();
              }
            }
          }
        } catch {}
        document.querySelectorAll('a,button').forEach(element => {
          const label = normalize(element.getAttribute('aria-label') || element.innerText || element.title);
          const explicitBack = /^(RETOUR|BACK)(?:\\s|$)/.test(label);
          const homeArrow = element.matches('header a[href="/"]') && !!element.querySelector('svg.lucide-arrow-left');
          if (explicitBack || homeArrow) element.style.setProperty('display', 'none', 'important');
        });
        if (/^\\/admin\\/[^/]+\\/dashboard/.test(location.pathname)) {
          document.querySelectorAll('main').forEach(main => main.classList.add('pl-native-regie'));
        }
        document.querySelectorAll('button,a').forEach(element => {
          const label = normalize(element.innerText || element.getAttribute('aria-label'));
          if (/^MODE (CLAIR|SOMBRE)$/.test(label) || /CHANGER LE MODE D AFFICHAGE/.test(label)) {
            element.style.setProperty('display', 'none', 'important');
            return;
          }
          if (['FOND DIAPO','DIAPORAMA','DESIGN','DESIGNE'].includes(label)) {
            element.style.setProperty('display', 'none', 'important');
            return;
          }
          const key = label.replace(/^\\+\\s*/, '').replace(/['’]/g, ' ').replace(/\\s+/g, ' ').trim();
          const iconKey = Object.keys(fallbackIcons).find(candidate => key === candidate || key.startsWith(candidate + ' ') || (candidate === 'CREER SOIREE' && key.includes(candidate)));
          if (!iconKey || element.classList.contains('pl-native-icon-action')) return;
          if (!element.closest('.admin-dashboard')) return;
          if (element.closest('.admin-dashboard header') || ['REGIE','INVITES','GALERIE','LIVRE D OR','PHOTOBOOTH','TELECHARGER','MASQUER'].includes(iconKey)) {
            element.classList.add('pl-native-icon-action');
            element.setAttribute('aria-label', label);
            element.setAttribute('title', label);
            const existingIcon = iconKey === 'INVITES' ? null : element.querySelector('svg')?.cloneNode(true);
            if (existingIcon) {
              element.replaceChildren(existingIcon);
            } else {
              const icon = document.createElement('span');
              icon.className = 'pl-native-action-icon';
              icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + fallbackIcons[iconKey] + '</svg>';
              element.replaceChildren(icon);
            }
          }
        });

        const createHeading = [...document.querySelectorAll('h1,h2')].find(item => normalize(item.innerText).includes('NOUVELLE SOIREE'));
        if (createHeading) {
          let card = createHeading;
          for (let i = 0; i < 8 && card && !card.classList.contains('max-w-xl'); i += 1) card = card.parentElement;
          if (card) card.classList.add('pl-native-create-step');
        }

        if (location.pathname.includes('/admin/integrations')) {
          document.querySelectorAll('button').forEach(button => {
            const label = normalize(button.innerText);
            const provider = label.includes('YOUTUBE') ? 'youtube' : label.includes('SPOTIFY') ? 'spotify' : '';
            if (!provider || !label.includes('CONNECTER')) return;
            button.classList.add('pl-native-provider-button');
            button.setAttribute('aria-label', 'Connecter ' + (provider === 'youtube' ? 'YouTube' : 'Spotify'));
            if (button.querySelector('.pl-native-provider-mark')) return;
            [...button.childNodes].forEach(node => { if (node.nodeType === Node.TEXT_NODE) node.remove(); });
            const mark = document.createElement('span');
            mark.className = 'pl-native-provider-mark';
            mark.setAttribute('aria-hidden', 'true');
            mark.innerHTML = provider === 'youtube'
              ? '<svg viewBox="0 0 28 20" width="28" height="20"><rect width="28" height="20" rx="5" fill="#ff0033"/><path d="M11 5.3 20 10l-9 4.7z" fill="white"/></svg>'
              : '<svg viewBox="0 0 28 28" width="28" height="28"><circle cx="14" cy="14" r="14" fill="#1ed760"/><path d="M6 11c5.8-1.6 11.4-.8 16 2" fill="none" stroke="#102617" stroke-width="2" stroke-linecap="round"/><path d="M7.2 14.5c4.9-1.2 9.4-.5 13.2 1.6" fill="none" stroke="#102617" stroke-width="1.8" stroke-linecap="round"/><path d="M8.2 17.7c3.9-.9 7.3-.3 10.2 1.2" fill="none" stroke="#102617" stroke-width="1.6" stroke-linecap="round"/></svg>';
            button.appendChild(mark);
          });
        }
        if (location.pathname.includes('/admin/profil')) {
          document.querySelectorAll('a,button').forEach(element => {
            if (!normalize(element.innerText).includes('CONNEXIONS MUSIQUE')) return;
            element.classList.add('pl-native-music-link');
            element.setAttribute('aria-label', 'Connexions YouTube et Spotify');
            element.setAttribute('title', 'Connexions YouTube et Spotify');
            if (element.querySelector('.pl-native-provider-mark')) return;
            [...element.childNodes].forEach(node => { if (node.nodeType === Node.TEXT_NODE) node.remove(); });
            const youtube = document.createElement('span'); youtube.className = 'pl-native-provider-mark'; youtube.setAttribute('aria-hidden', 'true');
            youtube.innerHTML = '<svg viewBox="0 0 28 20" width="28" height="20"><rect width="28" height="20" rx="5" fill="#ff0033"/><path d="M11 5.3 20 10l-9 4.7z" fill="white"/></svg>';
            const spotify = document.createElement('span'); spotify.className = 'pl-native-provider-mark'; spotify.setAttribute('aria-hidden', 'true');
            spotify.innerHTML = '<svg viewBox="0 0 28 28" width="28" height="28"><circle cx="14" cy="14" r="14" fill="#1ed760"/><path d="M6 11c5.8-1.6 11.4-.8 16 2M7.2 14.5c4.9-1.2 9.4-.5 13.2 1.6M8.2 17.7c3.9-.9 7.3-.3 10.2 1.2" fill="none" stroke="#102617" stroke-width="1.7" stroke-linecap="round"/></svg>';
            element.append(youtube, spotify);
          });
        }
      };

      const installGallery = () => {
        if (window.__partylensNativeGallery) return;
        window.__partylensNativeGallery = true;
        document.addEventListener('click', event => {
          const target = event.target instanceof Element ? event.target : event.target?.parentElement;
          const link = target?.closest('a[href]');
          if (link) {
            try {
              const destination = new URL(link.href, location.href);
              const adminGallery = destination.pathname.match(/^\\/admin\\/([^/]+)\\/galerie\\/?$/);
              if (adminGallery && location.pathname.replace(/\\/$/, '') === '/admin') {
                event.preventDefault(); event.stopPropagation();
                try { sessionStorage.setItem('auth_event_' + adminGallery[1], 'true'); } catch {}
                location.assign('/event/' + adminGallery[1] + '/gallery');
                return;
              }
            } catch {}
          }
          const path = location.pathname;
          const isGalleryPage = /^\\/admin\\/[^/]+\\/galerie(?:\\/|$)/.test(path) || /^\\/event\\/[^/]+\\/gallery(?:\\/|$)/.test(path);
          if (!isGalleryPage) return;
          const card = target?.closest('main .group');
          const source = card?.querySelector('img') || target?.closest('main img');
          if (!source) return;
          const nodes = [...document.querySelectorAll('main .group img')].filter(item => item.getBoundingClientRect().width > 20 && item.getBoundingClientRect().height > 20 && (item.currentSrc || item.src));
          const items = nodes.map(item => item.currentSrc || item.src);
          const index = nodes.indexOf(source);
          if (!items.length || index < 0) return;
          event.preventDefault(); event.stopPropagation();
          window.ReactNativeWebView?.postMessage(JSON.stringify({ type:'partylens-gallery-open', items, index }));
        }, { capture:true });
      };

      if (!window.__partylensNativeHistory) {
        window.__partylensNativeHistory = true;
        const keepOffHome = () => {
          if (location.pathname === '/' || location.pathname === '/index.html') location.replace('/admin');
        };
        const pushState = history.pushState.bind(history);
        const replaceState = history.replaceState.bind(history);
        history.pushState = function(state, title, url) {
          if (url && new URL(url, location.href).pathname === '/') return pushState(state, title, '/admin');
          return pushState(state, title, url);
        };
        history.replaceState = function(state, title, url) {
          if (url && new URL(url, location.href).pathname === '/') return replaceState(state, title, '/admin');
          return replaceState(state, title, url);
        };
        window.addEventListener('popstate', keepOffHome);
        document.addEventListener('click', event => {
          const anchor = (event.target instanceof Element ? event.target : event.target?.parentElement)?.closest('a[href]');
          if (!anchor) return;
          try { if (new URL(anchor.href, location.href).origin === location.origin && new URL(anchor.href, location.href).pathname === '/') { event.preventDefault(); event.stopPropagation(); location.assign('/admin'); } } catch {}
        }, true);
        keepOffHome();
      }

      window.__partylensTranslateVisibleText(); decorate(); installGallery();
      if (!window.__partylensNativeObserver) {
        window.__partylensNativeObserver = new MutationObserver(() => { window.__partylensTranslateVisibleText?.(); decorate(); installGallery(); });
        window.__partylensNativeObserver.observe(document.documentElement, { childList: true, subtree: true });
      }
    } catch (error) { console.warn('PartyLens mobile UI bridge:', error); }
    return true;
  })(); true;`;
}
