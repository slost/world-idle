import {
	UPGRADES,
	applyInternTick,
	applyPrestige,
	applySolve,
	buyUpgrade,
	canBuy,
	canPrestige,
	upgradeById,
	crowCooldownMs,
	defaultVault,
	describeUpgrade,
	goldenChance,
	internIntervalMs,
	levelOf,
	maxGuesses,
	nextWordDelayMs,
	prestigeCost,
	rollLength,
	sanitizeVault,
	scribeIntervalMs,
	solvePay,
	upgradeCost,
} from "./economy.js";
import {
	electHostId,
	cleanName,
	cleanPassword,
	connectRoom,
} from "./net.js";
import {
	avatarHue,
	cleanGuessWord,
	cleanPattern,
	guessAdvanced,
	initials,
} from "./roster.js";
import { loadName, loadVault, roomKey, saveName, saveVault, soloKey } from "./storage.js";
import {
	filterAnswers,
	isAllowedGuess,
	keyboardMarks,
	missingGreens,
	pickAnswer,
	scoreGuess,
	suggestAnswer,
	vowelsIn,
} from "./wordle.js";

const $ = (id) => document.getElementById(id);

const state = {
	mode: "lobby",
	name: "Guest",
	password: "",
	net: null,
	vault: defaultVault(),
	board: null,
	busy: false,
	message: "",
	hint: "",
	toast: "",
	scribeAt: 0,
	crowAt: 0,
	internAt: 0,
	nextBoardAt: 0,
	undoLeft: 0,
	saveKey: soloKey(),
	isHost: true,
	guessSeq: 0,
	lastGuess: null,
	seenGuess: new Map(),
	rosterSig: "",
	shopSig: "",
};

function now() {
	return Date.now();
}

function setToast(text) {
	state.toast = text;
	render();
	clearTimeout(setToast.timer);
	setToast.timer = setTimeout(() => {
		state.toast = "";
		render();
	}, 2200);
}

function persist() {
	saveVault(state.saveKey, state.vault);
}

function publishVault() {
	persist();
	if (state.net && state.isHost) {
		state.net.vaultState.set(sanitizeVault(state.vault));
	}
}

function amHost() {
	if (!state.net) return true;
	return electHostId(state.net, state.vault) === state.net.userId;
}

function onlineIdsInclude(userId) {
	if (!state.net) return false;
	return state.net.userId === userId || Boolean(state.net.room.getUsers()[userId]);
}

function refreshHostFlag() {
	state.isHost = amHost();
	if (state.net && state.isHost && state.vault.hostId !== state.net.userId) {
		state.vault = sanitizeVault({ ...state.vault, hostId: state.net.userId, rev: state.vault.rev + 1 });
		publishVault();
	}
}

function emptyLocked(length) {
	return Array(length).fill("");
}

function dealBoard() {
	const length = rollLength(state.vault);
	const answer = pickAnswer(length, Math.random, state.vault.recent);
	const golden = Math.random() < goldenChance(state.vault);
	const locked = emptyLocked(length);
	const free = Math.min(levelOf(state.vault, "freeink"), length);
	const spots = [...Array(length).keys()];
	for (let i = 0; i < free; i += 1) {
		const pick = spots.splice(Math.floor(Math.random() * spots.length), 1)[0];
		locked[pick] = answer[pick];
	}
	state.board = {
		length,
		answer,
		golden,
		guesses: [],
		current: "",
		locked,
		status: "play",
		startedAt: now(),
	};
	state.undoLeft = levelOf(state.vault, "undo");
	state.hint = "";
	state.message = golden ? "A golden word is on the desk." : "";
	state.scribeAt = now() + (scribeIntervalMs(state.vault) || 0);
	state.crowAt = now();
	state.nextBoardAt = 0;
	publishProfile();
	render();
}

function currentGuessPrefix() {
	const board = state.board;
	let text = "";
	for (let i = 0; i < board.length; i += 1) {
		text += board.locked[i] || board.current[i] || "";
	}
	return text;
}

function fillCurrentFromLocked() {
	const board = state.board;
	const chars = [];
	for (let i = 0; i < board.length; i += 1) {
		chars[i] = board.locked[i] || "";
	}
	let cursor = 0;
	for (const letter of board.current) {
		while (cursor < board.length && chars[cursor]) cursor += 1;
		if (cursor >= board.length) break;
		chars[cursor] = letter;
		cursor += 1;
	}
	return chars;
}

function typeLetter(letter) {
	const board = state.board;
	if (!board || board.status !== "play" || state.busy) return;
	const filled = fillCurrentFromLocked().filter(Boolean).length;
	if (filled >= board.length) return;
	board.current += letter;
	render();
}

function eraseLetter() {
	const board = state.board;
	if (!board || board.status !== "play" || state.busy) return;
	board.current = board.current.slice(0, -1);
	render();
}

function revealLetter(count = 1) {
	const board = state.board;
	if (!board || board.status !== "play") return;
	for (let n = 0; n < count; n += 1) {
		const spots = missingGreens(board.answer, board.locked);
		if (!spots.length) return;
		const index = spots[Math.floor(Math.random() * spots.length)];
		board.locked[index] = board.answer[index];
	}
	render();
}

function submitGuess() {
	const board = state.board;
	if (!board || board.status !== "play" || state.busy) return;
	const chars = fillCurrentFromLocked();
	if (chars.some((letter) => !letter)) {
		shake("Need a full word.");
		return;
	}
	const word = chars.join("");
	if (!isAllowedGuess(word)) {
		shake("That word is not in the dictionary.");
		return;
	}
	const marks = scoreGuess(word, board.answer);
	board.guesses.push({ word, marks });
	board.current = "";
	announceGuess(word, marks);
	for (let i = 0; i < marks.length; i += 1) {
		if (marks[i] === "correct") board.locked[i] = word[i];
	}
	if (word === board.answer) {
		finishBoard(true);
		return;
	}
	if (board.guesses.length >= maxGuesses(state.vault)) {
		finishBoard(false);
		return;
	}
	publishProfile();
	render();
}

function shake(text) {
	state.message = text;
	render();
	$("board")?.classList.remove("shake");
	void $("board")?.offsetWidth;
	$("board")?.classList.add("shake");
}

function finishBoard(won) {
	const board = state.board;
	board.status = won ? "won" : "lost";
	state.busy = true;
	const lucky = won && Math.random() < levelOf(state.vault, "lucky") * 0.08;
	const report = {
		name: state.name,
		word: board.answer,
		length: board.length,
		guessesUsed: board.guesses.length,
		won,
		golden: board.golden,
		lucky,
	};
	if (!state.net || state.isHost) {
		applyReport(report);
	} else {
		state.net.solveAction.send(report, { target: electHostId(state.net, state.vault) });
		const preview = solvePay(state.vault, report);
		setToast(won ? `Sent solve · about ${preview} coins` : `Board missed · salvaging coins`);
	}
	state.message = won ? "Cracked." : `The word was ${board.answer.toUpperCase()}.`;
	state.nextBoardAt = now() + nextWordDelayMs(state.vault);
	publishProfile();
	render();
}

function applyReport(report) {
	const result = applySolve(state.vault, report);
	state.vault = result.vault;
	publishVault();
	if (report.won && state.net) {
		state.net.echoAction.send({ from: state.net.userId, letters: levelOf(state.vault, "echo") });
	}
	setToast(`${report.won ? "+" : "+"}${result.pay} coins`);
}

function undoGuess() {
	const board = state.board;
	if (!board || board.status !== "play" || !board.guesses.length || state.undoLeft <= 0) return;
	board.guesses.pop();
	state.undoLeft -= 1;
	state.message = "Last guess lifted.";
	render();
}

function askCrow() {
	if (!levelOf(state.vault, "crow") || !state.board || state.board.status !== "play") return;
	if (now() < state.crowAt) {
		setToast("The crow is still thinking.");
		return;
	}
	const suggestion = suggestAnswer(state.board.length, state.board.guesses);
	state.hint = suggestion.word.toUpperCase();
	state.crowAt = now() + crowCooldownMs(state.vault);
	state.message = `Crow suggests ${state.hint}.`;
	render();
}

function useHint() {
	if (!state.hint || !state.board || state.board.status !== "play") return;
	const hint = state.hint.toLowerCase();
	const letters = [];
	for (let i = 0; i < state.board.length; i += 1) {
		if (!state.board.locked[i]) letters.push(hint[i]);
	}
	state.board.current = letters.join("");
	render();
}

function buy(id) {
	if (!canBuy(state.vault, id)) return;
	if (!state.net || state.isHost) {
		const result = buyUpgrade(state.vault, id);
		if (result.ok) {
			state.vault = result.vault;
			publishVault();
			setToast(`Upgraded ${upgradeByIdSafe(id)}`);
			render();
		}
		return;
	}
	state.net.buyAction.send({ id }, { target: electHostId(state.net, state.vault) });
}

function upgradeByIdSafe(id) {
	return upgradeById(id)?.name || id;
}

function prestige() {
	if (!canPrestige(state.vault)) return;
	if (!state.net || state.isHost) {
		const result = applyPrestige(state.vault);
		if (result.ok) {
			state.vault = result.vault;
			publishVault();
			dealBoard();
		}
		return;
	}
	state.net.prestigeAction.send({ ok: true }, { target: electHostId(state.net, state.vault) });
}

function publishProfile() {
	if (!state.net || !state.board) return;
	const last = state.board.guesses[state.board.guesses.length - 1];
	state.net.profile.set({
		name: state.name,
		solves: state.vault.solves,
		length: state.board.length,
		row: state.board.guesses.length,
		pattern: last ? patternCode(last.marks) : "",
		word: last ? last.word : "",
		guessSeq: state.guessSeq,
		status: state.board.status,
	});
}

function patternCode(marks) {
	return marks.map((mark) => (mark === "correct" ? "c" : mark === "present" ? "p" : "a")).join("");
}

function localUserId() {
	return state.net ? state.net.userId : "solo";
}

function announceGuess(word, marks) {
	const clean = cleanGuessWord(word);
	const pattern = cleanPattern(patternCode(marks), clean.length);
	if (!clean || !pattern) return;
	state.guessSeq += 1;
	state.lastGuess = { word: clean, pattern };
	const id = localUserId();
	state.seenGuess.set(id, state.guessSeq);
	spawnGuessPopup(id, clean, pattern);
}

function syncRemoteGuesses() {
	if (!state.net) return;
	const profiles = { [state.net.userId]: state.net.profile.get(), ...state.net.profile.getAll() };
	for (const [id, profile] of Object.entries(profiles)) {
		if (!profile) continue;
		const seq = Number(profile.guessSeq || 0);
		if (!state.seenGuess.has(id)) {
			state.seenGuess.set(id, seq);
			continue;
		}
		if (!guessAdvanced(state.seenGuess.get(id), seq)) continue;
		state.seenGuess.set(id, seq);
		if (id === state.net.userId) continue;
		const word = cleanGuessWord(profile.word);
		const pattern = cleanPattern(profile.pattern, word.length);
		if (word && pattern) spawnGuessPopup(id, word, pattern);
	}
}

function spawnGuessPopup(userId, word, pattern) {
	const layer = $("guess-popups");
	const icon = document.querySelector(`[data-user="${CSS.escape(userId)}"] .avatar`);
	if (!layer || !icon || !word) return;
	const rect = icon.getBoundingClientRect();
	const pop = document.createElement("div");
	pop.className = "guess-pop";
	const play = document.querySelector(".play")?.getBoundingClientRect();
	const narrow = window.innerWidth <= 920;
	const left = narrow && play ? play.left + 10 : rect.right + 8;
	const top = narrow && play ? play.top + 22 : rect.top + rect.height / 2;
	pop.style.left = `${Math.round(left)}px`;
	pop.style.top = `${Math.round(top)}px`;
	for (let i = 0; i < word.length; i += 1) {
		const cell = document.createElement("span");
		const mark = pattern[i] === "c" ? "correct" : pattern[i] === "p" ? "present" : "absent";
		cell.className = `pop-cell ${mark}`;
		cell.textContent = word[i].toUpperCase();
		pop.appendChild(cell);
	}
	layer.appendChild(pop);
	setTimeout(() => pop.remove(), 2400);
}

function applyRemoteVault(raw, context = {}) {
	if (!raw || !state.net) return;
	const incoming = sanitizeVault(raw);
	const foreignHost = incoming.hostId && incoming.hostId !== state.net.userId && onlineIdsInclude(incoming.hostId);
	if (foreignHost) {
		state.vault = incoming;
		state.isHost = false;
		persist();
		render();
		return;
	}
	if (state.isHost && context.userId && context.userId !== state.net.userId) return;
	if (state.isHost && incoming.rev < state.vault.rev) return;
	state.vault = incoming;
	persist();
	refreshHostFlag();
	render();
}

async function waitForRemoteVault(net, timeoutMs = 2500) {
	const started = now();
	while (now() - started < timeoutMs) {
		if (net.vaultState.get()) return net.vaultState.get();
		if (Object.keys(net.room.getUsers()).length === 0 && now() - started > 700) return null;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	return net.vaultState.get();
}

async function startSolo() {
	state.mode = "play";
	state.name = cleanName($("name").value);
	saveName(state.name);
	state.net = null;
	state.isHost = true;
	state.guessSeq = 0;
	state.lastGuess = null;
	state.seenGuess = new Map();
	state.rosterSig = "";
	state.shopSig = "";
	state.saveKey = soloKey();
	state.vault = loadVault(state.saveKey);
	state.internAt = now() + (internIntervalMs(state.vault) || 0);
	showPlay();
	dealBoard();
}

async function startRoom() {
	const password = cleanPassword($("password").value);
	const name = cleanName($("name").value);
	if (password.length < 3) {
		$("lobby-error").textContent = "Password must be at least 3 characters.";
		return;
	}
	$("lobby-error").textContent = "Opening the vault…";
	$("join-room").disabled = true;
	try {
		state.name = name;
		state.password = password;
		saveName(name);
		const net = await connectRoom({ password, name });
		state.net = net;
		state.mode = "play";
		state.guessSeq = 0;
		state.lastGuess = null;
		state.seenGuess = new Map();
		state.rosterSig = "";
		state.shopSig = "";
		state.saveKey = roomKey(net.roomId);
		const local = loadVault(state.saveKey);
		state.vault = local;
		net.vaultState.onChange((value, context) => applyRemoteVault(value, context), { replay: true });
		net.room.onUserJoin(() => {
			refreshHostFlag();
			if (state.isHost) publishVault();
			render();
		});
		net.room.onUserLeave(() => {
			refreshHostFlag();
			render();
		});
		net.room.onPeerJoin(() => render());
		net.room.onPeerLeave(() => render());
		net.solveAction.onMessage((report, { userId }) => {
			if (!state.isHost) return;
			applyReport({ ...report, name: net.profile.get(userId)?.name || report.name || "Teammate" });
		});
		net.buyAction.onMessage(({ id }) => {
			if (!state.isHost) return;
			const result = buyUpgrade(state.vault, id);
			if (result.ok) {
				state.vault = result.vault;
				publishVault();
			}
		});
		net.prestigeAction.onMessage(() => {
			if (!state.isHost) return;
			const result = applyPrestige(state.vault);
			if (result.ok) {
				state.vault = result.vault;
				publishVault();
			}
		});
		net.echoAction.onMessage((payload, { userId }) => {
			if (!state.net || userId === state.net.userId) return;
			const letters = Math.min(levelOf(state.vault, "echo"), Number(payload?.letters || 0));
			if (letters > 0) {
				revealLetter(letters);
				setToast("Team echo revealed a letter.");
			}
		});
		net.profile.onChange(() => {
			syncRemoteGuesses();
			render();
		}, { replay: true });
		net.vaultPull.onMessage((payload) => {
			if (!state.isHost || !payload?.want) return;
			publishVault();
		});
		await new Promise((resolve) => setTimeout(resolve, 1200));
		let remote = net.vaultState.get() || await waitForRemoteVault(net, 2500);
		if (!remote && Object.keys(net.room.getUsers()).length) {
			await net.vaultPull.send({ want: true });
			remote = await waitForRemoteVault(net, 2500);
		}
		if (remote?.hostId && remote.hostId !== net.userId && onlineIdsInclude(remote.hostId)) {
			state.vault = sanitizeVault(remote);
			state.isHost = false;
		} else if (!Object.keys(net.room.getUsers()).length || !remote?.hostId) {
			state.vault = sanitizeVault({ ...(remote || local), hostId: net.userId, rev: ((remote || local).rev || 0) + 1 });
			state.isHost = true;
			publishVault();
		} else {
			state.vault = sanitizeVault(remote);
			refreshHostFlag();
			if (state.isHost) publishVault();
		}
		state.internAt = now() + (internIntervalMs(state.vault) || 0);
		$("lobby-error").textContent = "";
		showPlay();
		dealBoard();
		history.replaceState(null, "", `#${encodeURIComponent(password)}`);
	} catch (error) {
		$("lobby-error").textContent = error.message || "Could not open that room.";
		$("join-room").disabled = false;
	}
}

function showPlay() {
	$("lobby").hidden = true;
	$("game").hidden = false;
	document.body.classList.add("in-game");
}

function leaveToLobby() {
	if (state.net) state.net.room.leave();
	state.net = null;
	state.mode = "lobby";
	state.seenGuess = new Map();
	$("guess-popups").replaceChildren();
	$("game").hidden = true;
	$("lobby").hidden = false;
	document.body.classList.remove("in-game");
	$("join-room").disabled = false;
}

function tick() {
	if (state.mode !== "play") return;
	refreshHostFlag();
	const t = now();
	if (state.board?.status === "play" && scribeIntervalMs(state.vault) && t >= state.scribeAt) {
		revealLetter(1);
		state.scribeAt = t + scribeIntervalMs(state.vault);
		state.message = "The scribe inked a letter.";
	}
	if (state.isHost && internIntervalMs(state.vault) && t >= state.internAt) {
		const result = applyInternTick(state.vault);
		state.vault = result.vault;
		publishVault();
		state.internAt = t + internIntervalMs(state.vault);
	}
	if (state.busy && state.nextBoardAt && t >= state.nextBoardAt) {
		state.busy = false;
		dealBoard();
	}
}

function renderLobbyHash() {
	const hash = decodeURIComponent(location.hash.replace(/^#/, ""));
	if (hash && !$("password").value) $("password").value = hash;
}

function render() {
	if (state.mode !== "play" || !state.board) return;
	$("coin-count").textContent = String(state.vault.coins);
	$("lifetime-count").textContent = String(state.vault.lifetime);
	$("prestige-count").textContent = String(state.vault.prestige);
	$("streak-count").textContent = String(state.vault.streak);
	$("room-label").textContent = state.net ? `Room · ${state.isHost ? "host" : "guest"}` : "Solo vault";
	$("toast").textContent = state.toast;
	$("toast").hidden = !state.toast;
	renderBoard();
	renderKeyboard();
	renderShop();
	renderRoster();
	renderLog();
	$("message").textContent = state.message;
	$("hint-line").textContent = state.hint ? `Crow: ${state.hint}` : "";
	const glass = levelOf(state.vault, "glass") && state.board
		? `${filterAnswers(state.board.length, state.board.guesses).length} answers still fit`
		: "";
	$("glass-line").textContent = glass;
	const vowels = levelOf(state.vault, "vowels") && state.board
		? `Vowels: ${vowelsIn(state.board.answer).join(" ").toUpperCase() || "none"}`
		: "";
	$("vowel-line").textContent = vowels;
	$("undo-btn").hidden = levelOf(state.vault, "undo") <= 0;
	$("undo-btn").disabled = !state.board || state.board.status !== "play" || state.undoLeft <= 0 || !state.board.guesses.length;
	$("crow-btn").hidden = levelOf(state.vault, "crow") <= 0;
	$("use-hint").hidden = !state.hint;
	$("prestige-btn").disabled = !canPrestige(state.vault);
	$("prestige-btn").textContent = canPrestige(state.vault)
		? `Rebind vault (${prestigeCost() * (state.vault.prestige + 1)} lifetime)`
		: `Rebind at ${prestigeCost() * (state.vault.prestige + 1)} lifetime coins`;
}

function renderBoard() {
	const board = state.board;
	const root = $("board");
	root.innerHTML = "";
	root.style.setProperty("--cols", String(board.length));
	root.classList.toggle("golden", board.golden);
	const rows = maxGuesses(state.vault);
	const live = fillCurrentFromLocked();
	for (let r = 0; r < rows; r += 1) {
		const row = document.createElement("div");
		row.className = "row";
		for (let c = 0; c < board.length; c += 1) {
			const cell = document.createElement("div");
			cell.className = "cell";
			if (r < board.guesses.length) {
				const guess = board.guesses[r];
				cell.textContent = guess.word[c].toUpperCase();
				cell.classList.add(guess.marks[c]);
			} else if (r === board.guesses.length && board.status === "play") {
				const letter = live[c] || "";
				cell.textContent = letter.toUpperCase();
				if (board.locked[c]) cell.classList.add("locked");
				else if (letter) cell.classList.add("filled");
			}
			row.appendChild(cell);
		}
		root.appendChild(row);
	}
	$("word-meta").textContent = `${board.length} letters${board.golden ? " · golden" : ""} · ${board.guesses.length}/${rows}`;
}

function renderKeyboard() {
	const marks = state.board ? keyboardMarks(state.board.guesses) : {};
	const magnet = levelOf(state.vault, "magnet") && state.board;
	const possible = magnet ? new Set(filterAnswers(state.board.length, state.board.guesses).join("")) : null;
	for (const button of document.querySelectorAll("[data-key]")) {
		const key = button.dataset.key;
		button.classList.remove("correct", "present", "absent", "dead");
		if (marks[key]) button.classList.add(marks[key]);
		if (possible && key.length === 1 && !possible.has(key) && marks[key] !== "correct") {
			button.classList.add("dead");
		}
	}
}

function renderShop() {
	const root = $("shop");
	const signature = [
		state.vault.coins,
		state.vault.lifetime,
		state.vault.prestige,
		...UPGRADES.map((spec) => levelOf(state.vault, spec.id)),
	].join("|");
	if (signature === state.shopSig && root.childElementCount) return;
	state.shopSig = signature;
	const scroll = root.scrollTop;
	root.innerHTML = "";
	for (const spec of UPGRADES) {
		const level = levelOf(state.vault, spec.id);
		const maxed = level >= spec.max;
		const cost = upgradeCost(spec.id, level);
		const card = document.createElement("article");
		card.className = "upgrade";
		card.innerHTML = `
			<header>
				<h3>${spec.name}</h3>
				<span>Lv ${level}/${spec.max}</span>
			</header>
			<p>${spec.desc}</p>
			<p class="effect">${describeUpgrade(state.vault, spec.id)}</p>
			<button type="button" data-buy="${spec.id}" ${maxed || state.vault.coins < cost ? "disabled" : ""}>
				${maxed ? "Maxed" : `Buy · ${cost}`}
			</button>
		`;
		root.appendChild(card);
	}
	root.scrollTop = scroll;
}

function rosterEntries() {
	const entries = [];
	if (state.net) {
		entries.push({
			id: state.net.userId,
			...(state.net.profile.get() || { name: state.name }),
			self: true,
		});
		const all = state.net.profile.getAll();
		for (const [id, profile] of Object.entries(all)) {
			if (id === state.net.userId) continue;
			entries.push({ id, ...profile, self: false });
		}
	} else {
		entries.push({
			id: "solo",
			name: state.name,
			self: true,
			pattern: state.lastGuess?.pattern || "",
			word: state.lastGuess?.word || "",
			status: state.board?.status || "play",
		});
	}
	return entries;
}

function renderRoster() {
	syncRemoteGuesses();
	const root = $("roster-list");
	const entries = rosterEntries();
	const signature = entries.map((person) => {
		const host = state.net && electHostId(state.net, state.vault) === person.id ? "h" : "";
		return [person.id, person.name, person.self ? "1" : "0", host, person.status || "play", person.word || "", person.pattern || ""].join(":");
	}).join("|");
	if (signature === state.rosterSig && root.childElementCount) return;
	state.rosterSig = signature;
	root.replaceChildren();
	for (const person of entries) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "roster-icon";
		button.dataset.user = person.id;
		const host = state.net && electHostId(state.net, state.vault) === person.id;
		const label = `${person.name || "Guest"}${person.self ? " · you" : ""}${host ? " · host" : ""}`;
		button.title = person.word ? `${label}: ${String(person.word).toUpperCase()}` : label;
		button.style.setProperty("--hue", String(avatarHue(person.id)));
		const avatar = document.createElement("span");
		avatar.className = "avatar";
		avatar.textContent = initials(person.name);
		const name = document.createElement("span");
		name.className = "roster-name";
		name.textContent = person.name || "Guest";
		const meta = document.createElement("span");
		meta.className = "roster-meta";
		meta.textContent = person.self ? "you" : host ? "host" : person.status || "play";
		button.append(avatar, name, meta);
		root.appendChild(button);
	}
}

function renderLog() {
	const root = $("log");
	root.innerHTML = (state.vault.log || [])
		.slice(0, 8)
		.map((entry) => `<li>${escapeHtml(entry.text)}</li>`)
		.join("");
}

function escapeHtml(value) {
	return String(value)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

function onKey(event) {
	if (state.mode !== "play") return;
	if (event.key === "Enter") {
		event.preventDefault();
		submitGuess();
	} else if (event.key === "Backspace") {
		event.preventDefault();
		eraseLetter();
	} else if (/^[a-zA-Z]$/.test(event.key)) {
		typeLetter(event.key.toLowerCase());
	}
}

function bind() {
	$("name").value = loadName();
	renderLobbyHash();
	$("play-solo").addEventListener("click", startSolo);
	$("join-room").addEventListener("click", startRoom);
	$("leave-btn").addEventListener("click", leaveToLobby);
	$("undo-btn").addEventListener("click", undoGuess);
	$("crow-btn").addEventListener("click", askCrow);
	$("use-hint").addEventListener("click", useHint);
	$("prestige-btn").addEventListener("click", prestige);
	$("copy-invite").addEventListener("click", async () => {
		const link = `${location.origin}${location.pathname}#${encodeURIComponent(state.password)}`;
		try {
			await navigator.clipboard.writeText(state.net ? link : "Solo vault has no invite.");
			setToast(state.net ? "Invite link copied." : "Solo vault has no invite.");
		} catch {
			setToast(state.password || "Nothing to copy.");
		}
	});
	$("keyboard").addEventListener("click", (event) => {
		const button = event.target.closest("[data-key]");
		if (!button) return;
		const key = button.dataset.key;
		if (key === "enter") submitGuess();
		else if (key === "back") eraseLetter();
		else typeLetter(key);
	});
	$("shop").addEventListener("click", (event) => {
		const button = event.target.closest("[data-buy]");
		if (button) buy(button.dataset.buy);
	});
	$("roster-list").addEventListener("click", (event) => {
		const button = event.target.closest("[data-user]");
		if (!button) return;
		const person = rosterEntries().find((entry) => entry.id === button.dataset.user);
		const word = cleanGuessWord(person?.word);
		const pattern = cleanPattern(person?.pattern, word.length);
		if (word && pattern) spawnGuessPopup(person.id, word, pattern);
	});
	window.addEventListener("keydown", onKey);
	setInterval(() => {
		tick();
		if (state.mode === "play") render();
	}, 250);
}

bind();
