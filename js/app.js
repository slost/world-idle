import {
	UPGRADES,
	applyInternTick,
	applyPrestige,
	applyScrap,
	applySolve,
	buyUpgrade,
	canBuy,
	canPrestige,
	upgradeById,
	upgradeUnlocked,
	crowCooldownMs,
	defaultVault,
	describeUpgrade,
	internIntervalMs,
	levelOf,
	maxGuesses,
	nextWordDelayMs,
	recordBuyStats,
	recordGuessStats,
	favoriteWords,
	prestigeCost,
	sanitizeVault,
	letterPay,
	applyLetterPay,
	scrapPay,
	scribeIntervalMs,
	shelfCount,
	slotCount,
	solvePay,
	sparkCooldownMs,
	upgradeCost,
} from "./economy.js";
import {
	electHostId,
	cleanName,
	cleanPassword,
	cleanChat,
	connectRoom,
	roomIdForPassword,
} from "./net.js";
import {
	avatarHue,
	cleanGuessWord,
	cleanPattern,
	guessAdvanced,
	initials,
} from "./roster.js";
import {
	clearSave,
	hasSavedGame,
	loadName,
	loadSave,
	loadTheme,
	roomKey,
	saveGame,
	saveName,
	saveTheme,
	soloKey,
} from "./storage.js";
import { assistLetter, dealSlot, rememberSlot, sanitizeSlot, sanitizeSlots, slotAutoComplete } from "./slots.js";
import { latinLetterFromKey } from "./thai.js";
import {
	filterAnswers,
	fitsHistory,
	isAllowedGuess,
	keyboardMarks,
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
	slots: [],
	slotIndex: 0,
	drafts: {},
	board: null,
	busy: false,
	message: "",
	hint: "",
	toast: "",
	crowAt: 0,
	sparkAt: 0,
	internAt: 0,
	saveKey: soloKey(),
	isHost: true,
	guessSeq: 0,
	lastGuess: null,
	seenGuess: new Map(),
	rosterSig: "",
	shopSig: "",
	boardSig: "",
	slotSig: "",
	chatSig: "",
	history: [],
	chat: [],
	followBoard: true,
	pendingGuess: false,
	pendingAt: 0,
	saveChoice: null,
	debugBuffer: "",
	debugOpen: false,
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

function currentSlot() {
	return state.slots[state.slotIndex] || null;
}

function currentDraft() {
	return String(state.drafts[state.slotIndex] || "");
}

function setDraft(text) {
	state.drafts[state.slotIndex] = text;
}

function syncBoardView() {
	const slot = currentSlot();
	state.board = slot ? { ...slot, current: currentDraft() } : null;
	state.history = slot?.history || [];
	state.busy = Boolean(slot && slot.status !== "play");
}

function persist() {
	saveGame(state.saveKey, state.vault, state.slots);
}

function publishVault() {
	persist();
	if (state.net && state.isHost) {
		state.net.vaultState.set(sanitizeVault(state.vault));
	}
}

function publishSlots() {
	persist();
	if (state.net && state.isHost) {
		state.net.slotState.set(sanitizeSlots(state.slots, state.vault));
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
		ensureSlots();
		publishSlots();
	}
}

function emptyLocked(length) {
	return Array(length).fill("");
}

function freshSlot(index, history = []) {
	const slot = dealSlot(state.vault, index, Math.random, state.vault.recent);
	slot.history = history;
	slot.ink = slot.ink || Array(slot.length).fill("");
	slot.scribeAt = now() + (scribeIntervalMs(state.vault) || 0);
	return slot;
}

function autoPlayer() {
	return { id: "auto", name: "Auto" };
}

function maybeAutoSubmit(index, player = autoPlayer()) {
	const slot = state.slots[index];
	if (!slot || slot.status !== "play" || !slotAutoComplete(slot)) return false;
	applyGuess(index, slot.answer, player);
	return true;
}

function settleAutoSlots(player = autoPlayer()) {
	if (state.net && !state.isHost) return;
	for (let i = 0; i < state.slots.length; i += 1) maybeAutoSubmit(i, player);
}

function ensureSlots() {
	const count = slotCount(state.vault);
	const next = [];
	for (let i = 0; i < count; i += 1) {
		const existing = state.slots[i];
		if (existing?.answer) {
			next.push({ ...existing, index: i });
		} else {
			next.push(freshSlot(i, existing?.history || []));
		}
	}
	state.slots = next;
	if (state.slotIndex >= count) state.slotIndex = 0;
	for (const key of Object.keys(state.drafts)) {
		if (Number(key) >= count) delete state.drafts[key];
	}
	syncBoardView();
	settleAutoSlots();
}

function dealAllSlots() {
	state.slots = [];
	state.drafts = {};
	state.slotIndex = 0;
	ensureSlots();
	state.hint = "";
	state.message = currentSlot()?.golden ? "A golden word is on the desk." : "";
	state.crowAt = now();
	state.boardSig = "";
	state.slotSig = "";
	settleAutoSlots();
	publishSlots();
	publishProfile();
	render();
}

function redealSlot(index) {
	const previous = state.slots[index];
	const kept = previous ? rememberSlot(previous, state.vault) : { history: [] };
	state.slots[index] = freshSlot(index, kept.history || []);
	delete state.drafts[index];
	if (state.slotIndex === index) {
		state.hint = "";
		state.message = state.slots[index].golden ? "A golden word is on the desk." : "";
		state.followBoard = true;
		state.boardSig = "";
		state.pendingGuess = false;
	}
	syncBoardView();
	maybeAutoSubmit(index);
}

function currentGuessPrefix() {
	const board = state.board;
	let text = "";
	for (let i = 0; i < board.length; i += 1) {
		text += assistLetter(board, i) || board.current[i] || "";
	}
	return text;
}

function fillCurrentFromLocked() {
	const board = state.board;
	const chars = [];
	for (let i = 0; i < board.length; i += 1) {
		chars[i] = assistLetter(board, i) || "";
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
	syncBoardView();
	const board = state.board;
	if (!board || board.status !== "play" || state.pendingGuess) return;
	if (levelOf(state.vault, "strict") && keyboardMarks(board.guesses)[letter] === "absent") {
		shake("That letter is already ruled out.");
		return;
	}
	const filled = fillCurrentFromLocked().filter(Boolean).length;
	if (filled >= board.length) return;
	setDraft(currentDraft() + letter);
	state.message = "";
	render();
}

function eraseLetter() {
	syncBoardView();
	const board = state.board;
	if (!board || board.status !== "play" || state.pendingGuess) return;
	setDraft(currentDraft().slice(0, -1));
	state.message = "";
	render();
}

function assistSignature(slot) {
	return `${(slot?.locked || []).join("")}|${(slot?.ink || []).join("")}`;
}

function clearDraftIfAssistGrew(previous, next) {
	if (assistSignature(previous) !== assistSignature(next) && currentDraft()) {
		setDraft("");
	}
}

function revealOnSlot(index, count = 1, player = autoPlayer()) {
	const slot = state.slots[index];
	if (!slot || slot.status !== "play") return false;
	slot.ink = slot.ink || Array(slot.length).fill("");
	const previous = { locked: [...slot.locked], ink: [...slot.ink] };
	let changed = false;
	for (let n = 0; n < count; n += 1) {
		const spots = [];
		for (let i = 0; i < slot.length; i += 1) {
			if (assistLetter(slot, i) !== slot.answer[i]) spots.push(i);
		}
		if (!spots.length) break;
		const pick = spots[Math.floor(Math.random() * spots.length)];
		slot.ink[pick] = slot.answer[pick];
		changed = true;
	}
	if (changed && state.slotIndex === index) clearDraftIfAssistGrew(previous, slot);
	if (!changed) return false;
	if (maybeAutoSubmit(index, player)) return true;
	publishSlots();
	syncBoardView();
	render();
	return true;
}

function revealLetter(count = 1) {
	if (!state.isHost && state.net) {
		state.net.sparkAction.send({ slot: state.slotIndex, count, echo: true }, { target: electHostId(state.net, state.vault) });
		return;
	}
	revealOnSlot(state.slotIndex, count, { id: localUserId(), name: state.name });
}

function applyGuess(slotIndex, word, player) {
	const slot = state.slots[slotIndex];
	if (!slot || slot.status !== "play") return { ok: false, reason: "That slot is waiting." };
	const guess = String(word || "").toLowerCase();
	if (guess.length !== slot.length) return { ok: false, reason: "Need a full word." };
	if (!isAllowedGuess(guess)) return { ok: false, reason: "That word is not in the dictionary." };
	if (levelOf(state.vault, "strict") && !fitsHistory(guess, slot.guesses)) {
		return { ok: false, reason: "That guess breaks your clues." };
	}
	const marks = scoreGuess(guess, slot.answer);
	slot.guesses.push({ word: guess, marks });
	slot.ink = Array(slot.length).fill("");
	if (levelOf(state.vault, "latch")) {
		for (let i = 0; i < marks.length; i += 1) {
			if (marks[i] === "correct") slot.locked[i] = guess[i];
		}
	}
	const local = player.id === localUserId();
	if (local) {
		setDraft("");
		announceGuess(guess, marks);
	}
	recordGuessStats(state.vault, player, guess, marks);
	if (!state.net || state.isHost) publishVault();
	awardLetters(marks.filter((mark) => mark === "correct").length, player);
	awardScrap(marks.filter((mark) => mark === "absent").length, player);
	if (guess === slot.answer) {
		finishSlot(slotIndex, true, player);
		return { ok: true };
	}
	if (slot.guesses.length >= maxGuesses(state.vault)) {
		finishSlot(slotIndex, false, player);
		return { ok: true };
	}
	publishSlots();
	if (local) publishProfile();
	syncBoardView();
	render();
	return { ok: true };
}

function skipSlot(index) {
	const slot = state.slots[index];
	if (!slot || slot.status === "play") return;
	redealSlot(index);
	publishSlots();
	syncBoardView();
	render();
}

function pressEnter() {
	const slot = currentSlot();
	if (slot && slot.status !== "play") {
		if (!state.net || state.isHost) skipSlot(state.slotIndex);
		else state.net.skipAction.send({ slot: state.slotIndex }, { target: electHostId(state.net, state.vault) });
		return;
	}
	submitGuess();
}

function submitGuess() {
	syncBoardView();
	const board = state.board;
	if (!board || board.status !== "play" || state.pendingGuess) return;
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
	if (levelOf(state.vault, "strict") && !fitsHistory(word, board.guesses)) {
		shake("That guess breaks your clues.");
		return;
	}
	state.message = "";
	const player = { id: localUserId(), name: state.name };
	if (!state.net || state.isHost) {
		applyGuess(state.slotIndex, word, player);
		return;
	}
	state.pendingGuess = true;
	state.pendingAt = now();
	state.net.guessAction.send({ slot: state.slotIndex, word }, { target: electHostId(state.net, state.vault) });
}

function shake(text) {
	state.message = text;
	render();
	$("board")?.classList.remove("shake");
	void $("board")?.offsetWidth;
	$("board")?.classList.add("shake");
}

function finishSlot(index, won, player) {
	const slot = state.slots[index];
	slot.status = won ? "won" : "lost";
	const delay = nextWordDelayMs(state.vault);
	slot.nextAt = delay ? now() + delay : 0;
	slot.ink = Array(slot.length).fill("");
	const lucky = won && Math.random() < levelOf(state.vault, "lucky") * 0.08;
	const report = {
		playerId: player.id,
		name: player.name,
		word: slot.answer,
		length: slot.length,
		guessesUsed: slot.guesses.length,
		won,
		golden: slot.golden,
		lucky,
	};
	applyReport(report);
	if (state.slotIndex === index) {
		setDraft("");
		const waitHint = delay ? "Press Enter to skip." : "Press Enter for the next word.";
		state.message = won ? `Cracked. ${waitHint}` : `The word was ${slot.answer.toUpperCase()}. ${waitHint}`;
		state.pendingGuess = false;
		publishProfile();
	}
	publishSlots();
	syncBoardView();
	render();
}

function applyReport(report) {
	const result = applySolve(state.vault, report);
	state.vault = result.vault;
	publishVault();
	publishProfile();
	if (report.won && state.net) {
		state.net.echoAction.send({ from: state.net.userId, letters: levelOf(state.vault, "echo") });
	}
	setToast(`${report.won ? "+" : "+"}${result.pay} coins`);
}

function undoGuess() {
	const slot = currentSlot();
	if (!slot || slot.status !== "play" || !slot.guesses.length || slot.undoLeft <= 0) return;
	if (!state.net || state.isHost) {
		slot.guesses.pop();
		slot.undoLeft -= 1;
		state.message = "Last guess lifted.";
		publishSlots();
		render();
		return;
	}
	state.net.undoAction.send({ slot: state.slotIndex }, { target: electHostId(state.net, state.vault) });
}

function askCrow() {
	syncBoardView();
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
	syncBoardView();
	if (!state.hint || !state.board || state.board.status !== "play") return;
	const hint = state.hint.toLowerCase();
	const letters = [];
	for (let i = 0; i < state.board.length; i += 1) {
		if (!assistLetter(state.board, i)) letters.push(hint[i]);
	}
	setDraft(letters.join(""));
	render();
}

function useSpark() {
	const slot = currentSlot();
	if (!levelOf(state.vault, "spark") || !slot || slot.status !== "play") return;
	if (now() < state.sparkAt) {
		setToast("Ink spark is cooling down.");
		return;
	}
	state.sparkAt = now() + sparkCooldownMs(state.vault);
	if (!state.net || state.isHost) {
		revealOnSlot(state.slotIndex, 1, { id: localUserId(), name: state.name });
		if (currentSlot()?.status === "play") state.message = "Ink spark filled a letter.";
		render();
		return;
	}
	state.net.sparkAction.send({ slot: state.slotIndex, count: 1 }, { target: electHostId(state.net, state.vault) });
	state.message = "Ink spark sent.";
	render();
}

function buy(id) {
	if (!canBuy(state.vault, id)) return;
	if (!state.net || state.isHost) {
		const result = buyUpgrade(state.vault, id);
		if (result.ok) {
			state.vault = recordBuyStats(result.vault, { id: localUserId(), name: state.name }, id);
			if (id === "slots" || id === "shelf") ensureSlots();
			if (id === "shelf") {
				state.slots = state.slots.map((slot) => {
					const keep = Math.max(0, shelfCount(state.vault) - 1);
					return { ...slot, history: keep ? (slot.history || []).slice(-keep) : [] };
				});
			}
			publishVault();
			publishSlots();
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
			dealAllSlots();
		}
		return;
	}
	state.net.prestigeAction.send({ ok: true }, { target: electHostId(state.net, state.vault) });
}

function personalSolves(userId, name) {
	const credit = state.vault.credits?.[userId] || state.vault.credits?.[name];
	return Number(credit?.solves || 0);
}

function publishProfile() {
	syncBoardView();
	if (!state.net || !state.board) return;
	const last = state.board.guesses[state.board.guesses.length - 1];
	state.net.profile.set({
		name: state.name,
		solves: personalSolves(state.net.userId, state.name),
		length: state.board.length,
		row: state.board.guesses.length,
		pattern: last ? patternCode(last.marks) : "",
		word: last ? last.word : "",
		guessSeq: state.guessSeq,
		status: state.board.status,
		streak: state.vault.streak,
		max: maxGuesses(state.vault),
		slot: state.slotIndex,
	});
}

function awardLetters(correct, player = { id: localUserId(), name: state.name }) {
	const pay = letterPay(state.vault, correct);
	if (!pay) return;
	if (!state.net || state.isHost) {
		const result = applyLetterPay(state.vault, correct);
		if (!result.pay) return;
		state.vault = result.vault;
		publishVault();
		if (player.id === localUserId()) setToast(`+${result.pay} letter coins`);
		return;
	}
}

function awardScrap(absent, player = { id: localUserId(), name: state.name }) {
	const pay = scrapPay(state.vault, absent);
	if (!pay) return;
	if (!state.net || state.isHost) {
		const result = applyScrap(state.vault, absent);
		if (!result.pay) return;
		state.vault = result.vault;
		publishVault();
		if (player.id === localUserId()) setToast(`+${result.pay} scrap coins`);
		return;
	}
	state.net.scrapAction.send({ absent }, { target: electHostId(state.net, state.vault) });
	setToast(`Sent scrap · about ${pay} coins`);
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
		publishProfile();
		render();
		return;
	}
	if (state.isHost && context.userId && context.userId !== state.net.userId) return;
	if (state.isHost && incoming.rev < state.vault.rev) return;
	state.vault = incoming;
	persist();
	refreshHostFlag();
	if (state.isHost) {
		ensureSlots();
		publishSlots();
	}
	publishProfile();
	render();
}

function adoptRemoteSlots(raw) {
	const count = slotCount(state.vault);
	const list = Array.isArray(raw) ? raw : [];
	const slots = [];
	for (let i = 0; i < count; i += 1) {
		const slot = list[i] ? sanitizeSlot(list[i], i, state.vault) : null;
		if (slot?.answer) slots.push(slot);
		else if (state.slots[i]?.answer) slots.push(state.slots[i]);
		else return null;
	}
	return slots;
}

function applyRemoteSlots(raw) {
	if (!raw || !state.net || state.isHost) return;
	const incoming = adoptRemoteSlots(raw);
	if (!incoming) return;
	const previous = currentSlot();
	state.slots = incoming;
	if (state.slotIndex >= state.slots.length) state.slotIndex = 0;
	const next = currentSlot();
	if (!previous || !next || previous.startedAt !== next.startedAt) {
		setDraft("");
		state.pendingGuess = false;
		state.followBoard = true;
		state.boardSig = "";
		state.hint = "";
		if (next?.status === "won" || next?.status === "lost") state.message = nextWordMessage(next);
		else if (next?.golden) state.message = "A golden word is on the desk.";
	} else {
		clearDraftIfAssistGrew(previous, next);
		if (next.guesses.length !== previous.guesses.length) {
			setDraft("");
			if (state.pendingGuess && next.guesses.length > previous.guesses.length) {
				const last = next.guesses[next.guesses.length - 1];
				announceGuess(last.word, last.marks);
			}
			state.pendingGuess = false;
			if (next.status === "won" || next.status === "lost") state.message = nextWordMessage(next);
		}
	}
	syncBoardView();
	persist();
	publishProfile();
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

async function waitForRemoteSlots(net, timeoutMs = 2500) {
	const started = now();
	while (now() - started < timeoutMs) {
		if (net.slotState.get()) return net.slotState.get();
		if (Object.keys(net.room.getUsers()).length === 0 && now() - started > 700) return null;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	return net.slotState.get();
}

function askSaveChoice(label) {
	$("save-choice").hidden = false;
	$("save-choice-text").textContent = `A save exists for ${label}. Continue or start fresh?`;
	$("join-room").disabled = true;
	$("play-solo").disabled = true;
	return new Promise((resolve) => {
		state.saveChoice = resolve;
	});
}

function finishSaveChoice(choice) {
	if (!state.saveChoice) return;
	const resolve = state.saveChoice;
	state.saveChoice = null;
	$("save-choice").hidden = true;
	$("join-room").disabled = false;
	$("play-solo").disabled = false;
	resolve(choice);
}

function resetPlayState() {
	state.guessSeq = 0;
	state.lastGuess = null;
	state.seenGuess = new Map();
	state.rosterSig = "";
	state.shopSig = "";
	state.boardSig = "";
	state.slotSig = "";
	state.chatSig = "";
	state.chat = [];
	state.followBoard = true;
	state.pendingGuess = false;
	state.drafts = {};
	state.sparkAt = 0;
	state.hint = "";
	state.message = "";
}

async function startSolo() {
	state.name = cleanName($("name").value);
	saveName(state.name);
	state.saveKey = soloKey();
	let saved = loadSave(state.saveKey);
	if (hasSavedGame(state.saveKey)) {
		const choice = await askSaveChoice("this solo vault");
		if (choice === "fresh") {
			clearSave(state.saveKey);
			saved = { vault: defaultVault(), slots: null };
		}
	}
	state.mode = "play";
	state.net = null;
	state.isHost = true;
	resetPlayState();
	state.vault = saved.vault;
	state.slots = saved.slots ? sanitizeSlots(saved.slots, state.vault) : [];
	ensureSlots();
	state.internAt = now() + (internIntervalMs(state.vault) || 0);
	showPlay();
	if (!saved.slots) dealAllSlots();
	else {
		publishProfile();
		render();
	}
}

async function startRoom() {
	const password = cleanPassword($("password").value);
	const name = cleanName($("name").value);
	if (password.length < 3) {
		$("lobby-error").textContent = "Password must be at least 3 characters.";
		return;
	}
	const roomId = await roomIdForPassword(password);
	const saveKey = roomKey(roomId);
	let saved = loadSave(saveKey);
	let fresh = false;
	if (hasSavedGame(saveKey)) {
		const choice = await askSaveChoice("this room");
		fresh = choice === "fresh";
		if (fresh) {
			clearSave(saveKey);
			saved = { vault: defaultVault(), slots: null };
		}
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
		resetPlayState();
		state.saveKey = roomKey(net.roomId);
		state.vault = saved.vault;
		state.slots = saved.slots ? sanitizeSlots(saved.slots, state.vault) : [];
		net.vaultState.onChange((value, context) => applyRemoteVault(value, context), { replay: true });
		net.slotState.onChange((value) => applyRemoteSlots(value), { replay: true });
		net.room.onUserJoin(() => {
			refreshHostFlag();
			if (state.isHost) {
				publishVault();
				publishSlots();
			}
			render();
		});
		net.room.onUserLeave(() => {
			refreshHostFlag();
			render();
		});
		net.room.onPeerJoin(() => render());
		net.room.onPeerLeave(() => render());
		net.guessAction.onMessage((payload, { userId }) => {
			if (!state.isHost) return;
			const profile = net.profile.get(userId) || {};
			applyGuess(Number(payload?.slot || 0), payload?.word, {
				id: userId,
				name: profile.name || "Teammate",
			});
		});
		net.sparkAction.onMessage((payload, { userId }) => {
			if (!state.isHost) return;
			const profile = net.profile.get(userId) || {};
			revealOnSlot(Number(payload?.slot || 0), Math.max(1, Math.min(3, Number(payload?.count || 1))), {
				id: userId,
				name: profile.name || "Teammate",
			});
		});
		net.skipAction.onMessage((payload) => {
			if (!state.isHost) return;
			skipSlot(Number(payload?.slot || 0));
		});
		net.undoAction.onMessage((payload) => {
			if (!state.isHost) return;
			const slot = state.slots[Number(payload?.slot || 0)];
			if (!slot || slot.status !== "play" || !slot.guesses.length || slot.undoLeft <= 0) return;
			slot.guesses.pop();
			slot.undoLeft -= 1;
			publishSlots();
			render();
		});
		net.buyAction.onMessage(({ id }, { userId }) => {
			if (!state.isHost) return;
			const result = buyUpgrade(state.vault, id);
			if (result.ok) {
				const profile = net.profile.get(userId) || {};
				state.vault = recordBuyStats(result.vault, { id: userId, name: profile.name || "Teammate" }, id);
				ensureSlots();
				publishVault();
				publishSlots();
				render();
			}
		});
		net.prestigeAction.onMessage(() => {
			if (!state.isHost) return;
			const result = applyPrestige(state.vault);
			if (result.ok) {
				state.vault = result.vault;
				publishVault();
				dealAllSlots();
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
			publishSlots();
		});
		net.scrapAction.onMessage((payload) => {
			if (!state.isHost) return;
			const absent = Math.max(0, Math.min(36, Math.floor(Number(payload?.absent) || 0)));
			const result = applyScrap(state.vault, absent);
			if (!result.pay) return;
			state.vault = result.vault;
			publishVault();
		});
		net.chatAction.onMessage((payload, { userId }) => {
			if (userId === net.userId) return;
			pushChat(payload?.name, payload?.text);
		});
		await new Promise((resolve) => setTimeout(resolve, 1200));
		let remote = net.vaultState.get() || await waitForRemoteVault(net, 2500);
		if (!remote && Object.keys(net.room.getUsers()).length) {
			await net.vaultPull.send({ want: true });
			remote = await waitForRemoteVault(net, 2500);
		}
		let remoteSlots = net.slotState.get() || await waitForRemoteSlots(net, 1800);
		if (remote?.hostId && remote.hostId !== net.userId && onlineIdsInclude(remote.hostId)) {
			state.vault = sanitizeVault(remote);
			state.isHost = false;
			if (!remoteSlots) remoteSlots = await waitForRemoteSlots(net, 2500);
			state.slots = remoteSlots ? (adoptRemoteSlots(remoteSlots) || []) : [];
		} else if (!Object.keys(net.room.getUsers()).length || !remote?.hostId) {
			const base = fresh ? defaultVault() : (remote || saved.vault);
			state.vault = sanitizeVault({ ...base, hostId: net.userId, rev: (base.rev || 0) + 1 });
			state.isHost = true;
			if (!fresh && saved.slots) state.slots = sanitizeSlots(saved.slots, state.vault);
			else if (remoteSlots && !fresh) state.slots = sanitizeSlots(remoteSlots, state.vault);
			else state.slots = [];
			ensureSlots();
			publishVault();
			publishSlots();
		} else {
			state.vault = sanitizeVault(remote);
			refreshHostFlag();
			if (state.isHost) {
				if (remoteSlots) state.slots = sanitizeSlots(remoteSlots, state.vault);
				ensureSlots();
				publishVault();
				publishSlots();
			} else {
				if (!remoteSlots) remoteSlots = await waitForRemoteSlots(net, 2500);
				state.slots = remoteSlots ? (adoptRemoteSlots(remoteSlots) || []) : [];
			}
		}
		if (state.isHost) ensureSlots();
		state.internAt = now() + (internIntervalMs(state.vault) || 0);
		$("lobby-error").textContent = "";
		showPlay();
		publishProfile();
		render();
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
	$("play-solo").disabled = false;
}

function tick() {
	if (state.mode !== "play") return;
	refreshHostFlag();
	syncBoardView();
	const t = now();
	if (state.isHost) {
		const scribeMs = scribeIntervalMs(state.vault);
		for (let i = 0; i < state.slots.length; i += 1) {
			const slot = state.slots[i];
			if (!slot || slot.status !== "play" || !scribeMs) continue;
			if (!slot.scribeAt) slot.scribeAt = t + scribeMs;
			if (t >= slot.scribeAt) {
				revealOnSlot(i, 1);
				const current = state.slots[i];
				if (current) current.scribeAt = t + scribeMs;
				if (state.slotIndex === i && current?.status === "play") {
					state.message = "The scribe inked a letter.";
				}
				publishSlots();
			}
		}
		for (let i = 0; i < state.slots.length; i += 1) {
			const slot = state.slots[i];
			if (slot && slot.status !== "play" && slot.nextAt && t >= slot.nextAt) {
				redealSlot(i);
				publishSlots();
			}
		}
	} else if (state.pendingGuess && now() - state.pendingAt > 2200) {
		state.pendingGuess = false;
	}
	if (state.isHost && internIntervalMs(state.vault) && t >= state.internAt) {
		const result = applyInternTick(state.vault);
		state.vault = result.vault;
		publishVault();
		state.internAt = t + internIntervalMs(state.vault);
	}
	syncBoardView();
}

function renderLobbyHash() {
	const hash = decodeURIComponent(location.hash.replace(/^#/, ""));
	if (hash && !$("password").value) $("password").value = hash;
}

function nextWordMessage(slot) {
	const waitHint = nextWordDelayMs(state.vault) ? "Press Enter to skip." : "Press Enter for the next word.";
	if (slot?.status === "won") return `Cracked. ${waitHint}`;
	return `The word was ${String(slot?.answer || "").toUpperCase()}. ${waitHint}`;
}

async function copyInvite() {
	const link = `${location.origin}${location.pathname}#${encodeURIComponent(state.password)}`;
	try {
		await navigator.clipboard.writeText(state.net ? link : "Solo vault has no invite.");
		setToast(state.net ? "Invite link copied." : "Solo vault has no invite.");
	} catch {
		setToast(state.password || "Nothing to copy.");
	}
}

function showPlayerStats(userId) {
	const person = rosterEntries().find((entry) => entry.id === userId);
	const stats = state.vault.stats?.[userId] || { name: person?.name || "Guest", right: 0, wrong: 0, words: {}, buys: {} };
	const favorites = favoriteWords(stats).map((entry) => `${entry.word.toUpperCase()} ×${entry.count}`).join(", ") || "None yet";
	const buys = Object.entries(stats.buys || {})
		.map(([id, count]) => `${upgradeByIdSafe(id)} ×${count}`)
		.join(", ") || "None yet";
	$("stats-title").textContent = `${stats.name || person?.name || "Guest"} stats`;
	$("stats-body").innerHTML = `
		<p>Letters right: <strong>${Number(stats.right || 0)}</strong></p>
		<p>Letters wrong: <strong>${Number(stats.wrong || 0)}</strong></p>
		<p>Favorite words: <strong>${escapeHtml(favorites)}</strong></p>
		<p>Upgrades bought: <strong>${escapeHtml(buys)}</strong></p>
	`;
	$("stats-pop").hidden = false;
	placeStats(userId);
}

function placeStats(userId) {
	const icon = document.querySelector(`[data-user="${CSS.escape(userId)}"]`);
	const pop = $("stats-pop");
	if (!icon || !pop) return;
	const rect = icon.getBoundingClientRect();
	const width = pop.offsetWidth || 240;
	const height = pop.offsetHeight || 180;
	let left = rect.right + 8;
	if (left + width > window.innerWidth - 8) left = Math.max(8, rect.left - width - 8);
	let top = rect.top;
	if (top + height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - height - 8);
	pop.style.left = `${Math.round(left)}px`;
	pop.style.top = `${Math.round(top)}px`;
}

function occupantsFor(slotIndex) {
	return rosterEntries().filter((person) => Number(person.slot || 0) === slotIndex);
}

function renderSlots() {
	const root = $("slot-bar");
	const players = $("slot-players");
	if (!root || !players) return;
	const entries = rosterEntries();
	const signature = [
		state.slotIndex,
		state.slots.length,
		...state.slots.map((slot) => `${slot.status}:${slot.length}:${slot.guesses.length}`),
		...entries.map((person) => `${person.id}:${person.slot || 0}:${person.name}`),
	].join("|");
	if (signature !== state.slotSig || !root.childElementCount) {
		state.slotSig = signature;
		root.replaceChildren();
		state.slots.forEach((slot, index) => {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "slot-btn";
			button.dataset.slot = String(index);
			if (index === state.slotIndex) button.classList.add("active");
			const count = occupantsFor(index).length;
			const number = document.createElement("strong");
			number.textContent = String(index + 1);
			const badge = document.createElement("span");
			badge.textContent = count ? `${count} here` : "empty";
			button.append(number, badge);
			button.title = slot.status === "play" ? `Slot ${index + 1} · ${slot.length} letters` : `Slot ${index + 1} · waiting for the next word`;
			root.appendChild(button);
		});
	}
	const names = occupantsFor(state.slotIndex).map((person) => person.name || "Guest");
	players.textContent = names.length
		? `On this slot: ${names.join(", ")}`
		: "No one is on this slot.";
}

function render() {
	syncBoardView();
	if (state.mode !== "play" || !state.board) return;
	$("coin-count").textContent = String(state.vault.coins);
	$("lifetime-count").textContent = String(state.vault.lifetime);
	$("prestige-count").textContent = String(state.vault.prestige);
	$("streak-count").textContent = String(state.vault.streak);
	$("room-label").textContent = state.net ? `Room · ${state.isHost ? "host" : "guest"}` : "Solo vault";
	$("toast").textContent = state.toast;
	$("toast").hidden = !state.toast;
	renderSlots();
	renderBoard();
	renderKeyboard();
	renderShop();
	renderRoster();
	renderLog();
	renderChat();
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
	$("undo-btn").disabled = !state.board || state.board.status !== "play" || (currentSlot()?.undoLeft || 0) <= 0 || !state.board.guesses.length;
	$("crow-btn").hidden = levelOf(state.vault, "crow") <= 0;
	$("use-hint").hidden = !state.hint;
	const sparkLevel = levelOf(state.vault, "spark");
	$("spark-btn").hidden = sparkLevel <= 0;
	const sparkWait = Math.max(0, state.sparkAt - now());
	$("spark-btn").disabled = !state.board || state.board.status !== "play" || sparkWait > 0;
	$("spark-btn").textContent = sparkWait > 0 ? `Ink spark · ${Math.ceil(sparkWait / 1000)}s` : "Ink spark";
	const waiting = Boolean(state.board && state.board.status !== "play");
	$("next-word").hidden = !waiting;
	$("next-word").textContent = nextWordDelayMs(state.vault) ? "Skip wait" : "Next word";
	renderDebug();
	$("prestige-btn").disabled = !canPrestige(state.vault);
	$("prestige-btn").textContent = canPrestige(state.vault)
		? `Rebind vault (${prestigeCost() * (state.vault.prestige + 1)} lifetime)`
		: `Rebind at ${prestigeCost() * (state.vault.prestige + 1)} lifetime coins`;
}

function renderBoard() {
	const board = state.board;
	const root = $("board");
	const scroller = $("board-scroll");
	const rows = maxGuesses(state.vault);
	const live = fillCurrentFromLocked();
	const signature = [
		state.slotIndex,
		board.startedAt,
		board.status,
		board.guesses.length,
		board.current,
		board.locked.join(""),
		(board.ink || []).join(""),
		rows,
		state.history.length,
		shelfCount(state.vault),
	].join("|");
	if (signature !== state.boardSig || !root.childElementCount) {
		state.boardSig = signature;
		root.replaceChildren();
		root.style.setProperty("--cols", String(board.length));
		root.style.setProperty("--rows", String(rows));
		root.classList.toggle("golden", board.golden);
		for (const past of state.history) {
			root.appendChild(renderGuessBlock(past, false));
		}
		const current = renderGuessBlock({ ...board, live }, true);
		root.appendChild(current);
		if (state.followBoard) {
			scroller.scrollTop = scroller.scrollHeight;
			state.followBoard = false;
		}
	}
	scroller.classList.toggle("faded", scroller.scrollTop > 4);
	$("word-meta").textContent = `${board.length} letters${board.golden ? " · golden" : ""} · ${board.guesses.length}/${rows}`;
}

function renderGuessBlock(board, current) {
	const block = document.createElement("div");
	block.className = current ? "board-block" : "board-block past";
	block.style.setProperty("--cols", String(board.length));
	const rows = current ? maxGuesses(state.vault) : board.guesses.length;
	const live = board.live || [];
	for (let r = 0; r < rows; r += 1) {
		const row = document.createElement("div");
		row.className = "row";
		if (current && r === board.guesses.length && board.status === "play") row.classList.add("live");
		for (let c = 0; c < board.length; c += 1) {
			const cell = document.createElement("div");
			cell.className = "cell";
			if (r < board.guesses.length) {
				const guess = board.guesses[r];
				cell.textContent = guess.word[c].toUpperCase();
				cell.classList.add(guess.marks[c]);
			} else if (current && r === board.guesses.length && board.status === "play") {
				const letter = live[c] || "";
				cell.textContent = letter.toUpperCase();
				if (board.locked[c]) cell.classList.add("locked");
				else if (letter) cell.classList.add("filled");
			}
			row.appendChild(cell);
		}
		block.appendChild(row);
	}
	return block;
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
		...UPGRADES.map((spec) => `${levelOf(state.vault, spec.id)}:${upgradeUnlocked(state.vault, spec.id) ? 1 : 0}`),
	].join("|");
	if (signature === state.shopSig && root.childElementCount) return;
	state.shopSig = signature;
	const scroll = root.scrollTop;
	root.innerHTML = "";
	for (const spec of UPGRADES) {
		if (!upgradeUnlocked(state.vault, spec.id)) continue;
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
			...(state.net.profile.get() || { name: state.name, slot: state.slotIndex }),
			self: true,
			slot: state.slotIndex,
			solves: personalSolves(state.net.userId, state.name),
		});
		const all = state.net.profile.getAll();
		for (const [id, profile] of Object.entries(all)) {
			if (id === state.net.userId) continue;
			entries.push({
				id,
				...profile,
				self: false,
				solves: personalSolves(id, profile?.name),
			});
		}
	} else {
		entries.push({
			id: "solo",
			name: state.name,
			self: true,
			pattern: state.lastGuess?.pattern || "",
			word: state.lastGuess?.word || "",
			status: state.board?.status || "play",
			row: state.board?.guesses.length || 0,
			max: maxGuesses(state.vault),
			streak: state.vault.streak,
			slot: state.slotIndex,
			solves: personalSolves("solo", state.name),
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
		return [person.id, person.name, person.self ? "1" : "0", host, person.status || "play", person.word || "", person.pattern || "", person.row || 0, person.max || 6, person.streak || 0, person.slot || 0, person.solves || 0].join(":");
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
		const slotNo = Number(person.slot || 0) + 1;
		const solves = Number(person.solves || 0);
		const label = `${person.name || "Guest"}${person.self ? " · you" : ""}${host ? " · host" : ""} · slot ${slotNo} · ${solves} solved`;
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
		meta.textContent = `S${slotNo} · ${solves}`;
		button.append(avatar, name, meta);
		root.appendChild(button);
	}
	const invite = document.createElement("button");
	invite.type = "button";
	invite.className = "roster-icon";
	invite.id = "copy-invite-room";
	invite.title = "Copy invite link";
	invite.setAttribute("aria-label", "Copy invite link");
	const inviteAvatar = document.createElement("span");
	inviteAvatar.className = "avatar invite-avatar";
	inviteAvatar.textContent = "+";
	const inviteName = document.createElement("span");
	inviteName.className = "roster-name";
	inviteName.textContent = "Invite";
	const inviteMeta = document.createElement("span");
	inviteMeta.className = "roster-meta";
	inviteMeta.textContent = "copy link";
	invite.append(inviteAvatar, inviteName, inviteMeta);
	root.appendChild(invite);
}

function pushChat(name, text) {
	const clean = cleanChat(text);
	if (!clean) return;
	state.chat.push({ name: cleanName(name), text: clean });
	state.chat = state.chat.slice(-40);
	state.chatSig = "";
	renderChat();
}

function renderChat() {
	const root = $("chat-log");
	if (!root) return;
	const signature = state.chat.map((entry) => `${entry.name}:${entry.text}`).join("|");
	if (signature === state.chatSig && root.childElementCount === state.chat.length) return;
	state.chatSig = signature;
	root.replaceChildren();
	for (const entry of state.chat) {
		const line = document.createElement("p");
		line.textContent = `${entry.name}: ${entry.text}`;
		root.appendChild(line);
	}
	root.scrollTop = root.scrollHeight;
}

function applyTheme(theme) {
	const next = theme === "dark" ? "dark" : "light";
	document.documentElement.dataset.theme = next;
	saveTheme(next);
	for (const button of document.querySelectorAll("[data-theme-toggle]")) {
		button.textContent = next === "dark" ? "Light mode" : "Dark mode";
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

function selectSlot(index) {
	if (index < 0 || index >= state.slots.length) return;
	state.slotIndex = index;
	state.hint = "";
	state.followBoard = true;
	state.boardSig = "";
	state.slotSig = "";
	state.pendingGuess = false;
	syncBoardView();
	publishProfile();
	render();
}

function onKey(event) {
	if (state.mode !== "play") return;
	if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
	if (event.key === "Escape" && !$("stats-pop").hidden) {
		event.preventDefault();
		$("stats-pop").hidden = true;
		return;
	}
	if (event.key === "Enter") {
		event.preventDefault();
		pressEnter();
		return;
	}
	if (event.key === "Backspace") {
		event.preventDefault();
		eraseLetter();
		return;
	}
	const letter = latinLetterFromKey(event);
	if (letter) {
		event.preventDefault();
		typeLetter(letter);
	}
}

function noteDebugDigit(event) {
	const code = String(event.code || "");
	if (!/^Numpad[0-9]$/.test(code)) {
		if (!code.startsWith("Numpad")) state.debugBuffer = "";
		return;
	}
	state.debugBuffer = `${state.debugBuffer || ""}${code.slice(6)}`.slice(-4);
	if (state.debugBuffer === "6767") {
		state.debugBuffer = "";
		state.debugOpen = true;
		setToast("Debug tools unlocked.");
		renderDebug();
	}
}

function renderDebug() {
	const panel = $("debug-panel");
	if (!panel) return;
	panel.hidden = !state.debugOpen;
	if (!state.debugOpen) return;
	const slot = currentSlot();
	$("debug-answer").textContent = slot?.answer ? slot.answer.toUpperCase() : "—";
}

function debugCoins() {
	if (!state.debugOpen) return;
	state.vault = { ...state.vault, coins: state.vault.coins + 250, lifetime: state.vault.lifetime + 250, rev: state.vault.rev + 1 };
	publishVault();
	setToast("Debug: +250 coins");
	render();
}

function debugReveal() {
	if (!state.debugOpen) return;
	revealLetter(1);
	renderDebug();
}

function debugSolve() {
	if (!state.debugOpen) return;
	const slot = currentSlot();
	if (!slot || slot.status !== "play") return;
	if (!state.net || state.isHost) applyGuess(state.slotIndex, slot.answer, { id: localUserId(), name: state.name });
	else {
		state.pendingGuess = true;
		state.pendingAt = now();
		state.net.guessAction.send({ slot: state.slotIndex, word: slot.answer }, { target: electHostId(state.net, state.vault) });
	}
	renderDebug();
}

function bind() {
	applyTheme(loadTheme());
	for (const button of document.querySelectorAll("[data-theme-toggle]")) {
		button.addEventListener("click", () => {
			applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
		});
	}
	$("chat-form").addEventListener("submit", (event) => {
		event.preventDefault();
		const text = cleanChat($("chat-input").value);
		if (!text) return;
		pushChat(state.name, text);
		if (state.net) state.net.chatAction.send({ name: state.name, text });
		$("chat-input").value = "";
	});
	$("board-scroll").addEventListener("scroll", () => {
		$("board-scroll").classList.toggle("faded", $("board-scroll").scrollTop > 4);
	});
	$("slot-bar").addEventListener("click", (event) => {
		const button = event.target.closest("[data-slot]");
		if (button) selectSlot(Number(button.dataset.slot));
	});
	window.addEventListener("resize", () => {
		if (state.mode !== "play") return;
		state.followBoard = true;
		state.boardSig = "";
		render();
	});
	$("name").value = loadName();
	renderLobbyHash();
	$("play-solo").addEventListener("click", startSolo);
	$("join-room").addEventListener("click", startRoom);
	$("continue-save").addEventListener("click", () => finishSaveChoice("continue"));
	$("fresh-save").addEventListener("click", () => finishSaveChoice("fresh"));
	$("undo-btn").addEventListener("click", undoGuess);
	$("fold-table").addEventListener("click", () => {
		const folded = document.querySelector(".side").classList.toggle("table-folded");
		$("fold-table").textContent = folded ? "Show" : "Hide";
		$("fold-table").setAttribute("aria-expanded", folded ? "false" : "true");
	});
	$("stats-close").addEventListener("click", () => { $("stats-pop").hidden = true; });
	$("stats-pop").addEventListener("click", (event) => {
		if (event.target === $("stats-pop")) $("stats-pop").hidden = true;
	});
	$("crow-btn").addEventListener("click", askCrow);
	$("use-hint").addEventListener("click", useHint);
	$("spark-btn").addEventListener("click", useSpark);
	$("next-word").addEventListener("click", pressEnter);
	$("prestige-btn").addEventListener("click", prestige);
	$("copy-invite").addEventListener("click", copyInvite);
	$("roster-list").addEventListener("click", (event) => {
		if (event.target.closest("#copy-invite-room")) copyInvite();
	});
	$("keyboard").addEventListener("click", (event) => {
		const button = event.target.closest("[data-key]");
		if (!button) return;
		const key = button.dataset.key;
		if (key === "enter") pressEnter();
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
		if (!$("stats-pop").hidden && $("stats-pop").dataset.user === button.dataset.user) {
			$("stats-pop").hidden = true;
			return;
		}
		$("stats-pop").dataset.user = button.dataset.user;
		showPlayerStats(button.dataset.user);
	});
	document.addEventListener("click", (event) => {
		if ($("stats-pop").hidden) return;
		if (event.target.closest("#stats-pop") || event.target.closest("[data-user]")) return;
		$("stats-pop").hidden = true;
	});
	window.addEventListener("keydown", (event) => {
		noteDebugDigit(event);
		onKey(event);
	});
	$("debug-coins").addEventListener("click", debugCoins);
	$("debug-reveal").addEventListener("click", debugReveal);
	$("debug-solve").addEventListener("click", debugSolve);
	$("debug-skip").addEventListener("click", pressEnter);
	$("debug-close").addEventListener("click", () => {
		state.debugOpen = false;
		renderDebug();
	});
	setInterval(() => {
		tick();
		if (state.mode === "play") render();
	}, 250);
}

bind();
