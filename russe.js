const balanceElement = document.querySelector("#balance");
const wagerElement = document.querySelector("#wager");
const roundElement = document.querySelector("#round-number");
const eventList = document.querySelector("#event-list");
const messageElement = document.querySelector("#game-message");
const playerRevolver = document.querySelector("#player-revolver");
const botRevolver = document.querySelector("#bot-revolver");
const startButton = document.querySelector("#start-button");
const shootSelfButton = document.querySelector("#shoot-self");
const shootBotButton = document.querySelector("#shoot-bot");

let balance = window.CoinBank.get();
let selectedWager = 10;
let wager = 0;
let round = 0;
let playerChambers = [];
let botChambers = [];
let playerIndex = 0;
let botIndex = 0;
let gameActive = false;
let botPlaying = false;

function formatAmount(amount) {
	return new Intl.NumberFormat("fr-CA").format(amount);
}

function makeChambers() {
	const chambers = Array(6).fill(false);
	chambers[Math.floor(Math.random() * 6)] = true;
	return chambers;
}

function renderChambers(containerId, chambers) {
	const container = document.querySelector(containerId);
	container.innerHTML = "";
	chambers.forEach((_, index) => {
		const chamber = document.createElement("span");
		chamber.className = "chamber";
		container.append(chamber);
	});
}

function markUsed(containerId, index, realBullet) {
	const chambers = document.querySelectorAll(`${containerId} .chamber`);
	if (!chambers[index]) return;
	chambers[index].classList.remove("used", "live");
	chambers[index].classList.add(realBullet ? "live" : "used");
}

function markGunCylinder(index, realBullet, owner) {
	const selector = owner === "player" ? "#player-gun-cylinder span" : "#bot-gun-cylinder span";
	const holes = document.querySelectorAll(selector);
	if (!holes[index]) return;
	holes[index].classList.remove("used", "live");
	holes[index].classList.add(realBullet ? "live" : "used");
}

function renderEvents() {
	if (eventList.children.length === 0) {
		const empty = document.createElement("li");
		empty.className = "empty-event";
		empty.textContent = "La partie n’a pas commencé";
		eventList.append(empty);
	}
}

function addEvent(text) {
	const empty = eventList.querySelector(".empty-event");
	if (empty) empty.remove();
	const item = document.createElement("li");
	item.className = "event-item";
	item.innerHTML = text;
	eventList.prepend(item);
}

function render() {
  balance = window.CoinBank.get();
	balanceElement.textContent = formatAmount(balance);
	wagerElement.textContent = `${formatAmount(wager)} ${wager === 1 ? "jeton" : "jetons"}`;
	roundElement.textContent = round === 0 ? "—" : String(round);
	shootSelfButton.disabled = !gameActive || botPlaying;
	shootBotButton.disabled = !gameActive || botPlaying;
	startButton.disabled = gameActive || balance < selectedWager;
	startButton.textContent = gameActive ? "Partie en cours" : "Commencer la partie";
	document.querySelectorAll("[data-bet]").forEach((button) => {
		button.disabled = gameActive;
		const selected = Number(button.dataset.bet) === selectedWager;
		button.classList.toggle("selected", selected);
		button.setAttribute("aria-pressed", String(selected));
	});
}

function startGame() {
	balance = window.CoinBank.get();
	if (gameActive || balance < selectedWager) return;
	balance = window.CoinBank.add(-selectedWager);
	wager = selectedWager;
	round = 1;
	playerChambers = makeChambers();
	botChambers = makeChambers();
	playerIndex = 0;
	botIndex = 0;
	gameActive = true;
	botPlaying = false;
	eventList.innerHTML = "";
	document.querySelectorAll(".gun-cylinder span, .chamber").forEach((hole) => hole.classList.remove("used", "live"));
	renderChambers("#player-chambers", playerChambers);
	renderChambers("#bot-chambers", botChambers);
	messageElement.textContent = "À vous de jouer";
	addEvent("<strong>Partie commencée.</strong> Vous pouvez choisir votre cible.");
	render();
}

function animateShot(owner) {
	const revolverToFire = owner === "bot" ? botRevolver : playerRevolver;
	if (!revolverToFire) return;
	revolverToFire.classList.remove("fire");
	void revolverToFire.offsetWidth;
	revolverToFire.classList.add("fire");
	window.setTimeout(() => revolverToFire.classList.remove("fire"), 450);
}

function endGame(playerWon, reason) {
	gameActive = false;
	botPlaying = false;
	if (playerWon) {
		balance = window.CoinBank.add(wager * 2);
		messageElement.textContent = `Vous gagnez ${formatAmount(wager * 2)} jetons`;
		addEvent(`<strong>Victoire !</strong> ${reason}`);
	} else {
		messageElement.textContent = "Vous avez perdu la partie";
		addEvent(`<strong>Défaite.</strong> ${reason}`);
	}
	wager = 0;
	round = 0;
	startButton.textContent = "Choisir une nouvelle mise";
	render();
}

function firePlayer(target) {
	if (!gameActive || botPlaying) return;
	botPlaying = false;
	const realBullet = playerChambers[playerIndex];
	markUsed("#player-chambers", playerIndex, realBullet);
	markGunCylinder(playerIndex, realBullet, "player");
	playerIndex += 1;
	animateShot("player");

	if (realBullet) {
		if (target === "self") {
			endGame(false, "La vraie balle était dans votre barillet.");
		} else {
			endGame(true, "Vous avez touché le bot avec la vraie balle.");
		}
		return;
	}

	if (target === "self") {
		messageElement.textContent = "Fausse balle. Vous rejouez";
		addEvent("Vous tirez sur vous-même : <strong>fausse balle</strong>. Vous rejouez.");
		round += 1;
		render();
	} else {
		messageElement.textContent = "Fausse balle. Le bot prend la suite";
		addEvent("Vous tirez sur le bot : <strong>fausse balle</strong>. Tour du bot.");
		round += 1;
		botTurn();
	}
}

function botTurn() {
	if (!gameActive) return;
	botPlaying = true;
	render();
	messageElement.textContent = "Le bot réfléchit…";

	window.setTimeout(() => {
		const target = Math.random() < 0.5 ? "bot" : "player";
		messageElement.textContent = target === "bot"
			? "Le bot décide de se tirer dessus…"
			: "Le bot décide de vous tirer dessus…";

		window.setTimeout(() => {
			const realBullet = botChambers[botIndex];
			markUsed("#bot-chambers", botIndex, realBullet);
			markGunCylinder(botIndex, realBullet, "bot");
			botIndex += 1;
			animateShot("bot");

			if (realBullet) {
				messageElement.textContent = target === "bot"
					? "Le bot se tire dessus : vraie balle"
					: "Le bot vous tire dessus : vraie balle";
				window.setTimeout(() => {
					if (target === "bot") {
						endGame(true, "Le bot s’est tiré dessus avec la vraie balle.");
					} else {
						endGame(false, "Le bot vous a touché avec la vraie balle.");
					}
				}, 1100);
				return;
			}

			round += 1;
			if (target === "bot") {
				messageElement.textContent = "Le bot se tire dessus : fausse balle. Il rejoue";
				addEvent("Le bot se tire dessus : <strong>fausse balle</strong>. Il rejoue immédiatement.");
				render();
				window.setTimeout(botTurn, 1200);
			} else {
				botPlaying = false;
				messageElement.textContent = "Le bot vous tire dessus : fausse balle. À vous";
				addEvent("Le bot vous tire dessus : <strong>fausse balle</strong>. À vous de jouer.");
				render();
			}
		}, 1000);
	}, 700);
}

shootSelfButton.addEventListener("click", () => firePlayer("self"));
shootBotButton.addEventListener("click", () => firePlayer("bot"));
startButton.addEventListener("click", startGame);
window.addEventListener("storage", (event) => {
	if (event.key === window.CoinBank.key) render();
});

document.querySelectorAll("[data-bet]").forEach((button) => {
	button.addEventListener("click", () => {
		if (gameActive) return;
		selectedWager = Number(button.dataset.bet);
		render();
	});
});

renderChambers("#player-chambers", Array(6).fill(false));
renderChambers("#bot-chambers", Array(6).fill(false));
renderEvents();
render();
