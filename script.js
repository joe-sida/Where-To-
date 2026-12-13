/* Where To? — site script (homepage slider + blog pages + menu) */

const DESTINATIONS = [
    { name: 'Erta Ale',           page: 'blog1.html' },
    { name: 'Danakil Depression', page: 'blog2.html' },
    { name: 'Dallol',             page: 'blog3.html' },
    { name: 'Lalibela',           page: 'blog4.html' },
    { name: 'Simien Mountains',   page: 'blog5.html' },
    { name: 'Bale Mountains',     page: 'blog6.html' },
    { name: 'East Hararghe',      page: 'blog7.html' },
    { name: 'Gelada',             page: 'blog8.html' },
    { name: 'Wenchi Crater Lake', page: 'blog9.html' },
];

// localStorage can be unavailable (privacy mode, sandboxed frames)
const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ─── Menu ─────────────────────────────────────────────────────── */
function toggleMenu(force) {
    const overlay = document.getElementById('menuOverlay');
    if (!overlay) return;
    const open = typeof force === 'boolean' ? force : !overlay.classList.contains('open');
    overlay.classList.toggle('open', open);
    document.querySelectorAll('.hamburger').forEach(b => b.setAttribute('aria-expanded', open));
}

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') toggleMenu(false);
});

document.addEventListener('DOMContentLoaded', () => {
    // Highlight the current page in the menu
    const here = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.menu-panel ul a').forEach(a => {
        if (a.getAttribute('href') === here) a.classList.add('current');
    });

    if (document.querySelector('.slider .list .item')) initSlider();
    if (document.body.classList.contains('blog')) initBlog(here);
});

/* ─── Homepage slider ─────────────────────────────────────────── */
function initSlider() {
    const slider  = document.querySelector('.slider');
    const items   = [...slider.querySelectorAll('.list .item')];
    const dots    = [...slider.querySelectorAll('.dot')];
    const prevBtn = document.getElementById('prev');
    const nextBtn = document.getElementById('next');
    const playBtn = document.getElementById('autoplay');
    const counter = slider.querySelector('.counter .current');
    const AUTOPLAY_MS = 7000;
    const last = items.length - 1;

    let active = parseInt(store.get('activeSlideIndex'), 10);
    if (isNaN(active) || active < 0 || active > last) active = 0;

    let timer = null;
    let paused = reduceMotion || store.get('sliderPaused') === '1';
    let hovering = false;
    slider.style.setProperty('--autoplay', AUTOPLAY_MS + 'ms');

    let leaveTimer = null;
    let shown = null;
    const setSlider = () => {
        // keep the outgoing slide drawn just long enough to animate out
        if (shown !== null && shown !== active) {
            items.forEach(it => it.classList.remove('leaving'));
            items[shown].classList.add('leaving');
            clearTimeout(leaveTimer);
            leaveTimer = setTimeout(() => items.forEach(it => it.classList.remove('leaving')), 1600);
        }
        shown = active;
        items.forEach((item, i) => {
            const on = i === active;
            item.classList.toggle('active', on);
            item.setAttribute('aria-hidden', !on);
            item.querySelectorAll('a').forEach(a => a.tabIndex = on ? 0 : -1);
        });
        dots.forEach((dot, i) => {
            dot.classList.toggle('seen', i < active);
            dot.classList.remove('active');
            dot.setAttribute('aria-selected', i === active);
        });
        // re-trigger the progress fill animation
        void slider.offsetWidth;
        dots[active] && dots[active].classList.add('active');

        if (counter) {
            counter.textContent = String(active + 1).padStart(2, '0');
            counter.classList.remove('tick');
            void counter.offsetWidth;
            counter.classList.add('tick');
        }
        store.set('activeSlideIndex', active);
        restartTimer();
    };

    const go = (index) => {
        active = (index + items.length) % items.length;  // loops around
        setSlider();
    };
    const next = () => go(active + 1);
    const prev = () => go(active - 1);

    /* autoplay */
    function restartTimer() {
        clearTimeout(timer);
        if (paused || hovering || document.hidden) return;
        timer = setTimeout(next, AUTOPLAY_MS);
    }
    const setPaused = (p) => {
        paused = p;
        slider.classList.toggle('paused', p);
        playBtn.classList.toggle('paused', p);
        playBtn.setAttribute('aria-label', p ? 'Play slideshow' : 'Pause slideshow');
        store.set('sliderPaused', p ? '1' : '0');
        // restart the bar so it matches the timer
        dots[active].classList.remove('active'); void slider.offsetWidth; dots[active].classList.add('active');
        restartTimer();
    };
    playBtn.addEventListener('click', () => setPaused(!paused));

    // pause while reading the card
    slider.querySelectorAll('.details').forEach(d => {
        d.addEventListener('mouseenter', () => { hovering = true; slider.classList.add('paused'); clearTimeout(timer); });
        d.addEventListener('mouseleave', () => {
            hovering = false;
            if (!paused) {
                slider.classList.remove('paused');
                dots[active].classList.remove('active'); void slider.offsetWidth; dots[active].classList.add('active');
            }
            restartTimer();
        });
    });
    document.addEventListener('visibilitychange', restartTimer);

    /* buttons, dots, keys */
    nextBtn.addEventListener('click', next);
    prevBtn.addEventListener('click', prev);
    dots.forEach(dot => dot.addEventListener('click', () => go(+dot.dataset.index)));

    document.addEventListener('keydown', (e) => {
        if (document.getElementById('menuOverlay').classList.contains('open')) return;
        if (e.key === 'ArrowRight') next();
        else if (e.key === 'ArrowLeft') prev();
        else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); setPaused(!paused); }
    });

    /* mouse wheel / trackpad (throttled) */
    let wheelLock = false;
    slider.addEventListener('wheel', (e) => {
        if (wheelLock || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 25) return;
        wheelLock = true;
        (e.deltaY > 0 || e.deltaX > 0) ? next() : prev();
        setTimeout(() => wheelLock = false, 1100);
    }, { passive: true });

    /* touch swipe */
    let sx = 0, sy = 0;
    slider.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    slider.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) dx < 0 ? next() : prev();
    }, { passive: true });

    /* subtle mouse parallax on the discs */
    if (!reduceMotion && window.matchMedia('(pointer: fine)').matches) {
        slider.addEventListener('mousemove', (e) => {
            const x = (e.clientX / window.innerWidth - 0.5) * -30;
            const y = (e.clientY / window.innerHeight - 0.5) * -30;
            slider.style.setProperty('--px', x.toFixed(1) + 'px');
            slider.style.setProperty('--py', y.toFixed(1) + 'px');
        });
    }

    /* disc diameter = screen diagonal, so the circle always covers the view */
    const setDiameter = () => {
        const d = Math.hypot(slider.offsetWidth, slider.offsetHeight);
        document.documentElement.style.setProperty('--diameter', d + 'px');
    };
    setDiameter();
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(setDiameter, 100);
    });

    /* two inner layers per slide for the rotating shapes */
    items.forEach(item => {
        const img = item.querySelector('.image');
        img.insertAdjacentHTML('beforeend', '<span class="lens l1"></span><span class="lens l2"></span>');
    });

    /* give each slide a shuffled shape, never the same twice in a row */
    const SHAPES = ['circle', 'hexagon', 'diamond', 'squircle', 'octagon', 'pentagon'];
    let bag = [];
    let prevShape = null;
    items.forEach(item => {
        if (!bag.length) bag = SHAPES.slice().sort(() => Math.random() - 0.5);
        let i = bag.findIndex(s => s !== prevShape);
        const shape = bag.splice(i, 1)[0];
        item.classList.add('shape-' + shape);
        prevShape = shape;
    });
    // first and last slide meet when looping
    if (items.length > 1 && items[0].className === items[last].className) {
        const s = SHAPES.find(x => !items[last - 1].classList.contains('shape-' + x) && !items[0].classList.contains('shape-' + x));
        items[last].className = items[last].className.replace(/shape-\w+/, 'shape-' + s);
    }

    slider.classList.toggle('paused', paused);
    playBtn.classList.toggle('paused', paused);
    setSlider();

    /* intro: wait for the first image, then spin it in */
    const reveal = () => requestAnimationFrame(() => document.body.classList.add('loaded'));
    const firstUrl = getComputedStyle(items[active].querySelector('.image')).getPropertyValue('--url')
        .match(/url\(['"]?(.*?)['"]?\)/);
    if (firstUrl) {
        const img = new Image();
        img.onload = img.onerror = () => setTimeout(reveal, 250);
        img.src = firstUrl[1];
        setTimeout(reveal, 2500); // never wait forever
    } else reveal();
}

/* ─── Blog pages ─────────────────────────────────────────────── */
function initBlog(here) {
    const idx = DESTINATIONS.findIndex(d => d.page === here);

    // Opening the slider from an article lands on that destination
    if (idx >= 0) {
        store.set('activeSlideIndex', idx);
        document.title = `${DESTINATIONS[idx].name} | Where To?`;
    }

    // Reading progress bar
    const bar = document.createElement('div');
    bar.className = 'read-progress';
    document.body.appendChild(bar);
    const onScroll = () => {
        const h = document.documentElement;
        const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
        bar.style.transform = `scaleX(${Math.min(1, p)})`;
        document.body.classList.toggle('scrolled', h.scrollTop > 40);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Prev / next destination links at the end of the article
    const content = document.querySelector('.glassmorphism .content');
    if (content && idx >= 0) {
        const p = DESTINATIONS[(idx - 1 + DESTINATIONS.length) % DESTINATIONS.length];
        const n = DESTINATIONS[(idx + 1) % DESTINATIONS.length];
        const nav = document.createElement('nav');
        nav.className = 'post-nav';
        nav.innerHTML = `
            <a href="${p.page}" class="prev"><small>← Previous</small><span>${p.name}</span></a>
            <a href="index.html" class="home-link"><small>Back to</small><span>All destinations</span></a>
            <a href="${n.page}" class="next"><small>Next →</small><span>${n.name}</span></a>`;
        content.appendChild(nav);
    }

    // Reveal sections as they scroll into view
    const targets = document.querySelectorAll('.glassmorphism .content > *');
    if ('IntersectionObserver' in window && !reduceMotion) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach(en => {
                if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        targets.forEach(t => { t.classList.add('reveal'); io.observe(t); });
    }

    requestAnimationFrame(() => document.body.classList.add('loaded'));
}
