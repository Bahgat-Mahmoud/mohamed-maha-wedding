/* ================= 1. الصوت الهادئ المدمج ================= */
let audioCtx = null;
let isPlaying = false;
let melodyTimer = null;

function startSoftMusic() {
    try {
        clearInterval(melodyTimer);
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
        console.log('Audio blocked');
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

/* ================= 2. فتح الظرف والتمرير السلس بدون تعليق الموبايل ================= */
let autoScrollActive = false;

function createSparkles() {
    const screen = document.getElementById('envelope-screen');
    for (let i = 0; i < 20; i++) {
        const sp = document.createElement('div');
        sp.className = 'sparkle';
        const angle = (Math.PI * 2 * i) / 20;
        const dist = 60 + Math.random() * 160;
        sp.style.left = '50%';
        sp.style.top = '50%';
        sp.style.transition = 'transform 1.3s ease-out, opacity 1.3s ease-out';
        screen.appendChild(sp);

        requestAnimationFrame(() => {
            sp.style.opacity = '1';
            sp.style.transform = `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px) scale(1.3)`;
            setTimeout(() => { sp.style.opacity = '0'; }, 850);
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
    }, 1300);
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

// إيقاف التمرير التلقائي فوراً عند أي لمسة أو كتابة على الموبايل
['wheel', 'touchstart', 'touchmove', 'keydown', 'focusin'].forEach(evt => {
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

/* ================= 4. التسجيل في Google Sheet + إرسال الإيميل + إغلاق الفورم ================= */
const rsvpForm = document.getElementById('rsvpForm');
const submitBtn = document.getElementById('submitBtn');
const formStatus = document.getElementById('formStatus');
const guestNameInput = document.getElementById('guestName');
const guestMessageInput = document.getElementById('guestMessage');

function countWords(text) {
    const cleaned = text.trim();
    if (!cleaned) return 0;
    return cleaned.split(/\s+/).length;
}

[guestNameInput, guestMessageInput].forEach(input => {
    input.addEventListener('input', () => {
        input.setCustomValidity('');
        if (formStatus.classList.contains('error')) {
            formStatus.style.display = 'none';
        }
    });
});

rsvpForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    autoScrollActive = false;

    const name = guestNameInput.value.trim();
    const message = guestMessageInput.value.trim();

    if (countWords(name) < 2) {
        formStatus.textContent = 'يرجى إدخال الاسم ثنائي على الأقل (اسمين أو أكثر).';
        formStatus.className = 'status-msg error';
        formStatus.style.display = 'block';
        guestNameInput.focus();
        return;
    }

    if (countWords(message) < 2) {
        formStatus.textContent = 'يرجى كتابة رسالة لا تقل عن كلمتين.';
        formStatus.className = 'status-msg error';
        formStatus.style.display = 'block';
        guestMessageInput.focus();
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'جاري إرسال وحفظ رسالتكم...';
    formStatus.style.display = 'none';

    try {
        // نستخدم text/plain لتجنب تعليق متصفحات الموبايل بسبب CORS Preflight
        await fetch(WEDDING_CONFIG.googleScriptUrl, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
                'Content-Type': 'text/plain;charset=utf-8'
            },
            body: JSON.stringify({
                name: name,
                message: message
            })
        });

        // إغلاق الفورم وإظهار بطاقة التأكيد بدلاً منه
        rsvpForm.innerHTML = `
            <div style="padding: 24px 12px; text-align: center;">
                <div style="font-size: 2.4rem; color: #b8924a; margin-bottom: 10px;">✓</div>
                <h3 style="font-family: 'Aref Ruqaa', serif; font-size: 1.65rem; color: #4a3525; margin-bottom: 8px;">
                    تم إرسال الرسالة بنجاح
                </h3>
                <p style="font-family: 'Cairo', sans-serif; font-size: 0.98rem; color: #5c4433; line-height: 1.8; margin-bottom: 10px;">
                    شكراً لك يا <strong>${name}</strong>، وصلت تهنئتك للعروسين بكل حب 🤍
                </p>
                <p style="font-family: 'Amiri', serif; font-size: 1.2rem; font-weight: 700; color: #4a3525; background: rgba(184, 146, 74, 0.12); padding: 8px 14px; border-radius: 12px; display: inline-block;">
                    نتشرف بحضورك في الموعد المحدد — الخميس ٢٤ ديسمبر ٢٠٢٦ بعد صلاة العشاء بنادي الشرطة بالزقازيق
                </p>
            </div>
        `;
    } catch (err) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'إرسال';
        formStatus.textContent = 'تعذر الاتصال بالإنترنت، يرجى المحاولة مرة أخرى.';
        formStatus.className = 'status-msg error';
        formStatus.style.display = 'block';
    }
});