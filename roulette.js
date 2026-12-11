const wheelOrder = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const redNumbers = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const balanceElement = document.querySelector("#balance");
const totalElement = document.querySelector("#wager-total");
const betList = document.querySelector("#bet-list");
const spinButton = document.querySelector("#spin-button");
const clearButton = document.querySelector("#clear-bets");
const wheel = document.querySelector("#roulette-wheel");
const ballOrbit = document.querySelector(".ball-orbit");
const spinMessage = document.querySelector("#spin-message");
const lastResult = document.querySelector("#last-result");

let balance = window.CoinBank.get();
let selectedChip = 1;
let bets = new Map();
let spinning = false;
let ballRotation = 180 / wheelOrder.length;
let ballAnimationFrame = 0;

ballOrbit.style.transform = `rotate(${ballRotation}deg)`;

function numberColor(number) {
  if (number === 0) return "green";
  return redNumbers.has(number) ? "red" : "black";
}

function formatAmount(amount) {
  return new Intl.NumberFormat("fr-CA").format(amount);
}

function formatBet(key) {
  const [type, value] = key.split(":");
  const labels = {
    "number": `Numéro ${value}`,
    "color": value === "red" ? "Rouge" : value === "black" ? "Noir" : "Vert",
    "parity": value === "odd" ? "Impair" : "Pair",
    "half": value === "low" ? "1 à 18" : "19 à 36",
    "dozen": `${value}${value === "1" ? "re" : "e"} douzaine`,
    "column": `Colonne ${value}`
  };
  return labels[type];
}

function drawWheel() {
  const namespace = "http://www.w3.org/2000/svg";
  const center = 150;
  const outerRadius = 142;
  const step = 360 / wheelOrder.length;
  wheel.innerHTML = "";

  const outerRing = document.createElementNS(namespace, "circle");
  outerRing.setAttribute("cx", center);
  outerRing.setAttribute("cy", center);
  outerRing.setAttribute("r", "148");
  outerRing.setAttribute("fill", "#b931d4");
  wheel.append(outerRing);

  wheelOrder.forEach((number, index) => {
    const startAngle = (index * step - 90) * Math.PI / 180;
    const endAngle = ((index + 1) * step - 90) * Math.PI / 180;
    const startX = center + outerRadius * Math.cos(startAngle);
    const startY = center + outerRadius * Math.sin(startAngle);
    const endX = center + outerRadius * Math.cos(endAngle);
    const endY = center + outerRadius * Math.sin(endAngle);
    const sector = document.createElementNS(namespace, "path");
    sector.setAttribute("d", `M ${center} ${center} L ${startX} ${startY} A ${outerRadius} ${outerRadius} 0 0 1 ${endX} ${endY} Z`);
    sector.setAttribute("fill", numberColor(number) === "red" ? "#a9363d" : numberColor(number) === "green" ? "#32724b" : "#17201c");
    sector.setAttribute("stroke", "#874c9d");
    sector.setAttribute("stroke-width", "0.7");
    wheel.append(sector);

    const labelAngle = (index + 0.5) * step - 90;
    const labelRadians = labelAngle * Math.PI / 180;
    const label = document.createElementNS(namespace, "text");
    const labelX = center + 119 * Math.cos(labelRadians);
    const labelY = center + 119 * Math.sin(labelRadians);
    label.setAttribute("x", labelX);
    label.setAttribute("y", labelY);
    label.setAttribute("transform", `rotate(${labelAngle + 90} ${labelX} ${labelY})`);
    label.setAttribute("fill", "#f6edd7");
    label.setAttribute("font-size", "8.5");
    label.setAttribute("font-family", "Georgia, serif");
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("dominant-baseline", "middle");
    label.textContent = number;
    wheel.append(label);
  });

  const hub = document.createElementNS(namespace, "circle");
  hub.setAttribute("cx", center);
  hub.setAttribute("cy", center);
  hub.setAttribute("r", "91");
  hub.setAttribute("fill", "#251137");
  hub.setAttribute("stroke", "#bd4bd5");
  hub.setAttribute("stroke-width", "2");
  wheel.append(hub);

  const innerHub = document.createElementNS(namespace, "circle");
  innerHub.setAttribute("cx", center);
  innerHub.setAttribute("cy", center);
  innerHub.setAttribute("r", "82");
  innerHub.setAttribute("fill", "#34184b");
  innerHub.setAttribute("stroke", "#8c48a8");
  innerHub.setAttribute("stroke-width", "1");
  wheel.append(innerHub);

  const centerMark = document.createElementNS(namespace, "circle");
  centerMark.setAttribute("cx", center);
  centerMark.setAttribute("cy", center);
  centerMark.setAttribute("r", "12");
  centerMark.setAttribute("fill", "#110A24");
  centerMark.setAttribute("stroke", "#D8FF00");
  centerMark.setAttribute("stroke-width", "2");
  wheel.append(centerMark);
}

function drawNumberGrid() {
  const grid = document.querySelector("#number-grid");
  for (let number = 1; number <= 36; number += 1) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = `number-cell ${numberColor(number)}`;
    cell.dataset.bet = `number:${number}`;
    cell.setAttribute("aria-label", `Miser sur le ${number}`);
    cell.style.gridColumn = String(Math.ceil(number / 3));
    cell.style.gridRow = String(3 - ((number - 1) % 3));
    cell.textContent = number;
    grid.append(cell);
  }
}

function render() {
  balance = window.CoinBank.get();
  balanceElement.textContent = formatAmount(balance);
  const wagerTotal = [...bets.values()].reduce((sum, amount) => sum + amount, 0);
  totalElement.textContent = `${formatAmount(wagerTotal)} ${wagerTotal === 1 ? "jeton" : "jetons"}`;
  document.querySelector("#bet-count").textContent = bets.size;
  betList.innerHTML = "";

  if (bets.size === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-slip";
    empty.textContent = "Aucune mise pour l’instant";
    betList.append(empty);
  } else {
    for (const [key, amount] of bets) {
      const item = document.createElement("li");
      item.className = "bet-item";
      const label = document.createElement("span");
      const value = document.createElement("strong");
      label.textContent = formatBet(key);
      value.textContent = `${formatAmount(amount)} jet. `;
      item.append(label, value);
      betList.append(item);
    }
  }

  document.querySelectorAll("[data-bet]").forEach((button) => {
    const amount = bets.get(button.dataset.bet) || 0;
    button.classList.toggle("has-bet", amount > 0);
    button.disabled = spinning || balance < selectedChip;
    button.setAttribute("aria-pressed", String(amount > 0));
    if (amount > 0) button.title = `Mise actuelle : ${formatAmount(amount)} jetons`;
    else button.removeAttribute("title");
  });
  document.querySelectorAll("[data-chip]").forEach((button) => {
    button.disabled = spinning;
  });
  spinButton.disabled = spinning || bets.size === 0;
  clearButton.disabled = spinning || bets.size === 0;
}

function placeBet(key) {
  balance = window.CoinBank.get();
  if (spinning || balance < selectedChip) return;
  balance = window.CoinBank.add(-selectedChip);
  bets.set(key, (bets.get(key) || 0) + selectedChip);
  spinMessage.textContent = "Mise ajoutée à la table";
  render();
}

function clearBets() {
  if (spinning) return;
  balance = window.CoinBank.add([...bets.values()].reduce((sum, amount) => sum + amount, 0));
  bets.clear();
  spinMessage.textContent = "La table est à vous";
  render();
}

function betWins(key, number) {
  const [type, value] = key.split(":");
  if (type === "number") return number === Number(value);
  if (type === "color") return number !== 0 && numberColor(number) === value;
  if (type === "parity") return number !== 0 && (number % 2 === 0 ? "even" : "odd") === value;
  if (type === "half") return value === "low" ? number >= 1 && number <= 18 : number >= 19 && number <= 36;
  if (type === "dozen") return number > 0 && Math.ceil(number / 12) === Number(value);
  if (type === "column") return number > 0 && ((number - 1) % 3) + 1 === Number(value);
  return false;
}

function payoutOdds(key) {
  const type = key.split(":")[0];
  if (type === "number") return 35;
  if (type === "dozen" || type === "column") return 2;
  return 1;
}

function animateBall(startRotation, endRotation, duration) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    ballOrbit.style.transform = `rotate(${endRotation}deg)`;
    return;
  }

  const startedAt = performance.now();
  const rotationDelta = endRotation - startRotation;
  const animateFrame = (now) => {
    const progress = Math.min((now - startedAt) / duration, 1);
    const easedProgress = 1 - Math.pow(1 - progress, 3);
    ballOrbit.style.transform = `rotate(${startRotation + rotationDelta * easedProgress}deg)`;

    if (progress < 1) {
      ballAnimationFrame = window.requestAnimationFrame(animateFrame);
    } else {
      ballAnimationFrame = 0;
      ballOrbit.style.transform = `rotate(${endRotation}deg)`;
    }
  };

  ballAnimationFrame = window.requestAnimationFrame(animateFrame);
}

function spin() {
  if (spinning || bets.size === 0) return;
  spinning = true;
  ballOrbit.classList.add("spinning");
  spinButton.disabled = true;
  spinMessage.textContent = "La bille tourne…";
  lastResult.textContent = "Les jeux sont faits.";

  const result = Math.floor(Math.random() * 37);
  const startRotation = ballRotation;
  const endRotation = startRotation + 360 * 6;
  ballRotation = endRotation;
  animateBall(startRotation, endRotation, 4000);

  window.setTimeout(() => {
    let returned = 0;
    const winningBets = [];
    for (const [key, amount] of bets) {
      if (betWins(key, result)) {
        returned += amount * (payoutOdds(key) + 1);
        winningBets.push(formatBet(key));
      }
    }
    balance = window.CoinBank.add(returned);
    bets.clear();
    spinning = false;
    if (ballAnimationFrame) {
      window.cancelAnimationFrame(ballAnimationFrame);
      ballAnimationFrame = 0;
    }
    ballOrbit.style.transform = `rotate(${ballRotation}deg)`;
    ballOrbit.classList.remove("spinning");

    const color = numberColor(result);
    spinMessage.textContent = `La bille s’arrête sur le ${result} ${color === "red" ? "rouge" : color === "black" ? "noir" : "vert"}`;
    if (winningBets.length > 0) {
      lastResult.innerHTML = `<strong>${formatAmount(returned)} jetons rendus.</strong> Gagné : ${winningBets.join(", ")}.`;
    } else {
      lastResult.innerHTML = `<strong>Aucun gain.</strong> Le ${result} ${color === "red" ? "rouge" : color === "black" ? "noir" : "vert"} remporte le tour.`;
    }
    render();
  }, 4300);
}

document.querySelectorAll("[data-chip]").forEach((button) => {
  button.addEventListener("click", () => {
    selectedChip = Number(button.dataset.chip);
    document.querySelectorAll("[data-chip]").forEach((chip) => {
      const selected = chip === button;
      chip.classList.toggle("selected", selected);
      chip.setAttribute("aria-pressed", String(selected));
    });
    render();
  });
});

clearButton.addEventListener("click", clearBets);
spinButton.addEventListener("click", spin);
window.addEventListener("storage", (event) => {
  if (event.key === window.CoinBank.key) render();
});
drawWheel();
drawNumberGrid();
document.querySelectorAll("[data-bet]").forEach((button) => {
  button.addEventListener("click", () => placeBet(button.dataset.bet));
});
render();
