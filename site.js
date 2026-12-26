// wt site runtime: hero player, carousels, offscreen video pausing, side-nav
// scroll spy. Idempotent: wtInit(root) only wires elements it hasn't seen,
// so the editor can call it again after re-rendering.
(function () {
    var ICONS = {
        play: '<svg viewBox="0 0 24 24"><path d="M8 5.14v13.72L19 12 8 5.14z"/></svg>',
        pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
        unmuted: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
        muted: '<svg viewBox="0 0 24 24"><path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>',
        fullscreen: '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>'
    };
    var isTouch = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;

    function once(el, key) {
        if (el['__wt_' + key]) return false;
        el['__wt_' + key] = true;
        return true;
    }

    function fullscreen(v) {
        if (v.requestFullscreen) v.requestFullscreen();
        else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
        else if (v.webkitRequestFullscreen) v.webkitRequestFullscreen();
    }

    function initHero(hero) {
        var v = hero.querySelector('video');
        var bar = hero.querySelector('.vc-bar');
        if (!v || !bar || !once(hero, 'hero')) return;
        var playBtn = bar.querySelector('.vc-play');
        var muteBtn = bar.querySelector('.vc-mute');
        var fsBtn = bar.querySelector('.vc-fs');
        var seek = bar.querySelector('.vc-seek');
        fsBtn.innerHTML = ICONS.fullscreen;
        fsBtn.addEventListener('click', function () { fullscreen(v); });
        var timer;
        hero.addEventListener('touchstart', function () {
            hero.classList.add('controls-visible');
            clearTimeout(timer);
            timer = setTimeout(function () { hero.classList.remove('controls-visible'); }, 3000);
        }, {passive: true});
        function refresh() {
            playBtn.innerHTML = v.paused ? ICONS.play : ICONS.pause;
            playBtn.setAttribute('aria-label', v.paused ? 'Play' : 'Pause');
            muteBtn.innerHTML = v.muted ? ICONS.muted : ICONS.unmuted;
            muteBtn.setAttribute('aria-label', v.muted ? 'Unmute' : 'Mute');
        }
        playBtn.addEventListener('click', function () {
            if (v.paused) v.play().catch(function () {}); else v.pause();
        });
        muteBtn.addEventListener('click', function () { v.muted = !v.muted; refresh(); });
        v.addEventListener('play', refresh);
        v.addEventListener('pause', refresh);
        v.addEventListener('timeupdate', function () {
            if (!v.duration) return;
            var f = v.currentTime / v.duration;
            seek.value = Math.round(f * 1000);
            seek.style.setProperty('--vc-progress', (f * 100) + '%');
        });
        seek.addEventListener('input', function () {
            if (v.duration) v.currentTime = (seek.value / 1000) * v.duration;
            seek.style.setProperty('--vc-progress', (seek.value / 10) + '%');
        });
        // No autoplay attribute in the markup (iOS would start it before
        // scripts run); start it here on non-touch devices only.
        if (!isTouch && v.dataset.autoplay !== 'false') v.play().catch(function () {});
        refresh();
    }

    // Photos and videos of different shapes share one frame, shaped like the
    // first slide, so the carousel doesn't jump in height between slides.
    function frameSlides(carousel, slides) {
        var media = slides.map(function (s) { return s.querySelector('img, video'); }).filter(Boolean);
        if (media.length < 2) return;
        var first = media[0];
        function size(m) { return m.tagName === 'IMG' ? [m.naturalWidth, m.naturalHeight] : [m.videoWidth, m.videoHeight]; }
        function apply() {
            var wh = size(first);
            if (!wh[0] || !wh[1]) return;
            carousel.style.setProperty('--wt-ar', wh[0] + ' / ' + wh[1]);
            carousel.classList.add('wt-framed');
        }
        if (size(first)[0]) apply();
        else first.addEventListener(first.tagName === 'IMG' ? 'load' : 'loadedmetadata', apply, {once: true});
    }

    function initCarousel(carousel) {
        var track = carousel.querySelector('.carousel-track');
        var dotsWrap = carousel.querySelector('.carousel-dots');
        if (!track || !once(carousel, 'carousel')) return;
        var slides = Array.prototype.slice.call(track.querySelectorAll(':scope > .carousel-slide'));
        frameSlides(carousel, slides);
        var dots = [];
        if (dotsWrap) {
            dotsWrap.innerHTML = '';
            slides.forEach(function (_, i) {
                var dot = document.createElement('button');
                dot.setAttribute('aria-label', 'Slide ' + (i + 1));
                dot.addEventListener('click', function () {
                    track.scrollTo({left: i * track.clientWidth, behavior: 'smooth'});
                });
                dotsWrap.appendChild(dot);
                dots.push(dot);
            });
        }
        function current() { return Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); }
        function update() {
            var i = current();
            dots.forEach(function (d, j) { d.classList.toggle('active', j === i); });
            slides.forEach(function (slide, j) {
                var v = slide.querySelector('video');
                if (!v) return;
                if (j === i) { if (v.autoplay && v.paused) v.play().catch(function () {}); }
                else if (!v.paused) v.pause();
            });
        }
        var prev = carousel.querySelector('.carousel-btn.prev');
        var next = carousel.querySelector('.carousel-btn.next');
        if (prev) prev.addEventListener('click', function () {
            track.scrollTo({left: (current() - 1) * track.clientWidth, behavior: 'smooth'});
        });
        if (next) next.addEventListener('click', function () {
            track.scrollTo({left: (current() + 1) * track.clientWidth, behavior: 'smooth'});
        });
        track.addEventListener('scroll', update, {passive: true});
        update();
    }

    var observer = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            var v = entry.target;
            if (!entry.isIntersecting) { if (!v.paused) v.pause(); return; }
            if (!(v.autoplay && v.muted && v.paused)) return;
            var slide = v.closest('.carousel-slide');
            var track = v.closest('.carousel-track');
            if (slide && track) {
                var idx = Array.prototype.indexOf.call(track.children, slide);
                if (idx !== Math.round(track.scrollLeft / Math.max(1, track.clientWidth))) return;
            }
            v.play().catch(function () {});
        });
    }, {threshold: 0.25}) : null;

    // YouTube: a thumbnail link until clicked, then the privacy-enhanced
    // player (youtube-nocookie.com), so the page makes no request to YouTube
    // before the visitor asks to play. Not wired in the editor.
    function initYouTube(a) {
        if (document.body.classList.contains('wt-editing') || !once(a, 'yt')) return;
        a.addEventListener('click', function (e) {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
            e.preventDefault();
            var start = parseInt(a.getAttribute('data-start'), 10);
            var f = document.createElement('iframe');
            f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(a.getAttribute('data-yt'))
                + '?autoplay=1&rel=0&playsinline=1' + (start > 0 ? '&start=' + start : '');
            f.title = a.getAttribute('aria-label') || 'YouTube video';
            f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
            f.setAttribute('allowfullscreen', '');
            f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            var box = document.createElement('div');
            box.className = 'yt-frame';
            box.appendChild(f);
            a.parentNode.replaceChild(box, a);
        });
    }

    function initNav() {
        var links = document.querySelectorAll('.side-nav a');
        if (!links.length) return;
        var targets = Array.prototype.map.call(links, function (a) {
            return document.getElementById(a.getAttribute('href').slice(1));
        });
        var marker = window.innerHeight * 0.35;
        var cur = 0;
        for (var i = 0; i < targets.length; i++) {
            if (targets[i] && targets[i].getBoundingClientRect().top <= marker) cur = i;
        }
        for (var j = 0; j < links.length; j++) links[j].classList.toggle('active', j === cur);
    }

    window.wtInit = function (root) {
        root = root || document;
        root.querySelectorAll('.hero').forEach(initHero);
        root.querySelectorAll('.carousel').forEach(initCarousel);
        root.querySelectorAll('a.yt-frame[data-yt]').forEach(initYouTube);
        if (observer) {
            root.querySelectorAll('video[autoplay]').forEach(function (v) {
                if (once(v, 'observed')) observer.observe(v);
            });
        }
        initNav();
    };

    window.addEventListener('scroll', initNav, {passive: true});
    window.addEventListener('resize', initNav);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { window.wtInit(); });
    } else {
        window.wtInit();
    }
})();
