/* atom-bg.js
   Background partikel atom/molekul untuk hero beranda (index.html).

   - Titik = partikel, garis tipis = ikatan antar partikel yang berdekatan.
   - Sebagian partikel berupa atom: inti + orbit + elektron yang berputar.
   - Interaksi:
       * Kursor / jari menjadi "atom emas" yang mendorong partikel di sekitarnya
         dan membentuk ikatan kuning dengan partikel yang berdekatan.
       * Klik / ketuk membuat gelombang kejut (riak + dorongan kuat).
       * Sentuhan di HP tetap terbaca saat jari digeser (tidak terputus oleh scroll).
   - Warna mengikuti tema (class "dark-mode" di <html>, diatur oleh theme.js).
   - Berhenti saat hero tidak terlihat.
   - Jika perangkat memakai pengaturan "kurangi gerakan" (di Windows: Animation
     effects dimatikan), gerak otomatis partikel DIPERLAMBAT (lihat
     REDUCED_MOTION_SCALE), tetapi reaksi terhadap kursor/sentuhan tetap jalan
     karena itu gerak yang dipicu oleh pengguna sendiri.
*/
(function () {
    'use strict';

    const canvas = document.getElementById('atom-canvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const hero = canvas.parentElement;
    const root = document.documentElement;
    const TWO_PI = Math.PI * 2;

    const reduceMotion = !!(window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    /* ---------- Pengaturan (silakan diubah) ---------- */
    const MAX_PARTICLES = 80;        // batas jumlah partikel di layar lebar
    const MIN_PARTICLES = 24;        // batas bawah di layar kecil
    const AREA_PER_PARTICLE = 11000; // makin besar = makin sedikit partikel
    const ATOM_RATIO = 0.16;         // porsi partikel yang berbentuk atom (0-1)

    const POINTER_RADIUS = 170;      // jangkauan dorongan kursor/jari (px)
    const POINTER_BOND = 210;        // jarak ikatan kuning ke kursor/jari (px)
    const PUSH_STRENGTH = 1100;      // kekuatan dorongan (makin besar = makin kuat)
    const MAX_PUSH = 260;            // batas kecepatan dorongan (px per detik)
    const BURST_RADIUS = 240;        // jangkauan gelombang kejut saat klik/ketuk (px)
    const BURST_STRENGTH = 360;      // kekuatan gelombang kejut
    const RIPPLE_TIME = 0.7;         // lama riak terlihat (detik)

    // Skala gerak otomatis jika perangkat memakai "kurangi gerakan".
    // 1 = sama seperti biasa, 0.25 = sangat pelan, 0 = diam total.
    const REDUCED_MOTION_SCALE = 0.25;
    const AMBIENT = reduceMotion ? REDUCED_MOTION_SCALE : 1;

    // Warna dalam format "r,g,b"
    const PALETTE = {
        light: { dot: '255,255,255', bond: '255,255,255', nucleus: '255,255,255', orbit: '190,235,255', electron: '255,226,90' },
        dark:  { dot: '127,214,220', bond: '127,214,220', nucleus: '170,215,255', orbit: '110,168,255', electron: '245,215,110' }
    };

    /* ---------- State ---------- */
    let colors = PALETTE.light;
    let particles = [];
    let ripples = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let running = false;
    let rafId = 0;
    let last = 0;
    let clock = 0; // waktu berjalan (detik), untuk animasi atom di kursor
    // cx, cy = posisi di layar; x, y = posisi relatif terhadap hero;
    // alpha = seberapa terlihat efek kursor (0-1, memudar halus)
    const pointer = { cx: 0, cy: 0, x: 0, y: 0, active: false, alpha: 0 };

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function rgba(rgb, alpha) {
        return 'rgba(' + rgb + ',' + alpha + ')';
    }

    function targetCount() {
        // Layar kecil dibuat sedikit lebih rapat supaya tidak terlihat kosong
        const area = width < 600 ? AREA_PER_PARTICLE * 0.7 : AREA_PER_PARTICLE;
        const n = Math.round((width * height) / area);
        return Math.max(MIN_PARTICLES, Math.min(MAX_PARTICLES, n));
    }

    function linkDistance() {
        return width < 600 ? 105 : 135;
    }

    /* ---------- Membuat partikel ---------- */
    function createParticle() {
        const isAtom = Math.random() < ATOM_RATIO;
        const speed = isAtom ? rand(6, 16) : rand(8, 26); // px per detik
        const dir = Math.random() * TWO_PI;
        const p = {
            x: Math.random() * width,
            y: Math.random() * height,
            vx: Math.cos(dir) * speed,
            vy: Math.sin(dir) * speed,
            ex: 0, // dorongan sementara dari kursor
            ey: 0,
            atom: isAtom,
            r: isAtom ? rand(3, 4.5) : rand(1.1, 2.3),
            orbits: []
        };
        if (isAtom) {
            const count = Math.random() < 0.4 ? 2 : 1;
            const baseRot = Math.random() * Math.PI;
            for (let i = 0; i < count; i++) {
                const rx = rand(13, 21);
                p.orbits.push({
                    rx: rx,
                    ry: rx * rand(0.35, 0.5),
                    rot: baseRot + i * (Math.PI / 3),
                    angle: Math.random() * TWO_PI,
                    speed: rand(0.9, 1.7) * (Math.random() < 0.5 ? -1 : 1) // rad per detik
                });
            }
        }
        return p;
    }

    /* ---------- Ukuran canvas ---------- */
    function resize() {
        const rect = hero.getBoundingClientRect();
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        if (w === width && h === height && ratio === dpr) return;

        const oldW = width;
        const oldH = height;
        width = w;
        height = h;
        dpr = ratio;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Geser posisi partikel supaya tidak melompat saat ukuran berubah
        if (oldW && oldH) {
            const sx = w / oldW;
            const sy = h / oldH;
            for (let i = 0; i < particles.length; i++) {
                particles[i].x *= sx;
                particles[i].y *= sy;
            }
        }

        const target = targetCount();
        while (particles.length < target) particles.push(createParticle());
        if (particles.length > target) particles.length = target;

        if (!running) drawFrame();
    }

    /* ---------- Kursor / sentuhan ---------- */
    function syncPointer() {
        // Dihitung ulang dari posisi layar, supaya tetap akurat saat halaman di-scroll
        const rect = hero.getBoundingClientRect();
        pointer.x = pointer.cx - rect.left;
        pointer.y = pointer.cy - rect.top;
    }

    function setPointer(clientX, clientY) {
        pointer.cx = clientX;
        pointer.cy = clientY;
        pointer.active = true;
        syncPointer();
    }

    function clearPointer() {
        pointer.active = false;
    }

    // Gelombang kejut: dorongan kuat sesaat + riak yang melebar
    function burst(x, y) {
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            const dx = p.x - x;
            const dy = p.y - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < BURST_RADIUS * BURST_RADIUS) {
                const d = Math.sqrt(Math.max(d2, 1));
                const k = (1 - d / BURST_RADIUS) * BURST_STRENGTH;
                p.ex += (dx / d) * k;
                p.ey += (dy / d) * k;
            }
        }
        ripples.push({ x: x, y: y, age: 0 });
        if (ripples.length > 6) ripples.shift();
    }

    /* ---------- Gerak ---------- */
    function step(dt) {
        clock += dt;

        // Efek kursor muncul dan memudar dengan halus
        pointer.alpha += ((pointer.active ? 1 : 0) - pointer.alpha) * Math.min(1, dt * 8);
        if (!pointer.active && pointer.alpha < 0.01) pointer.alpha = 0;
        const pushing = pointer.alpha > 0.02;
        if (pushing) syncPointer();

        const damp = Math.exp(-dt * 2.2);
        const R2 = POINTER_RADIUS * POINTER_RADIUS;

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];

            if (pushing) {
                const dx = p.x - pointer.x;
                const dy = p.y - pointer.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < R2 && d2 > 0.01) {
                    const d = Math.sqrt(d2);
                    const push = (1 - d / POINTER_RADIUS) * PUSH_STRENGTH * pointer.alpha * dt;
                    p.ex += (dx / d) * push;
                    p.ey += (dy / d) * push;
                }
            }

            const em = Math.sqrt(p.ex * p.ex + p.ey * p.ey);
            if (em > MAX_PUSH) {
                p.ex *= MAX_PUSH / em;
                p.ey *= MAX_PUSH / em;
            }
            p.ex *= damp;
            p.ey *= damp;

            // AMBIENT memperlambat gerak otomatis (bukan dorongan dari pengguna)
            p.x += (p.vx * AMBIENT + p.ex) * dt;
            p.y += (p.vy * AMBIENT + p.ey) * dt;

            // Memantul di tepi hero
            if (p.x < 0) { p.x = 0; p.vx = Math.abs(p.vx); p.ex = 0; }
            else if (p.x > width) { p.x = width; p.vx = -Math.abs(p.vx); p.ex = 0; }
            if (p.y < 0) { p.y = 0; p.vy = Math.abs(p.vy); p.ey = 0; }
            else if (p.y > height) { p.y = height; p.vy = -Math.abs(p.vy); p.ey = 0; }

            for (let k = 0; k < p.orbits.length; k++) {
                p.orbits[k].angle += p.orbits[k].speed * AMBIENT * dt;
            }
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
            ripples[i].age += dt;
            if (ripples[i].age > RIPPLE_TIME) ripples.splice(i, 1);
        }
    }

    /* ---------- Gambar ---------- */
    function drawFrame() {
        ctx.clearRect(0, 0, width, height);

        const c = colors;
        const link = linkDistance();
        const link2 = link * link;
        const n = particles.length;
        const showPointer = pointer.alpha > 0.02;

        // 1) Ikatan antar partikel
        ctx.lineWidth = 1;
        for (let i = 0; i < n; i++) {
            const p = particles[i];
            for (let j = i + 1; j < n; j++) {
                const q = particles[j];
                const dx = p.x - q.x;
                const dy = p.y - q.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < link2) {
                    const a = (1 - Math.sqrt(d2) / link) * 0.5;
                    ctx.strokeStyle = rgba(c.bond, a.toFixed(3));
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(q.x, q.y);
                    ctx.stroke();
                }
            }
        }

        // 2) Ikatan kuning dari kursor/jari ke partikel di sekitarnya
        if (showPointer) {
            ctx.lineWidth = 1.4;
            for (let i = 0; i < n; i++) {
                const p = particles[i];
                const dx = p.x - pointer.x;
                const dy = p.y - pointer.y;
                const d = Math.sqrt(dx * dx + dy * dy);
                if (d < POINTER_BOND) {
                    const a = (1 - d / POINTER_BOND) * 0.9 * pointer.alpha;
                    ctx.strokeStyle = rgba(c.electron, a.toFixed(3));
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(pointer.x, pointer.y);
                    ctx.stroke();
                }
            }
            ctx.lineWidth = 1;
        }

        // 3) Riak gelombang kejut
        for (let i = 0; i < ripples.length; i++) {
            const r = ripples[i];
            const t = r.age / RIPPLE_TIME;
            ctx.strokeStyle = rgba(c.electron, ((1 - t) * 0.75).toFixed(3));
            ctx.lineWidth = 0.5 + 2.5 * (1 - t);
            ctx.beginPath();
            ctx.arc(r.x, r.y, 12 + t * 200, 0, TWO_PI);
            ctx.stroke();
        }
        ctx.lineWidth = 1;

        // 4) Partikel dan atom
        for (let i = 0; i < n; i++) {
            const p = particles[i];

            if (!p.atom) {
                ctx.fillStyle = rgba(c.dot, 0.85);
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, TWO_PI);
                ctx.fill();
                continue;
            }

            // cahaya lembut di sekitar inti
            ctx.fillStyle = rgba(c.nucleus, 0.14);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 3.2, 0, TWO_PI);
            ctx.fill();

            // lintasan orbit
            ctx.strokeStyle = rgba(c.orbit, 0.45);
            for (let k = 0; k < p.orbits.length; k++) {
                const o = p.orbits[k];
                ctx.beginPath();
                ctx.ellipse(p.x, p.y, o.rx, o.ry, o.rot, 0, TWO_PI);
                ctx.stroke();
            }

            // inti atom
            ctx.fillStyle = rgba(c.nucleus, 0.95);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, TWO_PI);
            ctx.fill();

            // elektron
            ctx.fillStyle = rgba(c.electron, 0.95);
            for (let k = 0; k < p.orbits.length; k++) {
                const o = p.orbits[k];
                const cosA = Math.cos(o.angle);
                const sinA = Math.sin(o.angle);
                const cosR = Math.cos(o.rot);
                const sinR = Math.sin(o.rot);
                const ex = p.x + o.rx * cosA * cosR - o.ry * sinA * sinR;
                const ey = p.y + o.rx * cosA * sinR + o.ry * sinA * cosR;
                ctx.beginPath();
                ctx.arc(ex, ey, 1.8, 0, TWO_PI);
                ctx.fill();
            }
        }

        // 5) Atom emas di posisi kursor/jari
        if (showPointer) {
            const a = pointer.alpha;
            const px = pointer.x;
            const py = pointer.y;

            ctx.fillStyle = rgba(c.electron, (0.18 * a).toFixed(3));
            ctx.beginPath();
            ctx.arc(px, py, 30, 0, TWO_PI);
            ctx.fill();

            const spin = clock * 0.9;
            ctx.strokeStyle = rgba(c.electron, (0.75 * a).toFixed(3));
            for (let k = 0; k < 2; k++) {
                ctx.beginPath();
                ctx.ellipse(px, py, 16, 6.5, spin + k * (Math.PI / 2), 0, TWO_PI);
                ctx.stroke();
            }

            ctx.fillStyle = rgba(c.electron, (0.95 * a).toFixed(3));
            ctx.beginPath();
            ctx.arc(px, py, 3.6, 0, TWO_PI);
            ctx.fill();

            ctx.fillStyle = rgba(c.nucleus, (0.95 * a).toFixed(3));
            for (let k = 0; k < 2; k++) {
                const rot = spin + k * (Math.PI / 2);
                const ang = clock * 4 + k * Math.PI;
                const ex = px + 16 * Math.cos(ang) * Math.cos(rot) - 6.5 * Math.sin(ang) * Math.sin(rot);
                const ey = py + 16 * Math.cos(ang) * Math.sin(rot) + 6.5 * Math.sin(ang) * Math.cos(rot);
                ctx.beginPath();
                ctx.arc(ex, ey, 2, 0, TWO_PI);
                ctx.fill();
            }
        }
    }

    /* ---------- Loop animasi ---------- */
    function frame(now) {
        if (!running) return;
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        step(dt);
        drawFrame();
        rafId = requestAnimationFrame(frame);
    }

    function start() {
        if (running) return;
        running = true;
        last = performance.now();
        rafId = requestAnimationFrame(frame);
    }

    function stop() {
        running = false;
        cancelAnimationFrame(rafId);
    }

    /* ---------- Tema ---------- */
    function updateTheme() {
        colors = root.classList.contains('dark-mode') ? PALETTE.dark : PALETTE.light;
        if (!running) drawFrame();
    }

    /* ---------- Mulai ---------- */
    resize();
    updateTheme();

    new MutationObserver(updateTheme).observe(root, {
        attributes: true,
        attributeFilter: ['class']
    });

    if ('ResizeObserver' in window) {
        new ResizeObserver(resize).observe(hero);
    } else {
        window.addEventListener('resize', resize);
    }

    // Mouse / pena. Sentuhan ditangani terpisah di bawah, karena browser
    // langsung membatalkan pointer event sentuhan begitu halaman mulai di-scroll.
    hero.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'touch') setPointer(e.clientX, e.clientY);
    }, { passive: true });
    hero.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;
        setPointer(e.clientX, e.clientY);
        burst(pointer.x, pointer.y);
    }, { passive: true });
    hero.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'touch') clearPointer();
    });

    // Sentuhan layar: touch event tetap datang saat jari digeser walau halaman ter-scroll
    hero.addEventListener('touchstart', function (e) {
        const t = e.touches[0];
        if (!t) return;
        setPointer(t.clientX, t.clientY);
        burst(pointer.x, pointer.y);
    }, { passive: true });
    hero.addEventListener('touchmove', function (e) {
        const t = e.touches[0];
        if (t) setPointer(t.clientX, t.clientY);
    }, { passive: true });
    hero.addEventListener('touchend', function (e) {
        if (!e.touches.length) clearPointer();
    }, { passive: true });
    hero.addEventListener('touchcancel', clearPointer, { passive: true });

    // Jalankan animasi hanya saat hero terlihat di layar (hemat baterai)
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) start();
            else stop();
        }).observe(hero);
    } else {
        start();
    }

    drawFrame();
    canvas.classList.add('is-ready');
})();
