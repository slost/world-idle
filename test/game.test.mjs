import test from "node:test";
import assert from "node:assert/strict";
import { scoreGuess, isAllowedGuess, filterAnswers } from "../js/wordle.js";
import {
	applySolve,
	buyUpgrade,
	defaultVault,
	rollLength,
	solvePay,
	upgradeCost,
	upgradeUnlocked,
	nextWordDelayMs,
	scrapPay,
	shelfCount,
} from "../js/economy.js";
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

test("payday and longer words increase solve pay", () => {
	const vault = defaultVault();
	const shortPay = solvePay(vault, { length: 3, guessesUsed: 3, won: true });
	const longPay = solvePay(vault, { length: 6, guessesUsed: 3, won: true });
	assert.ok(longPay > shortPay);
	vault.upgrades.payday = 5;
	assert.ok(solvePay(vault, { length: 3, guessesUsed: 3, won: true }) > shortPay);
});

test("buying an upgrade spends coins and raises the level", () => {
	const vault = defaultVault();
	vault.coins = 1000;
	vault.lifetime = 40;
	const cost = upgradeCost("scribe", 0);
	const result = buyUpgrade(vault, "scribe");
	assert.equal(result.ok, true);
	assert.equal(result.vault.upgrades.scribe, 1);
	assert.equal(result.vault.coins, 1000 - cost);
});

test("the shop starts with a few upgrades and lexicon prices jump", () => {
	const vault = defaultVault();
	assert.equal(upgradeUnlocked(vault, "lexicon"), true);
	assert.equal(upgradeUnlocked(vault, "latch"), true);
	assert.equal(upgradeUnlocked(vault, "scribe"), false);
	assert.equal(upgradeUnlocked(vault, "scrap"), false);
	vault.lifetime = 15;
	assert.equal(upgradeUnlocked(vault, "scrap"), true);
	assert.equal(upgradeUnlocked(vault, "strict"), true);
	const first = upgradeCost("lexicon", 0);
	const second = upgradeCost("lexicon", 1);
	const third = upgradeCost("lexicon", 2);
	assert.ok(second > first * 2);
	assert.ok(third > second * 2);
});

test("scrap pay stays small and grows with the upgrade", () => {
	const vault = defaultVault();
	assert.equal(scrapPay(vault, 3), 0);
	vault.upgrades.scrap = 1;
	assert.equal(scrapPay(vault, 3), 1);
	vault.upgrades.scrap = 4;
	assert.ok(scrapPay(vault, 3) > scrapPay({ ...vault, upgrades: { ...vault.upgrades, scrap: 1 } }, 3));
});

test("next words wait between 3 and 5 seconds", () => {
	const vault = defaultVault();
	assert.equal(nextWordDelayMs(vault), 4000);
	vault.upgrades.quick = 5;
	assert.equal(nextWordDelayMs(vault), 3000);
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
	vault = applySolve(vault, { name: "Mina", word: "cat", length: 3, guessesUsed: 2, won: true }).vault;
	assert.ok(vault.coins > 0);
	assert.equal(vault.streak, 1);
	vault = applySolve(vault, { name: "Mina", word: "dog", length: 3, guessesUsed: 6, won: false }).vault;
	assert.equal(vault.streak, 0);
});

test("lexicon level 0 always deals 3-letter words", () => {
	const vault = defaultVault();
	for (let i = 0; i < 20; i += 1) {
		assert.equal(rollLength(vault, () => i / 20), 3);
	}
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

test("the same password maps to the same room id", async () => {
	const a = await roomIdForPassword("amber-ink");
	const b = await roomIdForPassword("amber-ink");
	const c = await roomIdForPassword("other-room");
	assert.equal(a, b);
	assert.notEqual(a, c);
	assert.match(a, /^wm-[0-9a-f]{20}$/);
});
