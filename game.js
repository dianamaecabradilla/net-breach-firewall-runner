/**
 * NET BREACH: Firewall Runner
 * Cyberpunk arcade game using HTML5 Canvas & Web Audio API
 */
(() => {
    // --- DOM References ---
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    const hudScore = document.getElementById('hud-score');
    const hudBest = document.getElementById('hud-best');
    const hudCombo = document.getElementById('hud-combo');
    const hudLevel = document.getElementById('hud-level');
    const hudIntegrity = document.getElementById('hud-integrity');
    const statusIdleMsg = document.getElementById('status-idle-msg');
    const activePowerupsEl = document.getElementById('active-powerups');

    const overlayStart = document.getElementById('overlay-start');
    const overlayPause = document.getElementById('overlay-pause');
    const overlayGameOver = document.getElementById('overlay-gameover');

    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    const btnResume = document.getElementById('btn-resume');
    const btnRestart = document.getElementById('btn-restart');
    const btnRestartPause = document.getElementById('btn-restart-pause');
    const btnSound = document.getElementById('btn-sound');
    const btnFireMobile = document.getElementById('btn-fire-mobile');

    const iconPause = document.getElementById('icon-pause');
    const iconPlay = document.getElementById('icon-play');
    const iconSoundOn = document.getElementById('icon-sound-on');
    const iconSoundOff = document.getElementById('icon-sound-off');

    const goScore = document.getElementById('go-score');
    const goBest = document.getElementById('go-best');
    const goLevel = document.getElementById('go-level');
    const goPackets = document.getElementById('go-packets');
    const goNewBest = document.getElementById('go-new-best');

    // --- Audio Synthesizer (Web Audio API) ---
    class CyberAudio {
        constructor() {
            this.ctx = null;
            this.enabled = true;
        }
        init() {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) this.ctx = new AudioCtx();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        }
        toggle() {
            this.enabled = !this.enabled;
            iconSoundOn.classList.toggle('hidden', !this.enabled);
            iconSoundOff.classList.toggle('hidden', this.enabled);
            if (this.enabled) {
                this.init();
                this.playTone(660, 'sine', 0.08, 0.08);
            }
        }
        playTone(freq, type = 'sine', duration = 0.1, volume = 0.1, slideTo = null) {
            if (!this.enabled || !this.ctx || autopilot) return;
            try {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = type;
                osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
                if (slideTo) {
                    osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
                }
                gain.gain.setValueAtTime(volume, this.ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start();
                osc.stop(this.ctx.currentTime + duration);
            } catch (e) {}
        }
        sfxShoot() {
            this.playTone(880, 'triangle', 0.09, 0.06, 220);
        }
        sfxPacket(combo) {
            const pitch = Math.min(1200, 520 + combo * 45);
            this.playTone(pitch, 'sine', 0.12, 0.09, pitch * 1.35);
        }
        sfxEncryptBreak() {
            this.playTone(300, 'square', 0.12, 0.06, 110);
            setTimeout(() => this.playTone(680, 'triangle', 0.1, 0.06, 980), 40);
        }
        sfxPowerup() {
            this.playTone(440, 'sine', 0.1, 0.09, 660);
            setTimeout(() => this.playTone(660, 'sine', 0.12, 0.09, 880), 70);
            setTimeout(() => this.playTone(880, 'triangle', 0.18, 0.09, 1320), 140);
        }
        sfxHit() {
            this.playTone(160, 'sawtooth', 0.25, 0.14, 48);
        }
        sfxShieldBlock() {
            this.playTone(500, 'triangle', 0.15, 0.1, 260);
        }
        sfxLevelUp() {
            this.playTone(440, 'square', 0.09, 0.05, 554);
            setTimeout(() => this.playTone(554, 'square', 0.09, 0.05, 659), 80);
            setTimeout(() => this.playTone(659, 'square', 0.18, 0.06, 880), 160);
        }
        sfxGameOver() {
            this.playTone(260, 'sawtooth', 0.2, 0.1, 180);
            setTimeout(() => this.playTone(180, 'sawtooth', 0.25, 0.1, 110), 180);
            setTimeout(() => this.playTone(110, 'sawtooth', 0.4, 0.12, 42), 380);
        }
    }

    const audio = new CyberAudio();

    // --- Game State ---
    const STATE = {
        MENU: 'menu',
        PLAYING: 'playing',
        PAUSED: 'paused',
        GAMEOVER: 'gameover'
    };

    let gameState = STATE.MENU;
    let autopilot = false; // the game plays itself while previewed on the portfolio
    let guest = false;     // a visitor's mouse is steering the preview
    let width = 600;
    let height = 700;
    let dpr = 1;
    let lastTime = 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Player & Stats
    const HIGH_SCORE_KEY = 'net_breach_highscore_v1';
    // Storage can be blocked (private mode, strict settings), so never let it break the game
    function loadHighScore() {
        try {
            return parseInt(localStorage.getItem(HIGH_SCORE_KEY), 10) || 0;
        } catch (e) {
            return 0;
        }
    }
    function saveHighScore() {
        try {
            localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
        } catch (e) {}
    }
    let highScore = loadHighScore();
    let score = 0;
    let level = 1;
    let combo = 1;
    let comboTimer = 0;
    let packetsCollected = 0;
    let maxIntegrity = 4;
    let integrity = maxIntegrity;
    let distanceTraveled = 0;

    // Timers & Powerups
    let powerups = {
        shield: 0,   // seconds remaining
        slowmo: 0,
        multiplier: 0
    };

    // Screen Shake & Effects
    let shakeTime = 0;
    let shakeIntensity = 0;
    let gridScrollY = 0;
    let flashAlpha = 0;
    let flashColor = '#ff2a4b';

    // Entities
    let player = {
        x: 300,
        y: 600,
        w: 42,
        h: 28,
        vx: 0,
        speed: 440,
        invuln: 0,
        fireCooldown: 0,
        targetX: null,
        trail: []
    };

    let entities = [];   // firewalls, packets, encrypted nodes, powerups
    let pulses = [];     // player projectiles
    let particles = [];  // explosion/spark particles
    let floatingTexts = [];
    let spawnTimer = 0;

    // Input State
    const keys = {
        left: false,
        right: false,
        fire: false
    };
    let isPointerDown = false;     // mouse button held on the canvas
    let isFireButtonDown = false;  // on-screen pulse button held
    let steerPointerId = null;     // finger currently steering

    function clearInput() {
        keys.left = keys.right = keys.fire = false;
        isPointerDown = false;
        isFireButtonDown = false;
        steerPointerId = null;
        player.targetX = null;
    }

    // --- Resize Handling ---
    function resizeCanvas() {
        const parent = canvas.parentElement;
        const rect = parent.getBoundingClientRect();
        const oldWidth = width;
        width = Math.max(280, Math.floor(rect.width));
        height = Math.max(300, Math.floor(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Keep player in bounds after resize
        player.y = height - 68;
        const scaleX = width / oldWidth;
        player.x = Math.max(player.w, Math.min(width - player.w, player.x * scaleX));
        player.targetX = null;
        player.trail = [];

        // Keep everything in its lane when the width changes
        for (const e of entities) {
            e.x *= scaleX;
            if (e.type === 'firewall') e.w *= scaleX;
        }
        for (const p of pulses) p.x *= scaleX;
    }
    // Also catches layout changes that do not resize the window, such as the HUD wrapping
    new ResizeObserver(resizeCanvas).observe(canvas.parentElement);

    // --- HUD Updates ---
    let shownIntegrity = -1;
    let shownPowerups = null;

    function setText(el, text) {
        if (el.textContent !== text) el.textContent = text;
    }

    function updateHUD() {
        setText(hudScore, Math.floor(score).toLocaleString());
        setText(hudBest, highScore.toLocaleString());
        setText(hudCombo, `x${combo}${powerups.multiplier > 0 ? '★' : ''}`);
        setText(hudLevel, `LV ${String(level).padStart(2, '0')}`);

        // Integrity hearts/cells
        if (integrity !== shownIntegrity) {
            shownIntegrity = integrity;
            hudIntegrity.innerHTML = '';
            for (let i = 0; i < maxIntegrity; i++) {
                const cell = document.createElement('div');
                cell.className = i < integrity
                    ? 'w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-sm bg-cyan-400 shadow-[0_0_8px_#00f3ff] border border-cyan-200 transition-all'
                    : 'w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-sm bg-slate-800 border border-slate-700 opacity-50 transition-all';
                hudIntegrity.appendChild(cell);
            }
        }

        // Active powerups bar
        const activeList = [];
        if (powerups.shield > 0) {
            activeList.push(`<span class="text-cyan-300 flex items-center gap-1">◈ SHIELD ${powerups.shield.toFixed(1)}s</span>`);
        }
        if (powerups.slowmo > 0) {
            activeList.push(`<span class="text-emerald-300 flex items-center gap-1">◷ EMP SLOW ${powerups.slowmo.toFixed(1)}s</span>`);
        }
        if (powerups.multiplier > 0) {
            activeList.push(`<span class="text-amber-300 flex items-center gap-1">✦ 2X DATA ${powerups.multiplier.toFixed(1)}s</span>`);
        }

        if (activeList.length > 0) {
            statusIdleMsg.classList.add('hidden');
        } else {
            statusIdleMsg.classList.remove('hidden');
            setText(statusIdleMsg, gameState === STATE.PLAYING
                ? 'BREACH ACTIVE // AVOID FIREWALLS'
                : gameState === STATE.PAUSED
                    ? 'SYSTEM PAUSED'
                    : gameState === STATE.GAMEOVER
                        ? 'TRACE COMPLETE // CONNECTION LOST'
                        : 'SYS.READY // AWAITING BREACH');
        }
        const powerupHtml = activeList.join('');
        if (powerupHtml !== shownPowerups) {
            shownPowerups = powerupHtml;
            activePowerupsEl.innerHTML = powerupHtml;
        }
    }

    // --- Effects Helpers ---
    function triggerShake(intensity, duration = 0.22) {
        if (reducedMotion.matches) return;
        shakeIntensity = Math.max(shakeIntensity, intensity);
        shakeTime = Math.max(shakeTime, duration);
    }

    function triggerFlash(color, alpha = 0.28) {
        if (reducedMotion.matches) return;
        flashColor = color;
        flashAlpha = alpha;
    }

    function spawnParticles(x, y, color, count = 14, speed = 180) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const mag = (0.35 + Math.random() * 0.85) * speed;
            particles.push({
                x, y,
                vx: Math.cos(angle) * mag,
                vy: Math.sin(angle) * mag,
                life: 0.35 + Math.random() * 0.35,
                maxLife: 0.7,
                size: 2 + Math.random() * 3.5,
                color
            });
        }
    }

    function spawnText(x, y, text, color = '#00f3ff') {
        floatingTexts.push({
            x, y, text, color,
            life: 0.85,
            vy: -55
        });
    }

    // --- Reset & Start ---
    function resetGame() {
        score = 0;
        level = 1;
        combo = 1;
        comboTimer = 0;
        packetsCollected = 0;
        integrity = maxIntegrity;
        distanceTraveled = 0;
        powerups = { shield: 0, slowmo: 0, multiplier: 0 };
        entities = [];
        pulses = [];
        particles = [];
        floatingTexts = [];
        spawnTimer = 0.4;
        shakeTime = 0;
        shakeIntensity = 0;
        flashAlpha = 0;

        player.x = width / 2;
        player.y = height - 68;
        player.vx = 0;
        player.invuln = 0;
        player.fireCooldown = 0;
        player.targetX = null;
        player.trail = [];

        updateHUD();
    }

    function startGame() {
        if (!autopilot) audio.init();
        clearInput();
        resetGame();
        gameState = STATE.PLAYING;
        overlayStart.classList.add('hidden');
        overlayPause.classList.add('hidden');
        overlayGameOver.classList.add('hidden');
        btnPause.classList.remove('hidden');
        iconPause.classList.remove('hidden');
        iconPlay.classList.add('hidden');
        updateHUD();
    }

    function togglePause() {
        if (gameState === STATE.PLAYING) {
            gameState = STATE.PAUSED;
            clearInput();
            overlayPause.classList.remove('hidden');
            iconPause.classList.add('hidden');
            iconPlay.classList.remove('hidden');
            updateHUD();
        } else if (gameState === STATE.PAUSED) {
            gameState = STATE.PLAYING;
            overlayPause.classList.add('hidden');
            iconPause.classList.remove('hidden');
            iconPlay.classList.add('hidden');
            lastTime = performance.now();
            updateHUD();
        }
    }

    function endGame() {
        if (autopilot) {
            startGame();
            return;
        }
        gameState = STATE.GAMEOVER;
        clearInput();
        btnPause.classList.add('hidden');
        audio.sfxGameOver();

        const finalScore = Math.floor(score);
        const isNewBest = finalScore > highScore;
        if (isNewBest) {
            highScore = finalScore;
            saveHighScore();
        }

        goScore.textContent = finalScore.toLocaleString();
        goBest.textContent = highScore.toLocaleString();
        goLevel.textContent = `LV ${String(level).padStart(2, '0')}`;
        goPackets.textContent = String(packetsCollected);
        goNewBest.classList.toggle('hidden', !isNewBest);

        overlayGameOver.classList.remove('hidden');
        updateHUD();
    }

    // --- Spawner ---
    // How fast things fall: 1 is the original speed, lower is easier. Rows are spaced out
    // to match, so slowing down never makes the screen more crowded.
    const PACE = 0.8;

    function spawnWave() {
        const margin = 36;
        const laneCount = width >= 540 ? 6 : 5;
        const laneW = (width - margin * 2) / laneCount;
        const baseSpeed = PACE * (190 + Math.min(280, (level - 1) * 28));

        const roll = Math.random();

        // 1. Firewall Block (60% base chance)
        const numFirewalls = Math.min(
            laneCount - 1,
            roll < 0.35 && level >= 2 ? (level >= 5 ? 3 : 2) : 1
        );

        // Shuffle the lanes, then give the first few to firewalls so none ever share a lane
        const lanes = Array.from({ length: laneCount }, (_, i) => i);
        for (let i = lanes.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
        }
        for (const lane of lanes.slice(0, numFirewalls)) {
            const bw = laneW * 0.78;
            const bh = 22 + Math.random() * 14;
            entities.push({
                type: 'firewall',
                x: margin + lane * laneW + laneW / 2,
                y: -bh,
                w: bw,
                h: bh,
                vy: baseSpeed * (0.95 + Math.random() * 0.15),
                color: '#ff2a4b'
            });
        }

        // Choose a free lane for bonus/pickup
        const freeLanes = lanes.slice(numFirewalls);

        if (freeLanes.length > 0) {
            const pickLane = freeLanes[Math.floor(Math.random() * freeLanes.length)];
            const px = margin + pickLane * laneW + laneW / 2;
            const subRoll = Math.random();

            if (subRoll < 0.48) {
                // Data Packet (Cyan)
                entities.push({
                    type: 'packet',
                    x: px,
                    y: -30,
                    r: 11,
                    vy: baseSpeed * 0.9,
                    phase: Math.random() * Math.PI * 2,
                    color: '#00f3ff'
                });
            } else if (subRoll < 0.84) {
                // Encrypted Node (Magenta - shootable for bonus!)
                entities.push({
                    type: 'encrypted',
                    x: px,
                    y: -36,
                    w: 30,
                    h: 30,
                    vy: baseSpeed * 0.82,
                    rot: 0,
                    color: '#ff007f'
                });
            } else {
                // Zero-Day Power-up (Amber)
                const kinds = ['shield', 'slowmo', 'multiplier'];
                const kind = kinds[Math.floor(Math.random() * kinds.length)];
                entities.push({
                    type: 'powerup',
                    kind,
                    x: px,
                    y: -34,
                    r: 13,
                    vy: baseSpeed * 0.78,
                    phase: 0,
                    color: kind === 'shield' ? '#00f3ff' : (kind === 'slowmo' ? '#00ff9d' : '#ffaa00')
                });
            }
        }
    }

    // --- Shooting ---
    function firePulse() {
        if (gameState !== STATE.PLAYING) return;
        if (player.fireCooldown > 0) return;

        player.fireCooldown = 0.22;
        pulses.push({
            x: player.x,
            y: player.y - player.h * 0.6,
            vy: -720,
            w: 5,
            h: 18
        });
        audio.sfxShoot();
    }

    // --- Effects Update (also runs after game over so the last explosion settles) ---
    function updateEffects(dt) {
        const drag = Math.pow(0.94, dt * 60);

        // Update Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= drag;
            pt.vy *= drag;
            pt.life -= dt;
            if (pt.life <= 0) particles.splice(i, 1);
        }

        // Update Floating Texts
        for (let i = floatingTexts.length - 1; i >= 0; i--) {
            const ft = floatingTexts[i];
            ft.y += ft.vy * dt;
            ft.life -= dt;
            if (ft.life <= 0) floatingTexts.splice(i, 1);
        }

        // Decay screen shake & flash
        if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
        if (shakeTime === 0) shakeIntensity = 0;
        if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
    }

    // --- Hit Test ---
    // Only the body of the ship counts, a circle that fits inside the drawn hull, so
    // grazing something with the nose or a wing tip is safe. Blocks are tested at the
    // angle they are drawn.
    const SHIP_CORE = { y: 2, r: 9 };

    function touchesShip(e) {
        const dx = player.x - e.x;
        const dy = player.y + SHIP_CORE.y - e.y;
        const cos = Math.cos(e.rot || 0);
        const sin = Math.sin(e.rot || 0);
        const gapX = Math.max(0, Math.abs(dx * cos + dy * sin) - e.w / 2);
        const gapY = Math.max(0, Math.abs(dy * cos - dx * sin) - e.h / 2);
        return Math.hypot(gapX, gapY) < SHIP_CORE.r;
    }

    // --- Main Update Loop ---
    function update(dt) {
        if (gameState === STATE.GAMEOVER) updateEffects(dt);
        if (gameState !== STATE.PLAYING) return;

        // Slow-mo factor from EMP power-up
        const timeScale = powerups.slowmo > 0 ? 0.48 : 1.0;
        const worldDt = dt * timeScale;

        // Powerup timers
        if (powerups.shield > 0) powerups.shield = Math.max(0, powerups.shield - dt);
        if (powerups.slowmo > 0) powerups.slowmo = Math.max(0, powerups.slowmo - dt);
        if (powerups.multiplier > 0) powerups.multiplier = Math.max(0, powerups.multiplier - dt);

        // Combo decay
        if (comboTimer > 0) {
            comboTimer -= dt;
            if (comboTimer <= 0) combo = 1;
        }

        // Player invulnerability
        if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
        if (player.fireCooldown > 0) player.fireCooldown = Math.max(0, player.fireCooldown - dt);

        // Distance & Level scaling
        distanceTraveled += worldDt * (160 + level * 18);
        score += worldDt * 10 * (powerups.multiplier > 0 ? 2 : 1);
        const newLevel = 1 + Math.floor(distanceTraveled / 2200);
        if (newLevel > level) {
            level = newLevel;
            audio.sfxLevelUp();
            spawnText(width / 2, height * 0.35, `NODE LV ${String(level).padStart(2, '0')}`, '#ffaa00');
            triggerFlash('#ffaa00', 0.14);
        }

        // Grid scroll
        gridScrollY = (gridScrollY + worldDt * (220 + level * 22)) % 48;

        if (autopilot) steerAutopilot();

        // Player Movement (Keyboard or Pointer)
        if (keys.left) {
            player.targetX = null;
            player.vx = -player.speed;
        } else if (keys.right) {
            player.targetX = null;
            player.vx = player.speed;
        } else if (player.targetX !== null) {
            const diff = player.targetX - player.x;
            player.vx = Math.max(-player.speed * 1.4, Math.min(player.speed * 1.4, diff * 12));
        } else {
            player.vx *= Math.pow(0.78, dt * 60);
        }

        player.x += player.vx * dt;
        const halfW = player.w / 2 + 8;
        if (player.x < halfW) player.x = halfW;
        if (player.x > width - halfW) player.x = width - halfW;

        // Player Trail
        player.trail.push({ x: player.x, y: player.y + 8, alpha: 0.7 });
        if (player.trail.length > 9) player.trail.shift();
        player.trail.forEach(t => t.alpha *= 0.84);

        // Auto-fire if holding space/click
        if (keys.fire || isPointerDown || isFireButtonDown) {
            firePulse();
        }

        // Spawn Entities
        spawnTimer -= worldDt;
        if (spawnTimer <= 0) {
            spawnWave();
            spawnTimer = Math.max(0.46, 1.08 - (level - 1) * 0.065) / PACE;
        }

        // Update Pulses
        for (let i = pulses.length - 1; i >= 0; i--) {
            const p = pulses[i];
            const prevY = p.y;
            p.y += p.vy * dt;

            // Test the whole path covered this frame so shots cannot skip through a
            // target at low frame rates, and hit the closest target first
            let target = null;
            for (const e of entities) {
                if (e.type !== 'encrypted' && e.type !== 'firewall') continue;
                if (e.y + e.h / 2 < 0) continue; // still off screen
                const reach = e.type === 'encrypted' ? 0.65 : 0.5;
                if (Math.abs(p.x - e.x) < e.w * reach &&
                    p.y < e.y + e.h * reach && prevY > e.y - e.h * reach &&
                    (!target || e.y > target.y)) {
                    target = e;
                }
            }

            if (!target) {
                if (p.y < -30) pulses.splice(i, 1);
                continue;
            }

            pulses.splice(i, 1);
            if (target.type === 'encrypted') {
                spawnParticles(target.x, target.y, '#ff007f', 18, 220);
                const pts = 150 * combo * (powerups.multiplier > 0 ? 2 : 1);
                score += pts;
                combo = Math.min(8, combo + 1);
                comboTimer = 4.0;
                spawnText(target.x, target.y - 10, `+${pts}`, '#ff4da6');
                audio.sfxEncryptBreak();
                triggerShake(4, 0.12);
                entities.splice(entities.indexOf(target), 1);
            } else {
                spawnParticles(p.x, target.y + target.h / 2, '#ff2a4b', 5, 110);
            }
        }

        // Update Entities
        for (let i = entities.length - 1; i >= 0; i--) {
            const e = entities[i];
            e.y += e.vy * worldDt;
            if (e.phase !== undefined) e.phase += dt * 5;
            if (e.rot !== undefined) e.rot += dt * 2.2;

            if (e.y > height + 60) {
                entities.splice(i, 1);
                continue;
            }

            // Collision with player
            let collided = false;
            if (e.type === 'firewall' || e.type === 'encrypted') {
                collided = touchesShip(e);
            } else {
                const dist = Math.hypot(e.x - player.x, e.y - player.y);
                collided = dist < (e.r || 12) + 20;
            }

            if (collided) {
                if (e.type === 'packet') {
                    packetsCollected++;
                    const pts = 100 * combo * (powerups.multiplier > 0 ? 2 : 1);
                    score += pts;
                    combo = Math.min(8, combo + 1);
                    comboTimer = 4.0;
                    audio.sfxPacket(combo);
                    spawnParticles(e.x, e.y, '#00f3ff', 12, 160);
                    spawnText(e.x, e.y - 12, `+${pts}`, '#00f3ff');
                    entities.splice(i, 1);
                } else if (e.type === 'powerup') {
                    audio.sfxPowerup();
                    if (e.kind === 'shield') {
                        powerups.shield = 7.0;
                        spawnText(e.x, e.y - 12, 'SHIELD ACTIVE', '#00f3ff');
                    } else if (e.kind === 'slowmo') {
                        powerups.slowmo = 6.0;
                        spawnText(e.x, e.y - 12, 'EMP SLOW-MO', '#00ff9d');
                    } else {
                        powerups.multiplier = 8.0;
                        spawnText(e.x, e.y - 12, '2X DATA BOOST', '#ffaa00');
                    }
                    spawnParticles(e.x, e.y, e.color, 20, 210);
                    entities.splice(i, 1);
                } else if (e.type === 'firewall' || e.type === 'encrypted') {
                    if (player.invuln > 0) continue; // do not waste the shield
                    if (powerups.shield > 0) {
                        // Shield absorbs hit
                        powerups.shield = 0;
                        player.invuln = 0.6;
                        audio.sfxShieldBlock();
                        triggerShake(7, 0.2);
                        triggerFlash('#00f3ff', 0.22);
                        spawnParticles(e.x, e.y, '#00f3ff', 22, 240);
                        spawnText(player.x, player.y - 24, 'BLOCKED', '#00f3ff');
                        entities.splice(i, 1);
                    } else {
                        // Take damage
                        integrity--;
                        combo = 1;
                        comboTimer = 0;
                        player.invuln = 2;
                        audio.sfxHit();
                        triggerShake(12, 0.35);
                        triggerFlash('#ff2a4b', 0.35);
                        spawnParticles(player.x, player.y, '#ff2a4b', 28, 280);
                        spawnText(player.x, player.y - 24, 'INTEGRITY -1', '#ff2a4b');
                        entities.splice(i, 1);

                        if (integrity <= 0) {
                            endGame();
                            return;
                        }
                    }
                }
            }
        }

        updateEffects(dt);
        updateHUD();
    }

    // --- Render Loop ---
    function draw() {
        ctx.save();

        // Apply screen shake
        if (shakeTime > 0 && gameState !== STATE.PAUSED) {
            const dx = (Math.random() - 0.5) * shakeIntensity * 2;
            const dy = (Math.random() - 0.5) * shakeIntensity * 2;
            ctx.translate(dx, dy);
        }

        // Background
        ctx.fillStyle = '#060a13';
        ctx.fillRect(0, 0, width, height);

        // Perspective / Cyber Grid
        ctx.strokeStyle = powerups.slowmo > 0 ? 'rgba(0, 255, 157, 0.14)' : 'rgba(0, 243, 255, 0.08)';
        ctx.lineWidth = 1;

        const spacing = 48;
        ctx.beginPath();
        for (let x = 0; x <= width; x += spacing) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
        }
        for (let y = gridScrollY - spacing; y <= height; y += spacing) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
        }
        ctx.stroke();

        // Glowing Side Rails
        const railGrad = ctx.createLinearGradient(0, 0, 0, height);
        railGrad.addColorStop(0, 'rgba(0, 243, 255, 0.05)');
        railGrad.addColorStop(0.5, 'rgba(0, 243, 255, 0.35)');
        railGrad.addColorStop(1, 'rgba(255, 0, 127, 0.35)');
        ctx.fillStyle = railGrad;
        ctx.fillRect(0, 0, 3, height);
        ctx.fillRect(width - 3, 0, 3, height);

        // Draw Pulses
        for (const p of pulses) {
            ctx.save();
            ctx.shadowColor = '#00f3ff';
            ctx.shadowBlur = 12;
            ctx.fillStyle = '#7ef9ff';
            ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
            ctx.restore();
        }

        // Draw Entities
        for (const e of entities) {
            ctx.save();
            if (e.type === 'firewall') {
                ctx.shadowColor = '#ff2a4b';
                ctx.shadowBlur = 14;
                ctx.fillStyle = 'rgba(255, 42, 75, 0.25)';
                ctx.strokeStyle = '#ff2a4b';
                ctx.lineWidth = 2;
                ctx.beginPath();
                if (ctx.roundRect) ctx.roundRect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h, 4);
                else ctx.rect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h);
                ctx.fill();
                ctx.stroke();

                // Inner hazard stripe
                ctx.fillStyle = '#ff2a4b';
                ctx.fillRect(e.x - e.w / 2 + 6, e.y - 2, e.w - 12, 4);
            } else if (e.type === 'packet') {
                const pulseR = e.r + Math.sin(e.phase) * 2;
                ctx.shadowColor = '#00f3ff';
                ctx.shadowBlur = 16;
                ctx.fillStyle = '#00f3ff';
                ctx.beginPath();
                ctx.arc(e.x, e.y, pulseR * 0.65, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#a6fbff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(e.x, e.y, pulseR, 0, Math.PI * 2);
                ctx.stroke();
            } else if (e.type === 'encrypted') {
                ctx.translate(e.x, e.y);
                ctx.rotate(e.rot);
                ctx.shadowColor = '#ff007f';
                ctx.shadowBlur = 16;
                ctx.fillStyle = 'rgba(255, 0, 127, 0.28)';
                ctx.strokeStyle = '#ff007f';
                ctx.lineWidth = 2;
                ctx.strokeRect(-e.w / 2, -e.h / 2, e.w, e.h);
                ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
                // Core X
                ctx.beginPath();
                ctx.moveTo(-6, -6); ctx.lineTo(6, 6);
                ctx.moveTo(6, -6); ctx.lineTo(-6, 6);
                ctx.stroke();
            } else if (e.type === 'powerup') {
                ctx.translate(e.x, e.y);
                const s = 1 + Math.sin(e.phase) * 0.1;
                ctx.scale(s, s);
                ctx.shadowColor = e.color;
                ctx.shadowBlur = 18;
                ctx.fillStyle = 'rgba(10, 15, 28, 0.9)';
                ctx.strokeStyle = e.color;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(0, 0, e.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = e.color;
                ctx.font = 'bold 12px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const sym = e.kind === 'shield' ? 'S' : (e.kind === 'slowmo' ? 'E' : '2X');
                ctx.fillText(sym, 0, 1);
            }
            ctx.restore();
        }

        // Draw Player Trail
        for (const t of player.trail) {
            ctx.save();
            ctx.globalAlpha = t.alpha * 0.5;
            ctx.fillStyle = powerups.shield > 0 ? '#00f3ff' : '#ff007f';
            ctx.beginPath();
            ctx.moveTo(t.x, t.y - 6);
            ctx.lineTo(t.x - 10, t.y + 12);
            ctx.lineTo(t.x + 10, t.y + 12);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // Draw Player Cyber-Craft
        const blink = player.invuln > 0 && Math.floor(player.invuln * 16) % 2 === 0;
        if (!blink && gameState !== STATE.MENU) {
            ctx.save();
            ctx.translate(player.x, player.y);

            // Shield Bubble
            if (powerups.shield > 0) {
                ctx.shadowColor = '#00f3ff';
                ctx.shadowBlur = 16;
                ctx.strokeStyle = 'rgba(0, 243, 255, 0.85)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, 2, 28, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Ship Hull
            ctx.shadowColor = '#00f3ff';
            ctx.shadowBlur = 18;
            ctx.fillStyle = '#071422';
            ctx.strokeStyle = '#00f3ff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, -18);
            ctx.lineTo(20, 14);
            ctx.lineTo(6, 9);
            ctx.lineTo(0, 15);
            ctx.lineTo(-6, 9);
            ctx.lineTo(-20, 14);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Cockpit Core
            ctx.fillStyle = '#ff007f';
            ctx.beginPath();
            ctx.arc(0, 1, 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }

        // Draw Particles
        for (const pt of particles) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
            ctx.fillStyle = pt.color;
            ctx.shadowColor = pt.color;
            ctx.shadowBlur = 8;
            ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
            ctx.restore();
        }

        // Draw Floating Texts
        for (const ft of floatingTexts) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, ft.life);
            ctx.fillStyle = ft.color;
            ctx.shadowColor = ft.color;
            ctx.shadowBlur = 8;
            ctx.font = 'bold 13px "Orbitron", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
        }

        // Screen Flash
        if (flashAlpha > 0) {
            ctx.fillStyle = flashColor;
            ctx.globalAlpha = flashAlpha;
            ctx.fillRect(0, 0, width, height);
        }

        ctx.restore();
    }

    // --- RAF Loop ---
    function loop(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        update(dt);
        draw();

        requestAnimationFrame(loop);
    }

    // --- Event Listeners ---
    btnStart.addEventListener('click', startGame);
    btnRestart.addEventListener('click', startGame);
    btnRestartPause.addEventListener('click', startGame);
    btnPause.addEventListener('click', togglePause);
    btnResume.addEventListener('click', togglePause);
    btnSound.addEventListener('click', () => audio.toggle());

    // Drop focus after a mouse or touch press so Space fires instead of pressing the button again
    for (const btn of [btnPause, btnSound]) {
        btn.addEventListener('pointerup', () => setTimeout(() => btn.blur(), 0));
    }

    // Keyboard Controls
    window.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const onButton = e.target instanceof HTMLButtonElement;

        // Enter starts or restarts. Space does not, so mashing fire cannot skip the results
        if (e.key === 'Enter' && !e.repeat && !onButton &&
            (gameState === STATE.MENU || gameState === STATE.GAMEOVER)) {
            startGame();
            return;
        }
        if (e.key === 'm' || e.key === 'M') {
            if (!e.repeat) audio.toggle();
            return;
        }
        if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
            if (!e.repeat) togglePause();
            return;
        }
        if (gameState !== STATE.PLAYING) return; // leave menus to the browser

        if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key) && !(e.key === ' ' && onButton)) {
            e.preventDefault();
        }
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
        if (e.key === ' ' && !onButton) {
            keys.fire = true;
            firePulse();
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
        if (e.key === ' ') keys.fire = false;
    });

    // Pointer (Mouse & Touch) Controls on Canvas
    function updatePointerTarget(clientX) {
        const rect = canvas.getBoundingClientRect();
        player.targetX = clientX - rect.left;
    }

    // A mouse steers by hovering and fires while held. A finger steers by dragging,
    // and only the first finger steers so the other hand can hold the pulse button.
    canvas.addEventListener('pointerdown', (e) => {
        if (gameState !== STATE.PLAYING) return;
        audio.init();
        if (e.pointerType === 'mouse') {
            if (e.button !== 0) return;
            isPointerDown = true;
            updatePointerTarget(e.clientX);
            firePulse();
        } else if (steerPointerId === null) {
            steerPointerId = e.pointerId;
            updatePointerTarget(e.clientX);
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        if (gameState !== STATE.PLAYING) return;
        if (e.pointerType === 'mouse' || e.pointerId === steerPointerId) {
            updatePointerTarget(e.clientX);
        }
    });

    function releasePointer(e) {
        if (e.pointerType === 'mouse') isPointerDown = false;
        if (e.pointerId === steerPointerId) steerPointerId = null;
    }
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    btnFireMobile.addEventListener('pointerdown', () => {
        audio.init();
        isFireButtonDown = true;
        firePulse();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
        btnFireMobile.addEventListener(type, () => { isFireButtonDown = false; });
    }
    btnFireMobile.addEventListener('contextmenu', (e) => e.preventDefault());

    // Pause when the player switches away, so keys cannot stick and no lives are lost
    function pauseIfPlaying() {
        clearInput();
        if (gameState === STATE.PLAYING) togglePause();
    }
    window.addEventListener('blur', pauseIfPlaying);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) pauseIfPlaying();
    });

    // --- Portfolio Preview ---
    // Heads for the emptiest column, leaning towards pickups, and shoots what it lines up with
    function steerAutopilot() {
        const isBlock = (e) => e.type === 'firewall' || e.type === 'encrypted';
        let best = player.x;
        let bestCost = Infinity;
        for (let i = 0; i <= 16; i++) {
            const x = 30 + (width - 60) * (i / 16);
            let cost = Math.abs(x - player.x) * 0.02;
            for (const e of entities) {
                const gap = player.y + 30 - e.y;
                if (gap < 0) continue;
                const near = 1 - Math.min(1, gap / height);
                const across = Math.abs(x - e.x);
                if (isBlock(e)) {
                    if (across < (e.w + player.w) / 2 + 8) cost += e.type === 'firewall' || near > 0.6 ? 20 + near * 80 : 0;
                } else if (across < 24) {
                    cost -= 8;
                }
            }
            if (cost < bestCost) {
                bestCost = cost;
                best = x;
            }
        }
        if (!guest) player.targetX = best;
        if (entities.some(e => e.type === 'encrypted' && e.y > 0 && Math.abs(e.x - player.x) < 18)) firePulse();
    }

    if (window.parent !== window) {
        const root = document.documentElement;
        root.classList.add('previewing'); // swipes scroll the portfolio until the game is used

        window.addEventListener('message', (e) => {
            if (e.source !== window.parent) return;
            if (e.data === 'preview') {
                if (gameState === STATE.MENU) {
                    autopilot = true;
                    startGame();
                } else if (autopilot && gameState === STATE.PAUSED) {
                    togglePause();
                }
            } else if (e.data === 'rest') {
                pauseIfPlaying();
            }
        });
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && autopilot && gameState === STATE.PAUSED) togglePause();
        });

        // Hovering steers the preview. A click, tap or key press starts a real run.
        root.addEventListener('pointermove', (e) => { guest = e.pointerType === 'mouse'; });
        root.addEventListener('pointerleave', () => { guest = false; });
        const takeOver = () => {
            root.classList.remove('previewing');
            if (!autopilot) return;
            autopilot = false;
            startGame();
        };
        // A touch may be the start of a page swipe, so it only counts once it becomes a tap
        window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') takeOver(); }, true);
        window.addEventListener('click', takeOver, true);
        window.addEventListener('keydown', (e) => {
            if (!['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'].includes(e.key)) takeOver();
        }, true);
        window.addEventListener('blur', () => root.classList.add('previewing'));
    }

    // --- Boot ---
    window.onload = function () {
        resizeCanvas();
        updateHUD();
        lastTime = performance.now();
        requestAnimationFrame(loop);
    };
})();
