export const LENGTH_PAY = { 3: 10, 4: 22, 5: 48, 6: 110 };

export const SLOT_LENGTHS = [3, 4, 5, 6];
export const BASE_WORD_MS = 60000;
export const BASE_GUESSES = 3;

export const SLOT_UPGRADES = [
	{
		id: "rows",
		name: "Extra Line",
		desc: "This slot starts with 3 lines. Each level adds one more guess.",
		max: 4,
		base: 5,
		growth: 1.85,
		unlock: { lifetime: 0 },
		scope: "slot",
	},
	{
		id: "scribe",
		name: "Auto Scribe",
		desc: "Every few seconds, a correct letter is filled onto this slot.",
		max: 8,
		base: 25,
		growth: 1.55,
		unlock: { lifetime: 20 },
		scope: "slot",
	},
	{
		id: "quick",
		name: "Quick Bind",
		desc: "Automatically deal the next word on this slot. Each level is faster.",
		max: 5,
		base: 22,
		growth: 1.45,
		unlock: { lifetime: 0 },
		scope: "slot",
	},
	{
		id: "typer",
		name: "Auto Quill",
		desc: "Submits a fitting word on its own. The guess never appears in the typing row.",
		max: 6,
		base: 48,
		growth: 1.6,
		unlock: { lifetime: 40 },
		scope: "slot",
	},
];

export const UPGRADES = [
	{
		id: "slots",
		name: "Letter Slots",
		desc: "Open the next slot. Slot 1 is 3 letters, then 4, 5, and 6.",
		max: 3,
		base: 28,
		growth: 2.15,
		unlock: { lifetime: 0 },
		scope: "team",
	},
	{
		id: "clock",
		name: "Longer Hour",
		desc: "Each word lasts longer before the slot deals a new one.",
		max: 6,
		base: 24,
		growth: 1.5,
		unlock: { lifetime: 0 },
		scope: "team",
	},
	{
		id: "payday",
		name: "Heavier Purse",
		desc: "Each solve pays more coins.",
		max: 20,
		base: 15,
		growth: 1.42,
		unlock: { lifetime: 0 },
		scope: "team",
	},
	{
		id: "latch",
		name: "Green Latch",
		desc: "Correct letters stay locked on the next guess.",
		max: 1,
		base: 20,
		growth: 1,
		unlock: { lifetime: 0 },
		scope: "team",
	},
	{
		id: "spark",
		name: "Ink Spark",
		desc: "Fill one random correct letter. Each level shortens the cooldown.",
		max: 6,
		base: 30,
		growth: 1.55,
		unlock: { lifetime: 0 },
		scope: "personal",
	},
	{
		id: "crow",
		name: "Hint Crow",
		desc: "A crow suggests a legal word that still fits your clues.",
		max: 6,
		base: 40,
		growth: 1.58,
		unlock: { lifetime: 90 },
		scope: "personal",
	},
	{
		id: "solve",
		name: "True Line",
		desc: "Submit the correct word on the slot you are playing.",
		max: 4,
		base: 80,
		growth: 1.7,
		unlock: { lifetime: 60 },
		scope: "personal",
	},
	{
		id: "hourglass",
		name: "Spare Minute",
		desc: "Add time to the slot you are playing.",
		max: 4,
		base: 34,
		growth: 1.55,
		unlock: { lifetime: 20 },
		scope: "personal",
	},
	{
		id: "freeink",
		name: "Free Ink",
		desc: "Start each word with letters already revealed.",
		max: 3,
		base: 55,
		growth: 2.15,
		unlock: { lifetime: 40 },
		scope: "team",
	},
	{
		id: "streak",
		name: "Streak Ink",
		desc: "Consecutive solves raise a shared pay multiplier.",
		max: 8,
		base: 35,
		growth: 1.5,
		unlock: { lifetime: 140 },
		scope: "team",
	},
	{
		id: "echo",
		name: "Team Echo",
		desc: "When a teammate solves a word, you receive a free letter.",
		max: 3,
		base: 60,
		growth: 1.9,
		unlock: { lifetime: 220 },
		scope: "team",
	},
	{
		id: "vowels",
		name: "Vowel Lamp",
		desc: "Shows which vowels appear in the secret word.",
		max: 1,
		base: 45,
		growth: 1,
		unlock: { lifetime: 90 },
		scope: "team",
	},
	{
		id: "mercy",
		name: "Mercy Purse",
		desc: "Failed boards still pay a larger consolation.",
		max: 5,
		base: 18,
		growth: 1.5,
		unlock: { lifetime: 220 },
		scope: "team",
	},
	{
		id: "combo",
		name: "Combo Bell",
		desc: "Team solves close together earn a bonus.",
		max: 5,
		base: 55,
		growth: 1.55,
		unlock: { lifetime: 320 },
		scope: "team",
	},
	{
		id: "intern",
		name: "Ink Intern",
		desc: "A helper slowly solves words and adds coins to the vault.",
		max: 10,
		base: 70,
		growth: 1.48,
		unlock: { lifetime: 480 },
		scope: "team",
	},
	{
		id: "lucky",
		name: "Lucky Stamp",
		desc: "Chance for a solve to pay double.",
		max: 6,
		base: 48,
		growth: 1.58,
		unlock: { lifetime: 320 },
		scope: "team",
	},
	{
		id: "magnet",
		name: "Letter Magnet",
		desc: "Dims letters that can no longer appear in the secret word.",
		max: 1,
		base: 35,
		growth: 1,
		unlock: { lifetime: 90 },
		scope: "team",
	},
	{
		id: "undo",
		name: "Second Draft",
		desc: "Undo the last guess, once or twice per board.",
		max: 2,
		base: 90,
		growth: 2.4,
		unlock: { lifetime: 320 },
		scope: "personal",
	},
	{
		id: "glass",
		name: "Dictionary Glass",
		desc: "Shows how many answers still fit your clues.",
		max: 1,
		base: 28,
		growth: 1,
		unlock: { lifetime: 40 },
		scope: "team",
	},
	{
		id: "golden",
		name: "Golden Seal",
		desc: "Golden words appear more often. They pay five times as much.",
		max: 5,
		base: 100,
		growth: 1.7,
		unlock: { lifetime: 480 },
		scope: "team",
	},
	{
		id: "scrap",
		name: "Scrap Purse",
		desc: "Wrong letters pay a few coins. Each level raises that trickle.",
		max: 20,
		base: 12,
		growth: 1.38,
		unlock: { lifetime: 15 },
		scope: "team",
	},
	{
		id: "strict",
		name: "Strict Quill",
		desc: "Blocks letters and guesses that contradict your clues.",
		max: 1,
		base: 30,
		growth: 1,
		unlock: { lifetime: 15 },
		scope: "team",
	},
	{
		id: "shelf",
		name: "Word Shelf",
		desc: "Keep more finished words on the desk. The current word stays in view.",
		max: 5,
		base: 45,
		growth: 1.85,
		unlock: { lifetime: 140 },
		scope: "team",
	},
];

export function upgradeById(id) {
	return UPGRADES.find((item) => item.id === id) || SLOT_UPGRADES.find((item) => item.id === id);
}

export function slotUpgradeById(id) {
	return SLOT_UPGRADES.find((item) => item.id === id);
}

export function upgradesForScope(scope) {
	if (scope === "slot") return SLOT_UPGRADES;
	return UPGRADES.filter((item) => item.scope === scope);
}

export function slotLength(index) {
	return SLOT_LENGTHS[Math.max(0, Math.min(SLOT_LENGTHS.length - 1, Math.floor(Number(index) || 0)))];
}

function emptySlotUpgrades() {
	return Object.fromEntries(SLOT_UPGRADES.map((item) => [item.id, 0]));
}

export function slotLevel(vault, slotIndex, id) {
	const row = vault?.slotUpgrades?.[slotIndex] || vault?.slotUpgrades?.[String(slotIndex)];
	return Number(row?.[id] || 0);
}

export function defaultVault() {
	return {
		rev: 0,
		hostId: null,
		coins: 0,
		lifetime: 0,
		prestige: 0,
		streak: 0,
		solves: 0,
		fails: 0,
		credits: {},
		stats: {},
		upgrades: Object.fromEntries(UPGRADES.map((item) => [item.id, 0])),
		slotUpgrades: Array.from({ length: SLOT_LENGTHS.length }, () => emptySlotUpgrades()),
		recent: [],
		log: [],
		lastSolveAt: 0,
		updatedAt: Date.now(),
	};
}

export function cloneVault(vault) {
	return JSON.parse(JSON.stringify(vault || defaultVault()));
}

export function levelOf(vault, id) {
	return Number(vault?.upgrades?.[id] || 0);
}

export function upgradeCost(id, level, slotIndex = 0) {
	const spec = upgradeById(id);
	if (!spec) return Infinity;
	const slotScale = id === "rows" ? Math.max(0, Math.floor(Number(slotIndex) || 0)) + 1 : 1;
	return Math.floor(spec.base * slotScale * spec.growth ** level);
}

export function totalUpgradeLevels(vault) {
	return UPGRADES.reduce((sum, spec) => sum + levelOf(vault, spec.id), 0);
}

export function upgradeUnlocked(vault, id, slotIndex = 0) {
	const spec = upgradeById(id);
	if (!spec) return false;
	const level = spec.scope === "slot" ? slotLevel(vault, slotIndex, id) : levelOf(vault, id);
	if (level > 0) return true;
	if (Number(vault?.lifetime || 0) < Number(spec.unlock?.lifetime || 0)) return false;
	if (spec.scope === "slot" || spec.scope === "personal") return true;
	const index = UPGRADES.findIndex((item) => item.id === id);
	const visible = Math.min(UPGRADES.length, 2 + totalUpgradeLevels(vault));
	return index < visible;
}

export function canBuy(vault, id, slotIndex = 0) {
	const spec = upgradeById(id);
	if (!spec || !upgradeUnlocked(vault, id, slotIndex)) return false;
	const level = spec.scope === "slot" ? slotLevel(vault, slotIndex, id) : levelOf(vault, id);
	if (level >= spec.max) return false;
	return vault.coins >= upgradeCost(id, level, slotIndex);
}

export function buyUpgrade(vault, id, slotIndex = 0) {
	const next = cloneVault(vault);
	if (!canBuy(next, id, slotIndex)) return { ok: false, vault: next, reason: "Cannot buy that upgrade." };
	const spec = upgradeById(id);
	const level = spec.scope === "slot" ? slotLevel(next, slotIndex, id) : levelOf(next, id);
	const cost = upgradeCost(id, level, slotIndex);
	next.coins -= cost;
	if (spec.scope === "slot") {
		next.slotUpgrades = normalizeSlotUpgrades(next.slotUpgrades);
		next.slotUpgrades[slotIndex][id] = level + 1;
	} else {
		next.upgrades[id] = level + 1;
	}
	next.rev += 1;
	next.updatedAt = Date.now();
	const where = spec.scope === "slot" ? ` on slot ${slotIndex + 1}` : "";
	pushLog(next, `Bought ${spec.name} ${level + 1}${where} for ${cost} coins.`);
	return { ok: true, vault: next, cost };
}

export function maxGuesses(vault, slotIndex = 0) {
	return BASE_GUESSES + slotLevel(vault, slotIndex, "rows");
}

export function scribeIntervalMs(vault, slotIndex = 0) {
	const level = slotLevel(vault, slotIndex, "scribe");
	if (!level) return 0;
	return Math.max(4000, Math.round((22 - level * 2.1) * 1000));
}

export function typerIntervalMs(vault, slotIndex = 0) {
	const level = slotLevel(vault, slotIndex, "typer");
	if (!level) return 0;
	return Math.max(5000, Math.round((18 - level * 1.8) * 1000));
}

export function crowCooldownMs(vault) {
	const level = levelOf(vault, "crow");
	if (!level) return 0;
	return Math.max(4000, Math.round((16 - level * 1.8) * 1000));
}

export function solveCooldownMs(vault) {
	const level = levelOf(vault, "solve");
	if (!level) return 0;
	return Math.max(12000, 36000 - level * 5000);
}

export function hourglassCooldownMs(vault) {
	const level = levelOf(vault, "hourglass");
	if (!level) return 0;
	return Math.max(15000, 40000 - level * 5000);
}

export function hourglassBonusMs(vault) {
	const level = levelOf(vault, "hourglass");
	if (!level) return 0;
	return 15000 + level * 5000;
}

export function wordDurationMs(vault) {
	return BASE_WORD_MS + levelOf(vault, "clock") * 10000;
}

export function nextWordDelayMs(vault, slotIndex = 0) {
	const level = slotLevel(vault, slotIndex, "quick");
	if (!level) return 0;
	return Math.max(2000, 4500 - level * 500);
}

function emptyStats(name) {
	return { name: name || "Guest", right: 0, wrong: 0, unknown: 0, words: {}, buys: {} };
}

export function recordGuessStats(vault, player, word, marks) {
	const next = vault;
	const id = String(player?.id || player?.name || "someone").slice(0, 40);
	const stats = { ...emptyStats(player?.name), ...(next.stats?.[id] || {}) };
	stats.name = String(player?.name || stats.name || "Guest").slice(0, 18);
	stats.words = { ...(stats.words || {}) };
	stats.buys = { ...(stats.buys || {}) };
	stats.unknown = Math.max(0, Math.floor(Number(stats.unknown || 0)));
	for (const mark of marks || []) {
		if (mark === "correct") stats.right += 1;
		else stats.wrong += 1;
	}
	const guess = String(word || "").toLowerCase();
	if (guess) stats.words[guess] = Number(stats.words[guess] || 0) + 1;
	next.stats = { ...(next.stats || {}), [id]: stats };
	return next;
}

export function recordUnknownGuess(vault, player) {
	const id = String(player?.id || player?.name || "someone").slice(0, 40);
	const stats = { ...emptyStats(player?.name), ...(vault.stats?.[id] || {}) };
	stats.name = String(player?.name || stats.name || "Guest").slice(0, 18);
	stats.words = { ...(stats.words || {}) };
	stats.buys = { ...(stats.buys || {}) };
	stats.unknown = Math.max(0, Math.floor(Number(stats.unknown || 0))) + 1;
	vault.stats = { ...(vault.stats || {}), [id]: stats };
	return vault;
}

export function normalizeSlotUpgrades(raw) {
	const rows = [];
	for (let i = 0; i < SLOT_LENGTHS.length; i += 1) {
		const source = raw?.[i] || raw?.[String(i)] || {};
		const next = emptySlotUpgrades();
		for (const spec of SLOT_UPGRADES) {
			next[spec.id] = Math.max(0, Math.min(spec.max, Math.floor(Number(source?.[spec.id] || 0))));
		}
		rows.push(next);
	}
	return rows;
}

export function recordBuyStats(vault, player, upgradeId) {
	const id = String(player?.id || player?.name || "someone").slice(0, 40);
	const stats = { ...emptyStats(player?.name), ...(vault.stats?.[id] || {}) };
	stats.name = String(player?.name || stats.name || "Guest").slice(0, 18);
	stats.words = { ...(stats.words || {}) };
	stats.buys = { ...(stats.buys || {}) };
	stats.buys[upgradeId] = Number(stats.buys[upgradeId] || 0) + 1;
	vault.stats = { ...(vault.stats || {}), [id]: stats };
	return vault;
}

export function favoriteWords(stats, limit = 3) {
	return Object.entries(stats?.words || {})
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.slice(0, limit)
		.map(([word, count]) => ({ word, count }));
}

export function shelfCount(vault) {
	return 1 + levelOf(vault, "shelf");
}

export function slotCount(vault) {
	return 1 + levelOf(vault, "slots");
}

export function sparkCooldownMs(vault) {
	const level = levelOf(vault, "spark");
	if (!level) return 0;
	return Math.max(4000, 16000 - level * 2000);
}

export function letterPay(vault, correctCount) {
	const correct = Math.max(0, Math.floor(Number(correctCount) || 0));
	if (!correct) return 0;
	return Math.max(1, Math.round(correct * paydayMultiplier(vault) * prestigeMultiplier(vault)));
}

export function applyLetterPay(vault, correctCount) {
	const next = cloneVault(vault);
	const pay = letterPay(next, correctCount);
	if (!pay) return { vault: next, pay: 0 };
	next.coins += pay;
	next.lifetime += pay;
	next.rev += 1;
	next.updatedAt = Date.now();
	return { vault: next, pay };
}

export function scrapPay(vault, absentCount) {
	const level = levelOf(vault, "scrap");
	const absent = Math.max(0, Math.floor(Number(absentCount) || 0));
	if (!level || !absent) return 0;
	return Math.max(1, Math.floor(absent * level * 0.34));
}

export function applyScrap(vault, absentCount) {
	const next = cloneVault(vault);
	const pay = scrapPay(next, absentCount);
	if (!pay) return { vault: next, pay: 0 };
	next.coins += pay;
	next.lifetime += pay;
	next.rev += 1;
	next.updatedAt = Date.now();
	return { vault: next, pay };
}

export function internIntervalMs(vault) {
	const level = levelOf(vault, "intern");
	if (!level) return 0;
	return Math.max(6000, Math.round((28 - level * 2) * 1000));
}

export function internPay(vault) {
	const level = levelOf(vault, "intern");
	if (!level) return 0;
	return Math.round(6 + level * 4 * paydayMultiplier(vault) * prestigeMultiplier(vault));
}

export function paydayMultiplier(vault) {
	return 1 + levelOf(vault, "payday") * 0.2;
}

export function prestigeMultiplier(vault) {
	return 1 + Number(vault.prestige || 0) * 0.5;
}

export function streakMultiplier(vault) {
	const level = levelOf(vault, "streak");
	if (!level) return 1;
	const streak = Math.max(0, Number(vault.streak || 0));
	return 1 + Math.min(streak, 8 + level) * (0.04 * level);
}

export function goldenChance(vault) {
	return 0.04 + levelOf(vault, "golden") * 0.03;
}

export function lengthWeights(vault) {
	const level = levelOf(vault, "lexicon");
	const weights = { 3: 100, 4: 0, 5: 0, 6: 0 };
	if (level >= 1) weights[4] = 18 + level * 7;
	if (level >= 3) weights[5] = 10 + (level - 2) * 8;
	if (level >= 5) weights[6] = 8 + (level - 4) * 7;
	if (level >= 2) weights[3] = Math.max(18, 100 - level * 11);
	return weights;
}

export function rollLength(vault, rng = Math.random) {
	const weights = lengthWeights(vault);
	const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
	const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
	let ticket = rng() * total;
	for (const [length, weight] of entries) {
		ticket -= weight;
		if (ticket <= 0) return Number(length);
	}
	return 3;
}

export function guessMultiplier(guessesUsed, won) {
	if (!won) return 0;
	const table = { 1: 2.6, 2: 2.1, 3: 1.7, 4: 1.35, 5: 1.15, 6: 1, 7: 0.9, 8: 0.82, 9: 0.75 };
	return table[guessesUsed] || 0.7;
}

export function mercyPay(vault, length) {
	const base = LENGTH_PAY[length] || 10;
	return Math.max(1, Math.round(base * (0.12 + levelOf(vault, "mercy") * 0.08) * paydayMultiplier(vault) * prestigeMultiplier(vault)));
}

export function shownWinPay(vault, { length, golden = false } = {}) {
	let pay = LENGTH_PAY[length] || 10;
	pay *= paydayMultiplier(vault);
	pay *= prestigeMultiplier(vault);
	pay *= streakMultiplier(vault);
	if (golden) pay *= 5;
	return Math.max(1, Math.round(pay));
}

export function solvePay(vault, { length, guessesUsed, won, golden = false, lucky = false, combo = false }) {
	if (!won) return mercyPay(vault, length);
	let pay = (LENGTH_PAY[length] || 10) * guessMultiplier(guessesUsed, true);
	pay *= paydayMultiplier(vault);
	pay *= prestigeMultiplier(vault);
	pay *= streakMultiplier(vault);
	if (golden) pay *= 5;
	if (lucky) pay *= 2;
	if (combo) pay *= 1 + 0.12 * levelOf(vault, "combo");
	return Math.max(1, Math.round(pay));
}

export function applySolve(vault, report, now = Date.now()) {
	const next = cloneVault(vault);
	const comboWindow = 12000;
	const combo = Boolean(levelOf(next, "combo") && next.lastSolveAt && now - next.lastSolveAt <= comboWindow && report.won);
	const lucky = Boolean(report.won && report.lucky);
	const pay = solvePay(next, { ...report, combo, lucky });
	next.coins += pay;
	next.lifetime += pay;
	if (report.won) {
		next.solves += 1;
		next.streak += 1;
		next.lastSolveAt = now;
		const playerId = String(report.playerId || report.name || "someone");
		const previous = next.credits?.[playerId] || { name: report.name || "Someone", solves: 0 };
		next.credits = {
			...(next.credits || {}),
			[playerId]: { name: report.name || previous.name, solves: Number(previous.solves || 0) + 1 },
		};
	} else {
		next.fails += 1;
		next.streak = 0;
	}
	next.recent = [report.word, ...(next.recent || [])].filter(Boolean).slice(0, 24);
	next.rev += 1;
	next.updatedAt = now;
	const who = report.name || "Someone";
	if (report.won) {
		pushLog(next, `${who} cracked ${String(report.word || "").toUpperCase()} for ${pay} coins.`);
	} else {
		pushLog(next, `${who} missed ${String(report.word || "").toUpperCase()} and salvaged ${pay} coins.`);
	}
	return { vault: next, pay, combo, lucky };
}

export function applyInternTick(vault) {
	const next = cloneVault(vault);
	const pay = internPay(next);
	if (!pay) return { vault: next, pay: 0 };
	next.coins += pay;
	next.lifetime += pay;
	next.rev += 1;
	next.updatedAt = Date.now();
	pushLog(next, `The ink intern filed a word for ${pay} coins.`);
	return { vault: next, pay };
}

export function prestigeCost() {
	return 2500;
}

export function canPrestige(vault) {
	return vault.lifetime >= prestigeCost() * (Number(vault.prestige || 0) + 1) && vault.coins >= 0;
}

export function applyPrestige(vault) {
	const next = cloneVault(vault);
	if (!canPrestige(next)) return { ok: false, vault: next };
	next.prestige = Number(next.prestige || 0) + 1;
	next.coins = 0;
	next.streak = 0;
	next.upgrades = Object.fromEntries(UPGRADES.map((item) => [item.id, 0]));
	next.slotUpgrades = Array.from({ length: SLOT_LENGTHS.length }, () => emptySlotUpgrades());
	next.rev += 1;
	next.updatedAt = Date.now();
	pushLog(next, `The vault was rebound. Prestige ${next.prestige} now pays ${Math.round(prestigeMultiplier(next) * 100)}%.`);
	return { ok: true, vault: next };
}

export function pushLog(vault, text) {
	vault.log = [{ at: Date.now(), text }, ...(vault.log || [])].slice(0, 30);
}

export function sanitizeVault(raw) {
	const base = defaultVault();
	if (!raw || typeof raw !== "object") return base;
	const vault = cloneVault(base);
	vault.rev = Number(raw.rev || 0);
	vault.hostId = raw.hostId || null;
	vault.coins = Math.max(0, Math.floor(Number(raw.coins || 0)));
	vault.lifetime = Math.max(0, Math.floor(Number(raw.lifetime || 0)));
	vault.prestige = Math.max(0, Math.floor(Number(raw.prestige || 0)));
	vault.streak = Math.max(0, Math.floor(Number(raw.streak || 0)));
	vault.solves = Math.max(0, Math.floor(Number(raw.solves || 0)));
	vault.fails = Math.max(0, Math.floor(Number(raw.fails || 0)));
	vault.stats = {};
	if (raw.stats && typeof raw.stats === "object") {
		for (const [id, entry] of Object.entries(raw.stats).slice(0, 24)) {
			const words = {};
			const buys = {};
			if (entry?.words && typeof entry.words === "object") {
				for (const [word, count] of Object.entries(entry.words).slice(0, 40)) {
					const clean = String(word).toLowerCase().replace(/[^a-z]/g, "").slice(0, 6);
					if (clean) words[clean] = Math.max(0, Math.floor(Number(count || 0)));
				}
			}
			if (entry?.buys && typeof entry.buys === "object") {
				for (const spec of [...UPGRADES, ...SLOT_UPGRADES]) {
					const count = Math.max(0, Math.floor(Number(entry.buys[spec.id] || 0)));
					if (count) buys[spec.id] = count;
				}
			}
			vault.stats[String(id).slice(0, 40)] = {
				name: String(entry?.name || "Guest").slice(0, 18),
				right: Math.max(0, Math.floor(Number(entry?.right || 0))),
				wrong: Math.max(0, Math.floor(Number(entry?.wrong || 0))),
				unknown: Math.max(0, Math.floor(Number(entry?.unknown || 0))),
				words,
				buys,
			};
		}
	}
	vault.credits = {};
	if (raw.credits && typeof raw.credits === "object") {
		for (const [id, entry] of Object.entries(raw.credits).slice(0, 24)) {
			vault.credits[String(id).slice(0, 40)] = {
				name: String(entry?.name || "Guest").slice(0, 18),
				solves: Math.max(0, Math.floor(Number(entry?.solves || 0))),
			};
		}
	}
	vault.lastSolveAt = Number(raw.lastSolveAt || 0);
	vault.updatedAt = Number(raw.updatedAt || Date.now());
	vault.recent = Array.isArray(raw.recent) ? raw.recent.slice(0, 24) : [];
	vault.log = Array.isArray(raw.log) ? raw.log.slice(0, 30) : [];
	for (const spec of UPGRADES) {
		const level = Math.max(0, Math.min(spec.max, Math.floor(Number(raw.upgrades?.[spec.id] || 0))));
		vault.upgrades[spec.id] = level;
	}
	vault.slotUpgrades = normalizeSlotUpgrades(raw.slotUpgrades);
	const legacyRows = Math.max(0, Math.floor(Number(raw.upgrades?.rows || 0)));
	const legacyScribe = Math.max(0, Math.floor(Number(raw.upgrades?.scribe || 0)));
	const legacyQuick = Math.max(0, Math.floor(Number(raw.upgrades?.quick || 0)));
	if (!raw.slotUpgrades && (legacyRows || legacyScribe || legacyQuick)) {
		for (const row of vault.slotUpgrades) {
			row.rows = Math.min(4, legacyRows);
			row.scribe = Math.min(8, legacyScribe);
			row.quick = Math.min(5, legacyQuick);
		}
	}
	return vault;
}

export function describeUpgrade(vault, id, slotIndex = 0) {
	const spec = upgradeById(id);
	const level = spec?.scope === "slot" ? slotLevel(vault, slotIndex, id) : levelOf(vault, id);
	if (id === "payday") return level ? `+${level * 20}% pay` : "next level +20% pay";
	if (id === "scribe") return level ? `letter every ${(scribeIntervalMs(vault, slotIndex) / 1000).toFixed(1)}s` : "not bought yet";
	if (id === "typer") return level ? `auto word every ${(typerIntervalMs(vault, slotIndex) / 1000).toFixed(1)}s` : "not bought yet";
	if (id === "crow") return level ? `hint every ${(crowCooldownMs(vault) / 1000).toFixed(1)}s` : "not bought yet";
	if (id === "solve") return level ? `correct word every ${(solveCooldownMs(vault) / 1000).toFixed(0)}s` : "not bought yet";
	if (id === "hourglass") return level ? `+${Math.round(hourglassBonusMs(vault) / 1000)}s every ${(hourglassCooldownMs(vault) / 1000).toFixed(0)}s` : "not bought yet";
	if (id === "clock") return `${Math.round(wordDurationMs(vault) / 1000)}s per word`;
	if (id === "freeink") return `${level} starting letter${level === 1 ? "" : "s"}`;
	if (id === "rows") return `${maxGuesses(vault, slotIndex)} guesses`;
	if (id === "streak") return `streak x${streakMultiplier({ ...vault, streak: Math.max(vault.streak, 1) }).toFixed(2)}`;
	if (id === "echo") return `${level} echo letter${level === 1 ? "" : "s"}`;
	if (id === "quick") return level ? `auto next word in ${(nextWordDelayMs(vault, slotIndex) / 1000).toFixed(1)}s` : "press Enter for the next word";
	if (id === "vowels") return level ? "vowels revealed" : "not bought yet";
	if (id === "mercy") return `fail pays ${mercyPay(vault, 3)} on 3-letter words`;
	if (id === "combo") return level ? `combo +${Math.round(level * 12)}%` : "not bought yet";
	if (id === "intern") return level ? `${internPay(vault)} coins / ${(internIntervalMs(vault) / 1000).toFixed(0)}s` : "not bought yet";
	if (id === "lucky") return `${Math.round(level * 8)}% double chance`;
	if (id === "magnet") return level ? "dead letters dimmed" : "not bought yet";
	if (id === "undo") return `${level} undo${level === 1 ? "" : "s"} per board`;
	if (id === "glass") return level ? "remaining answers shown" : "not bought yet";
	if (id === "golden") return `${Math.round(goldenChance(vault) * 100)}% golden words`;
	if (id === "latch") return level ? "correct letters lock" : "letters stay free";
	if (id === "scrap") return level ? `${scrapPay(vault, 3)} coins from 3 wrong letters` : "not bought yet";
	if (id === "strict") return level ? "clue breaks are blocked" : "not bought yet";
	if (id === "shelf") return `${shelfCount(vault)} word${shelfCount(vault) === 1 ? "" : "s"} on the desk`;
	if (id === "slots") return `${slotCount(vault)} letter slot${slotCount(vault) === 1 ? "" : "s"}`;
	if (id === "spark") return level ? `ready every ${(sparkCooldownMs(vault) / 1000).toFixed(0)}s` : "not bought yet";
	return "";
}
