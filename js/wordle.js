import { ALLOWED, ANSWERS } from "./words.js";

export const LENGTHS = [3, 4, 5, 6];

export function normalizeWord(value) {
	return String(value || "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z]/g, "");
}

export function isAllowedGuess(word) {
	const guess = normalizeWord(word);
	const set = ALLOWED[guess.length];
	return Boolean(set && set.has(guess));
}

export function answersFor(length) {
	return ANSWERS[length] || [];
}

export function scoreGuess(guess, answer) {
	const g = normalizeWord(guess);
	const a = normalizeWord(answer);
	if (g.length !== a.length) {
		throw new Error("Guess and answer must be the same length.");
	}
	const marks = Array(g.length).fill("absent");
	const remaining = {};
	for (let i = 0; i < a.length; i += 1) {
		if (g[i] === a[i]) {
			marks[i] = "correct";
		} else {
			remaining[a[i]] = (remaining[a[i]] || 0) + 1;
		}
	}
	for (let i = 0; i < g.length; i += 1) {
		if (marks[i] === "correct") continue;
		const letter = g[i];
		if (remaining[letter]) {
			marks[i] = "present";
			remaining[letter] -= 1;
		}
	}
	return marks;
}

export function guessFits(answer, guess, marks) {
	const scored = scoreGuess(guess, answer);
	return scored.every((mark, index) => mark === marks[index]);
}

export function fitsHistory(word, history) {
	return history.every((entry) => {
		const marks = scoreGuess(entry.word, word);
		return marks.every((mark, index) => mark === entry.marks[index]);
	});
}

export function filterAnswers(length, history) {
	return answersFor(length).filter((answer) =>
		history.every((entry) => guessFits(answer, entry.word, entry.marks)),
	);
}

const ABBREVIATIONS = new Set([
	"pst", "lcd", "gps", "lbs", "mph", "cst", "hrs", "rpm", "mhz", "mrs", "msg",
	"std", "pts", "fwd", "str", "ppm", "pct", "mpg", "bbs", "blvd", "ctrl",
]);

export function isAbbreviation(word) {
	const clean = normalizeWord(word);
	if (ABBREVIATIONS.has(clean)) return true;
	return clean.length <= 4 && clean.length >= 3 && !/[aeiouy]/.test(clean);
}

export function pickAnswer(length, rng = Math.random, avoid = []) {
	const pool = answersFor(length);
	if (!pool.length) throw new Error(`No answers for length ${length}.`);
	const blocked = new Set(avoid);
	const fresh = pool.filter((word) => !blocked.has(word));
	const list = fresh.length ? fresh : pool;
	const weights = list.map((word) => (isAbbreviation(word) ? 0.12 : 1));
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	let ticket = rng() * total;
	for (let i = 0; i < list.length; i += 1) {
		ticket -= weights[i];
		if (ticket <= 0) return list[i];
	}
	return list[list.length - 1];
}

export function suggestAnswer(length, history, rng = Math.random) {
	const remaining = filterAnswers(length, history);
	const pool = remaining.length ? remaining : answersFor(length);
	return {
		word: pool[Math.floor(rng() * pool.length)],
		remaining: remaining.length,
	};
}

export function keyboardMarks(history) {
	const rank = { absent: 1, present: 2, correct: 3 };
	const marks = {};
	for (const entry of history) {
		for (let i = 0; i < entry.word.length; i += 1) {
			const letter = entry.word[i];
			const mark = entry.marks[i];
			if (!marks[letter] || rank[mark] > rank[marks[letter]]) {
				marks[letter] = mark;
			}
		}
	}
	return marks;
}

export function vowelsIn(answer) {
	const vowels = ["a", "e", "i", "o", "u"];
	return vowels.filter((letter) => answer.includes(letter));
}

export function missingGreens(answer, locked) {
	const spots = [];
	for (let i = 0; i < answer.length; i += 1) {
		if (locked[i] !== answer[i]) spots.push(i);
	}
	return spots;
}
