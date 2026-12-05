/* ================= 1. الصوت الهادئ المدمج (Web Audio API) ================= */
let audioCtx = null;
let isPlaying = false;
let melodyTimer = null;

function startSoftMusic() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!audioCtx) audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        isPlaying = true;
        document.getElementById('audioToggle').classList.add('visible');
        updateAudioIcon();

        const notes = [261.63, 329.63, 392.00, 493.88, 523.25, 493.88, 392.00, 329.63];
        let step = 0;

        function playNote() {
            if (!isPlaying || !audioCtx) return;
            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(notes[step % notes.length], now);

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(WEDDING_CONFIG.musicVolume, now + 0.15);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

            osc.connect(gain);
            gain.connect(audioCtx.destination);

            osc.start(now);
            osc.stop(now + 2.5);
            step++;
        }

        playNote();
        melodyTimer = setInterval(playNote, WEDDING_CONFIG.musicNoteIntervalMs);
    } catch (e) {
        console.log('Audio blocked or unsupported');
    }
}

function updateAudioIcon() {
    document.getElementById('iconSoundOn').style.display = isPlaying ? 'block' : 'none';
    document.getElementById('iconSoundOff').style.display = isPlaying ? 'none' : 'block';
}

document.getElementById('audioToggle').addEventListener('click', () => {
    if (isPlaying) {
        isPlaying = false;
        clearInterval(melodyTimer);
    } else {
        startSoftMusic();
    }
    updateAudioIcon();
});

/* ================= 2. فتح الظرف والتمرير التلقائي الهادئ ================= */
let autoScrollActive = false;

function createSparkles() {
    const screen = document.getElementById('envelope-screen');
    for (let i = 0; i < 24; i++) {
        const sp = document.createElement('div');
        sp.className = 'sparkle';
        const angle = (Math.PI * 2 * i) / 24;
        const dist = 60 + Math.random() * 180;
        sp.style.left = '50%';
        sp.style.top = '50%';
        sp.style.transition = 'transform 1.4s ease-out, opacity 1.4s ease-out';
        screen.appendChild(sp);

        requestAnimationFrame(() => {
            sp.style.opacity = '1';
            sp.style.transform = `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px) scale(1.4)`;
            setTimeout(() => { sp.style.opacity = '0'; }, 900);
        });
    }
}

function openInvitation() {
    const screen = document.getElementById('envelope-screen');
    if (screen.classList.contains('opening')) return;

    screen.classList.add('opening');
    createSparkles();
    startSoftMusic();

    setTimeout(() => {
        screen.classList.add('opened');
        document.body.classList.remove('locked');
        startGentleAutoScroll();
    }, 1350);
}

function startGentleAutoScroll() {
    setTimeout(() => {
        autoScrollActive = true;
        let lastTime = null;

        function step(timestamp) {
            if (!autoScrollActive) return;
            if (lastTime !== null) {
                const delta = timestamp - lastTime;
                window.scrollBy(0, delta * WEDDING_CONFIG.autoScrollSpeed);
            }
            lastTime = timestamp;

            if ((window.innerHeight + window.scrollY) < document.body.offsetHeight - 10) {
                requestAnimationFrame(step);
            } else {
                autoScrollActive = false;
            }
        }
        requestAnimationFrame(step);
    }, WEDDING_CONFIG.autoScrollDelayMs);
}

['wheel', 'touchstart', 'keydown'].forEach(evt => {
    window.addEventListener(evt, () => { autoScrollActive = false; }, { passive: true });
});

function scrollToNext() {
    autoScrollActive = false;
    document.getElementById('detailsSection').scrollIntoView({ behavior: 'smooth' });
}

/* ================= 3. العد التنازلي ================= */
const weddingTarget = new Date(WEDDING_CONFIG.weddingDateISO).getTime();

function updateCountdown() {
    const now = new Date().getTime();
    const diff = weddingTarget - now;

    if (diff <= 0) {
        document.getElementById('days').textContent = '00';
        document.getElementById('hours').textContent = '00';
        document.getElementById('minutes').textContent = '00';
        document.getElementById('seconds').textContent = '00';
        return;
    }

    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const s = Math.floor((diff % (1000 * 60)) / 1000);

    document.getElementById('days').textContent = String(d).padStart(2, '0');
    document.getElementById('hours').textContent = String(h).padStart(2, '0');
    document.getElementById('minutes').textContent = String(m).padStart(2, '0');
    document.getElementById('seconds').textContent = String(s).padStart(2, '0');
}
updateCountdown();
setInterval(updateCountdown, 1000);

/* ================= 4. إرسال الرسالة للإيميل عبر FormSubmit ================= */
const rsvpForm = document.getElementById('rsvpForm');
const submitBtn = document.getElementById('submitBtn');
const formStatus = document.getElementById('formStatus');

rsvpForm.addEventListener('submit', async function(e) {
    e.preventDefault();

    const name = document.getElementById('guestName').value.trim();
    const message = document.getElementById('guestMessage').value.trim();

    if (!name || !message) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'جاري إرسال تهنئتكم...';
    formStatus.className = 'status-msg';
    formStatus.style.display = 'none';

    try {
        const endpoint = `https://formsubmit.co/ajax/${encodeURIComponent(WEDDING_CONFIG.recipientEmail)}`;
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                _subject: `${WEDDING_CONFIG.emailSubjectPrefix} ${name}`,
                _template: 'table',
                _captcha: 'false',
                'الاسم الكريم': name,
                'رسالة التهنئة وتأكيد الحضور': message,
                'وقت الإرسال': new Date().toLocaleString('ar-EG')
            })
        });

        const result = await response.json();

        if (response.ok && (result.success === 'true' || result.success === true)) {
            formStatus.textContent = 'شكراً لك! وصلت تهنئتك وتأكيد حضورك للعروسين بكل حب ♥';
            formStatus.className = 'status-msg success';
            rsvpForm.reset();
        } else {
            throw new Error('Failed');
        }
    } catch (err) {
        formStatus.textContent = 'حدث خطأ بسيط أثناء الإرسال، يرجى المحاولة مرة أخرى.';
        formStatus.className = 'status-msg error';
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'إرسال';
    }
});