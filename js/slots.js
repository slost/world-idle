import { goldenChance, levelOf, maxGuesses, shelfCount, slotLength, wordDurationMs } from "./economy.js";
import { pickAnswer } from "./wordle.js";

export function slotCount(vault) {
	return 1 + levelOf(vault, "slots");
}

function emptyLocked(length) {
	return Array(length).fill("");
}

export function dealSlot(vault, index, rng = Math.random, recent = []) {
	const length = slotLength(index);
	const answer = pickAnswer(length, rng, recent);
	const golden = rng() < goldenChance(vault);
	const locked = emptyLocked(length);
	const ink = emptyLocked(length);
	const free = Math.min(levelOf(vault, "freeink"), length);
	const spots = [...Array(length).keys()];
	for (let i = 0; i < free; i += 1) {
		const pick = spots.splice(Math.floor(rng() * spots.length), 1)[0];
		ink[pick] = answer[pick];
	}
	const startedAt = Date.now();
	return {
		index,
		length,
		answer,
		golden,
		guesses: [],
		locked,
		ink,
		status: "play",
		startedAt,
		endsAt: startedAt + wordDurationMs(vault),
		nextAt: 0,
		undoLeft: levelOf(vault, "undo"),
		scribeAt: 0,
		typerAt: 0,
		history: [],
	};
}

export function sanitizeGuess(raw, length) {
	const word = String(raw?.word || "").toLowerCase().replace(/[^a-z]/g, "");
	const marks = Array.isArray(raw?.marks) ? raw.marks.map((mark) => (mark === "correct" || mark === "present" ? mark : "absent")) : [];
	if (word.length !== length || marks.length !== length) return null;
	return { word, marks };
}

export function sanitizeSlot(raw, index, vault) {
	const length = slotLength(index);
	const answer = String(raw?.answer || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, length);
	const guesses = Array.isArray(raw?.guesses) ? raw.guesses.map((guess) => sanitizeGuess(guess, length)).filter(Boolean).slice(0, maxGuesses(vault, index)) : [];
	const locked = emptyLocked(length);
	const ink = emptyLocked(length);
	if (Array.isArray(raw?.locked)) {
		for (let i = 0; i < length; i += 1) {
			const letter = String(raw.locked[i] || "").toLowerCase();
			locked[i] = /^[a-z]$/.test(letter) ? letter : "";
		}
	}
	if (Array.isArray(raw?.ink)) {
		for (let i = 0; i < length; i += 1) {
			const letter = String(raw.ink[i] || "").toLowerCase();
			ink[i] = /^[a-z]$/.test(letter) ? letter : "";
		}
	}
	const history = Array.isArray(raw?.history)
		? raw.history.slice(-(Math.max(0, shelfCount(vault) - 1))).map((entry) => ({
			length: slotLength(index),
			golden: Boolean(entry?.golden),
			status: entry?.status === "lost" ? "lost" : "won",
			guesses: Array.isArray(entry?.guesses) ? entry.guesses.map((guess) => sanitizeGuess(guess, slotLength(index))).filter(Boolean) : [],
		}))
		: [];
	const startedAt = Number(raw?.startedAt || Date.now());
	const endsAt = Number(raw?.endsAt || 0) || startedAt + wordDurationMs(vault);
	const usable = answer.length === length;
	return {
		index,
		length,
		answer: usable ? answer : "",
		golden: Boolean(raw?.golden),
		guesses: usable ? guesses : [],
		locked: usable ? locked : emptyLocked(length),
		ink: usable ? ink : emptyLocked(length),
		status: usable && (raw?.status === "won" || raw?.status === "lost") ? raw.status : "play",
		startedAt,
		endsAt,
		nextAt: Number(raw?.nextAt || 0),
		undoLeft: Math.max(0, Math.floor(Number(raw?.undoLeft || 0))),
		scribeAt: Number(raw?.scribeAt || 0),
		typerAt: Number(raw?.typerAt || 0),
		history,
	};
}

export function sanitizeSlots(raw, vault) {
	const count = slotCount(vault);
	const list = Array.isArray(raw) ? raw : [];
	const slots = [];
	for (let i = 0; i < count; i += 1) {
		const slot = list[i] ? sanitizeSlot(list[i], i, vault) : null;
		slots.push(slot && slot.answer ? slot : dealSlot(vault, i));
	}
	return slots;
}

export function assistLetter(slot, index) {
	return slot?.locked?.[index] || slot?.ink?.[index] || "";
}

export function slotAutoComplete(slot) {
	if (!slot?.answer) return false;
	for (let i = 0; i < slot.answer.length; i += 1) {
		if (assistLetter(slot, i) !== slot.answer[i]) return false;
	}
	return true;
}

export function rememberSlot(slot, vault) {
	if (!slot || slot.status === "play") return slot;
	const history = [
		...(slot.history || []),
		{
			length: slot.length,
			golden: slot.golden,
			status: slot.status,
			guesses: slot.guesses.map((guess) => ({ word: guess.word, marks: [...guess.marks] })),
		},
	];
	const keep = Math.max(0, shelfCount(vault) - 1);
	return { ...slot, history: keep ? history.slice(-keep) : [] };
}
