import test from "node:test";
import assert from "node:assert/strict";
import { scoreGuess, isAllowedGuess, filterAnswers, isAbbreviation, pickAnswer } from "../js/wordle.js";
import {
	applySolve,
	buyUpgrade,
	defaultVault,
	nextUnlockNote,
	rowWinBonus,
	shownWinPay,
	solvePay,
	upgradeCost,
	upgradeUnlocked,
	nextWordDelayMs,
	recordGuessStats,
	recordUnknownGuess,
	favoriteWords,
	letterPay,
	applyLetterPay,
	scrapPay,
	shelfCount,
	slotCount,
	slotLength,
	sparkCooldownMs,
	maxGuesses,
	wordDurationMs,
} from "../js/economy.js";
import { latinLetterFromKey } from "../js/thai.js";
import { rememberSlot, sanitizeSlots, slotAutoComplete, slotCount as slotsFromHelper } from "../js/slots.js";
import { fitsHistory } from "../js/wordle.js";
import { cleanChat } from "../js/net.js";
import { roomIdForPassword } from "../js/net.js";
import { avatarHue, cleanGuessWord, cleanPattern, guessAdvanced, initials } from "../js/roster.js";

test("scoreGuess marks exact, present, and duplicate letters", () => {
	assert.deepEqual(scoreGuess("cat", "cat"), ["correct", "correct", "correct"]);
	assert.deepEqual(scoreGuess("act", "cat"), ["present", "present", "correct"]);
	assert.deepEqual(scoreGuess("bee", "bed"), ["correct", "correct", "absent"]);
	assert.deepEqual(scoreGuess("ball", "able"), ["present", "present", "correct", "absent"]);
});

test("dictionary accepts common answers and rejects junk", () => {
	assert.equal(isAllowedGuess("cat"), true);
	assert.equal(isAllowedGuess("zzzzz"), false);
});

test("filterAnswers keeps only words that match the clue history", () => {
	const history = [{ word: "cat", marks: scoreGuess("cat", "car") }];
	const remaining = filterAnswers(3, history);
	assert.equal(remaining.includes("car"), true);
	assert.equal(remaining.includes("cat"), false);
});

test("extra line starts at 5 on the first slot and stays cheaper later", () => {
	assert.equal(upgradeCost("rows", 0, 0), 5);
	assert.ok(upgradeCost("rows", 1, 0) > 5);
	assert.ok(upgradeCost("rows", 0, 1) > upgradeCost("rows", 0, 0));
	assert.equal(upgradeCost("scribe", 0, 1), upgradeCost("scribe", 0, 0));
});

test("shown win pay stays fixed while a word is in progress", () => {
	const vault = defaultVault();
	assert.equal(shownWinPay(vault, { length: 3 }), 10);
	assert.equal(shownWinPay(vault, { length: 3, golden: true }), 50);
	assert.ok(solvePay(vault, { length: 3, guessesUsed: 1, won: true }) > shownWinPay(vault, { length: 3 }));
	vault.upgrades.payday = 1;
	assert.equal(shownWinPay(vault, { length: 3 }), 12);
});

test("row bonus is the extra win gold from the current guess row", () => {
	const vault = defaultVault();
	assert.equal(rowWinBonus(vault, { length: 3, guessesUsed: 1 }), 16);
	assert.equal(shownWinPay(vault, { length: 3 }) + rowWinBonus(vault, { length: 3, guessesUsed: 1 }), 26);
	assert.ok(rowWinBonus(vault, { length: 3, guessesUsed: 3 }) < rowWinBonus(vault, { length: 3, guessesUsed: 1 }));
});

test("unlock notes say what the current tab still needs", () => {
	const vault = defaultVault();
	assert.match(nextUnlockNote(vault, "slot", 0), /lifetime coins to unlock Auto Scribe/);
	assert.match(nextUnlockNote(vault, "team"), /Buy 1 more upgrade to unlock Heavier Purse/);
	assert.match(nextUnlockNote(vault, "personal"), /lifetime coins to unlock Spare Minute/);
	assert.equal(upgradeUnlocked(vault, "hotkeys"), true);
});

test("payday and longer words increase solve pay", () => {
	const vault = defaultVault();
	const shortPay = solvePay(vault, { length: 3, guessesUsed: 3, won: true });
	const longPay = solvePay(vault, { length: 6, guessesUsed: 3, won: true });
	assert.ok(longPay > shortPay);
	vault.upgrades.payday = 5;
	assert.ok(solvePay(vault, { length: 3, guessesUsed: 3, won: true }) > shortPay);
});

test("buying a slot upgrade spends coins and raises that slot", () => {
	const vault = defaultVault();
	vault.coins = 1000;
	vault.lifetime = 40;
	const cost = upgradeCost("scribe", 0);
	assert.equal(upgradeUnlocked(vault, "scribe", 0), true);
	const result = buyUpgrade(vault, "scribe", 0);
	assert.equal(result.ok, true);
	assert.equal(result.vault.slotUpgrades[0].scribe, 1);
	assert.equal(result.vault.slotUpgrades[1].scribe, 0);
	assert.equal(result.vault.coins, 1000 - cost);
});

test("the shop starts with a few upgrades and slot prices jump", () => {
	const vault = defaultVault();
	assert.equal(upgradeUnlocked(vault, "slots"), true);
	assert.equal(upgradeUnlocked(vault, "clock"), true);
	assert.equal(upgradeUnlocked(vault, "latch"), false);
	assert.equal(upgradeUnlocked(vault, "scrap"), false);
	vault.upgrades.slots = 1;
	assert.equal(upgradeUnlocked(vault, "payday"), true);
	assert.equal(upgradeUnlocked(vault, "latch"), false);
	vault.upgrades.clock = 1;
	assert.equal(upgradeUnlocked(vault, "latch"), true);
	const first = upgradeCost("slots", 0);
	const second = upgradeCost("slots", 1);
	const third = upgradeCost("slots", 2);
	assert.ok(second > first * 2);
	assert.ok(third > second * 2);
});

test("correct letters pay immediately and a solve still pays a bonus", () => {
	const vault = defaultVault();
	assert.equal(letterPay(vault, 0), 0);
	assert.equal(letterPay(vault, 2), 2);
	const paid = applyLetterPay(vault, 2);
	assert.equal(paid.pay, 2);
	assert.equal(paid.vault.coins, 2);
	const solved = applySolve(paid.vault, { name: "Mina", word: "cat", length: 3, guessesUsed: 2, won: true });
	assert.ok(solved.vault.coins > paid.vault.coins);
});

test("scrap pay stays small and grows with the upgrade", () => {
	const vault = defaultVault();
	assert.equal(scrapPay(vault, 3), 0);
	vault.upgrades.scrap = 1;
	assert.equal(scrapPay(vault, 3), 1);
	vault.upgrades.scrap = 4;
	assert.ok(scrapPay(vault, 3) > scrapPay({ ...vault, upgrades: { ...vault.upgrades, scrap: 1 } }, 3));
});

test("next words wait for Enter until Quick Bind is bought, then speed up", () => {
	const vault = defaultVault();
	assert.equal(nextWordDelayMs(vault, 0), 0);
	vault.slotUpgrades[0].quick = 1;
	assert.equal(nextWordDelayMs(vault, 0), 4000);
	vault.slotUpgrades[0].quick = 5;
	assert.equal(nextWordDelayMs(vault, 0), 2000);
	assert.equal(nextWordDelayMs(vault, 1), 0);
	assert.ok(upgradeCost("slots", 2) < 400);
	assert.equal(shelfCount(vault), 1);
	vault.upgrades.shelf = 2;
	assert.equal(shelfCount(vault), 3);
});

test("strict guesses must keep earlier clue marks", () => {
	const history = [{ word: "cat", marks: scoreGuess("cat", "car") }];
	assert.equal(fitsHistory("car", history), true);
	assert.equal(fitsHistory("dog", history), false);
	assert.equal(cleanChat("  hi   there  "), "hi there");
});

test("a solve report adds coins and a miss resets the streak", () => {
	let vault = defaultVault();
	vault = applySolve(vault, { playerId: "mina", name: "Mina", word: "cat", length: 3, guessesUsed: 2, won: true }).vault;
	assert.ok(vault.coins > 0);
	assert.equal(vault.streak, 1);
	assert.equal(vault.credits.mina.solves, 1);
	vault = applySolve(vault, { playerId: "mina", name: "Mina", word: "dog", length: 3, guessesUsed: 6, won: false }).vault;
	assert.equal(vault.streak, 0);
	assert.equal(vault.credits.mina.solves, 1);
});

test("each slot deals its own letter count and starts with three lines", () => {
	const vault = defaultVault();
	assert.equal(slotLength(0), 3);
	assert.equal(slotLength(1), 4);
	assert.equal(slotLength(2), 5);
	assert.equal(slotLength(3), 6);
	assert.equal(maxGuesses(vault, 0), 3);
	assert.equal(wordDurationMs(vault), 60000);
	vault.upgrades.clock = 2;
	assert.equal(wordDurationMs(vault), 80000);
	vault.slotUpgrades[0].rows = 2;
	assert.equal(maxGuesses(vault, 0), 5);
});

test("abbreviations are valid answers but are dealt less often", () => {
	assert.equal(isAbbreviation("gps"), true);
	assert.equal(isAbbreviation("cat"), false);
	let abbreviations = 0;
	for (let i = 0; i < 400; i += 1) {
		if (isAbbreviation(pickAnswer(3, () => i / 400))) abbreviations += 1;
	}
	assert.ok(abbreviations < 40);
});

test("guesses outside the dictionary are counted", () => {
	const vault = defaultVault();
	recordUnknownGuess(vault, { id: "mina", name: "Mina" });
	recordUnknownGuess(vault, { id: "mina", name: "Mina" });
	assert.equal(vault.stats.mina.unknown, 2);
});

test("roster helpers keep guess popups to plain words and new sequences", () => {
	assert.equal(initials("Mina Park"), "MP");
	assert.equal(cleanGuessWord("Cat!"), "cat");
	assert.equal(cleanGuessWord("<b>cat</b>"), "bcatb");
	assert.equal(cleanGuessWord("<i>"), "");
	assert.equal(cleanPattern("cpa", 3), "cpa");
	assert.equal(cleanPattern("cz", 3), "");
	assert.equal(guessAdvanced(undefined, 1), false);
	assert.equal(guessAdvanced(1, 1), false);
	assert.equal(guessAdvanced(1, 2), true);
	assert.equal(avatarHue("mina"), avatarHue("mina"));
});

test("shared slots start at one and grow with the upgrade", () => {
	const vault = defaultVault();
	assert.equal(slotCount(vault), 1);
	assert.equal(slotsFromHelper(vault), 1);
	vault.upgrades.slots = 2;
	assert.equal(slotCount(vault), 3);
	const slots = sanitizeSlots([], vault);
	assert.equal(slots.length, 3);
	assert.equal(slots[0].status, "play");
	assert.equal(slots[0].answer.length, 3);
	assert.equal(slots[1].answer.length, 4);
	assert.equal(slots[2].answer.length, 5);
});

test("a finished slot keeps shelf history and drops it when the shelf is one", () => {
	const vault = defaultVault();
	const slot = {
		status: "won",
		length: 3,
		golden: false,
		guesses: [{ word: "cat", marks: ["correct", "correct", "correct"] }],
		history: [],
	};
	assert.deepEqual(rememberSlot(slot, vault).history, []);
	vault.upgrades.shelf = 2;
	assert.equal(rememberSlot(slot, vault).history.length, 1);
});

test("player stats count right and wrong letters and favorite words", () => {
	const vault = defaultVault();
	recordGuessStats(vault, { id: "mina", name: "Mina" }, "cat", ["correct", "absent", "present"]);
	recordGuessStats(vault, { id: "mina", name: "Mina" }, "cat", ["correct", "correct", "correct"]);
	assert.equal(vault.stats.mina.right, 4);
	assert.equal(vault.stats.mina.wrong, 2);
	assert.deepEqual(favoriteWords(vault.stats.mina), [{ word: "cat", count: 2 }]);
});

test("auto ink counts as a completed word once every letter is filled", () => {
	const slot = {
		answer: "cat",
		locked: ["", "a", ""],
		ink: ["c", "", "t"],
	};
	assert.equal(slotAutoComplete(slot), true);
	assert.equal(slotAutoComplete({ ...slot, ink: ["c", "", ""] }), false);
});

test("ink spark cooldown shrinks as the skill is upgraded", () => {
	const vault = defaultVault();
	assert.equal(sparkCooldownMs(vault), 0);
	vault.upgrades.spark = 1;
	assert.equal(sparkCooldownMs(vault), 14000);
	vault.upgrades.spark = 6;
	assert.equal(sparkCooldownMs(vault), 4000);
});

test("thai kedmanee keys convert to english letters", () => {
	assert.equal(latinLetterFromKey({ key: "a", code: "KeyA" }), "a");
	assert.equal(latinLetterFromKey({ key: "ฟ", code: "KeyA" }), "a");
	assert.equal(latinLetterFromKey({ key: "ห", code: "KeyS" }), "s");
	assert.equal(latinLetterFromKey({ key: "ก", code: "KeyD" }), "d");
	assert.equal(latinLetterFromKey({ key: "Process", code: "KeyC" }), "c");
	assert.equal(latinLetterFromKey({ key: "Enter", code: "Enter" }), "");
});

test("the same password maps to the same room id", async () => {
	const a = await roomIdForPassword("amber-ink");
	const b = await roomIdForPassword("amber-ink");
	const c = await roomIdForPassword("other-room");
	assert.equal(a, b);
	assert.notEqual(a, c);
	assert.match(a, /^wm-[0-9a-f]{20}$/);
});
