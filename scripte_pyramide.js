const MULTIPLIERS = {
    8: {
        low: [5.6, 0, 0.8, 0.3, 0, 0.3, 0.8, 0, 5.6],
        medium: [13, 0, 1.3, 0.5, 0, 0.5, 1.3, 0, 13],
        high: [29, 0, 2, 0.6, 0, 0.6, 2, 0, 29]
    },
    10: {
        low: [8.9, 0, 1.1, 0.6, 0.3, 0, 0.3, 0.6, 1.1, 0, 8.9],
        medium: [15, 0, 1.6, 0.8, 0.3, 0, 0.3, 0.8, 1.6, 0, 15],
        high: [76, 0, 2.5, 1, 0.3, 0, 0.3, 1, 2.5, 0, 76]
    },
    20: {
        low: createBuckets(20, 18, 0.12),
        medium: createBuckets(20, 30, 0.16),
        high: createBuckets(20, 150, 0.22)
    },
    30: {
        low: createBuckets(30, 22, 0.12),
        medium: createBuckets(30, 40, 0.16),
        high: createBuckets(30, 300, 0.22)
    }
};

const balanceEl = document.getElementById("balance");
const betInput = document.getElementById("betInput");
const riskSelect = document.getElementById("riskSelect");
const rowsSelect = document.getElementById("rowsSelect");
const dropBtn = document.getElementById("dropBtn");
const statusMessage = document.getElementById("statusMessage");
const bucketsRow = document.getElementById("bucketsRow");
const historyList = document.getElementById("historyList");
const canvas = document.getElementById("plinkoCanvas");
const ctx = canvas.getContext("2d");

let balance = window.CoinBank.get();
let pegs = [];
let balls = [];
let bucketBounds = [];

function getRowsCount() {
    return Number(rowsSelect.value);
}

function getRiskLevel() {
    return riskSelect.value;
}

function getCurrentMultipliers() {
    return MULTIPLIERS[getRowsCount()][getRiskLevel()];
}

function updateBalanceDisplay() {
    balance = window.CoinBank.get();
    balanceEl.textContent = balance.toFixed(0);
}

function setStatus(text, tone = "lime") {
    statusMessage.textContent = text;
    statusMessage.style.color = tone === "pink" ? "#ff62c9" : "#dfff00";
}

function buildBoard() {
    const rows = getRowsCount();
    const mults = getCurrentMultipliers();

    const width = canvas.width;
    const height = canvas.height;
    const topMargin = 54;
    const bottomMargin = 42;
    const usableHeight = height - topMargin - bottomMargin;
    const rowGap = usableHeight / rows;
    const colGap = Math.min(44, (width - 120) / (rows + 2));

    pegs = [];
    for (let r = 0; r < rows; r++) {
        const pegsInRow = r + 3;
        const rowWidth = (pegsInRow - 1) * colGap;
        const startX = (width - rowWidth) / 2;
        const y = topMargin + r * rowGap;

        for (let c = 0; c < pegsInRow; c++) {
            pegs.push({
                x: startX + c * colGap,
                y,
                radius: Math.max(4.5, 6.5 - rows * 0.15),
                glow: 0
            });
        }
    }

    // Les cases d'arrivée s'alignent sous la dernière rangée de picots
    const lastRowPegs = rows + 2;
    const bucketsCount = mults.length; // rows + 1
    const lastRowWidth = (lastRowPegs - 1) * colGap;
    const firstPegX = (width - lastRowWidth) / 2;

    bucketBounds = [];
    for (let i = 0; i < bucketsCount; i++) {
        const x1 = firstPegX + i * colGap;
        const x2 = x1 + colGap;
        bucketBounds.push({
            index: i,
            x1,
            x2,
            centerX: (x1 + x2) / 2,
            multiplier: mults[i]
        });
    }

    bucketsRow.style.gridTemplateColumns = `repeat(${bucketsCount}, minmax(0, 1fr))`;
    bucketsRow.innerHTML = "";

    mults.forEach((mult, idx) => {
        const el = document.createElement("div");
        el.className = "bucket";
        el.dataset.index = String(idx);
        el.textContent = `${mult}x`;

        const distFromCenter = Math.abs(idx - (bucketsCount - 1) / 2);
        if (mult >= 10 || distFromCenter >= bucketsCount / 2 - 1) {
            el.classList.add("edge");
        } else if (mult < 1) {
            el.classList.add("mid");
        }

        bucketsRow.appendChild(el);
    });
}

function highlightBucket(index) {
    const el = bucketsRow.querySelector(`.bucket[data-index="${index}"]`);
    if (!el) return;
    el.classList.add("hit");
    setTimeout(() => el.classList.remove("hit"), 360);
}

function addHistoryEntry(bet, mult, payout) {
    const tag = document.createElement("span");
    const net = payout - bet;
    tag.className = `history-tag ${net >= 0 ? "win" : "loss"}`;
    tag.textContent = `${mult}x (${net >= 0 ? "+" : ""}${net.toFixed(0)}$)`;
    historyList.prepend(tag);

    while (historyList.children.length > 8) {
        historyList.removeChild(historyList.lastChild);
    }
}

function spawnBall() {
    balance = window.CoinBank.get();
    const rawBet = Number(betInput.value);
    const bet = Math.floor(rawBet);

    if (!Number.isFinite(bet) || bet <= 0) {
        setStatus("Entre une mise valide supérieure à 0 $.", "pink");
        return;
    }

    if (bet > balance) {
        setStatus("Solde insuffisant pour cette mise.", "pink");
        return;
    }

    balance = window.CoinBank.add(-bet);
    updateBalanceDisplay();
    betInput.value = String(Math.min(bet, Math.max(10, balance)));

    const startX = canvas.width / 2 + (Math.random() - 0.5) * 14;
    const ballRadius = getRowsCount() === 30 ? 7.5 / 2 : 7.5;

    balls.push({
        x: startX,
        y: 18,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 0,
        radius: ballRadius,
        bet,
        settled: false
    });

    setStatus(`Bille lâchée avec ${bet} $ de mise...`, "lime");
}

function settleBall(ball) {
    if (ball.settled) return;
    ball.settled = true;

    let chosen = bucketBounds[0];
    let minDist = Infinity;

    for (const b of bucketBounds) {
        const dist = Math.abs(ball.x - b.centerX);
        if (dist < minDist) {
            minDist = dist;
            chosen = b;
        }
    }

    const payout = Math.round(ball.bet * chosen.multiplier);
    balance = window.CoinBank.add(payout);
    updateBalanceDisplay();
    highlightBucket(chosen.index);
    addHistoryEntry(ball.bet, chosen.multiplier, payout);

    if (payout > ball.bet) {
        setStatus(`Multiplicateur ${chosen.multiplier}x ! Tu gagnes ${payout} $.`, "lime");
    } else if (payout === ball.bet) {
        setStatus(`Multiplicateur ${chosen.multiplier}x : mise remboursée (${payout} $).`, "lime");
    } else {
        setStatus(`Multiplicateur ${chosen.multiplier}x : retour de ${payout} $ sur ${ball.bet} $.`, "pink");
    }
}

function stepPhysics() {
    const gravity = 0.24;
    const bounce = 0.58;
    const floorY = canvas.height - 16;

    for (const peg of pegs) {
        if (peg.glow > 0) peg.glow = Math.max(0, peg.glow - 0.06);
    }

    for (const ball of balls) {
        if (ball.settled) continue;

        ball.vy += gravity;
        ball.x += ball.vx;
        ball.y += ball.vy;

        // Légère traînée horizontale
        ball.vx *= 0.992;

        // Rebond sur les bords du canvas
        if (ball.x - ball.radius < 20) {
            ball.x = 20 + ball.radius;
            ball.vx = Math.abs(ball.vx) * bounce;
        } else if (ball.x + ball.radius > canvas.width - 20) {
            ball.x = canvas.width - 20 - ball.radius;
            ball.vx = -Math.abs(ball.vx) * bounce;
        }

        // Collision avec les picots
        for (const peg of pegs) {
            const dx = ball.x - peg.x;
            const dy = ball.y - peg.y;
            const dist = Math.hypot(dx, dy);
            const minDist = ball.radius + peg.radius;

            if (dist < minDist && dist > 0) {
                const nx = dx / dist;
                const ny = dy / dist;

                // Repousse la bille hors du picot
                ball.x = peg.x + nx * (minDist + 0.5);
                ball.y = peg.y + ny * (minDist + 0.5);

                // Réflexion + légère variation aléatoire pour un vrai rebond Plinko
                const dot = ball.vx * nx + ball.vy * ny;
                ball.vx = (ball.vx - 2 * dot * nx) * bounce + (Math.random() - 0.5) * 1.4;
                ball.vy = (ball.vy - 2 * dot * ny) * bounce;

                if (ball.vy < 1.2) ball.vy = 1.2;
                peg.glow = 1;
            }
        }

        if (ball.y + ball.radius >= floorY) {
            ball.y = floorY - ball.radius;
            settleBall(ball);
        }
    }

    balls = balls.filter((b) => !b.settled);
}

function drawScene() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Picots
    for (const peg of pegs) {
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, peg.radius + peg.glow * 3, 0, Math.PI * 2);
        ctx.fillStyle = peg.glow > 0 ? "rgba(223, 255, 0, 0.28)" : "rgba(199, 180, 223, 0.14)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(peg.x, peg.y, peg.radius, 0, Math.PI * 2);
        ctx.fillStyle = peg.glow > 0.2 ? "#dfff00" : "#e7ddf7";
        ctx.fill();
    }

    // Billes
    for (const ball of balls) {
        ctx.save();
        ctx.shadowColor = "#ff62c9";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#dfff00";
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        ctx.restore();
    }
}

function loop() {
    stepPhysics();
    drawScene();
    requestAnimationFrame(loop);
}

document.querySelectorAll(".chip-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        const mode = btn.dataset.bet;
        if (mode === "half") {
            betInput.value = String(Math.max(10, Math.floor(balance / 2)));
        } else if (mode === "max") {
            betInput.value = String(Math.max(10, balance));
        } else {
            betInput.value = mode;
        }
    });
});

rowsSelect.addEventListener("change", buildBoard);
riskSelect.addEventListener("change", buildBoard);
dropBtn.addEventListener("click", spawnBall);
window.addEventListener("storage", (event) => {
    if (event.key === window.CoinBank.key) updateBalanceDisplay();
});

updateBalanceDisplay();
buildBoard();
loop();

function createBuckets(rows, edgeMultiplier, centerScale) {
    const buckets = [];
    const center = rows / 2;

    for (let index = 0; index <= rows; index++) {
        const distance = Math.abs(index - center);

        if (distance === center) {
            buckets.push(edgeMultiplier);
        } else if (distance <= 1 || distance === center - 1) {
            buckets.push(0);
        } else {
            const progress = distance / center;
            const multiplier = edgeMultiplier * centerScale * progress * progress;
            buckets.push(Number(multiplier.toFixed(1)));
        }
    }

    return buckets;
}