import { defaultVault, sanitizeVault } from "./economy.js";

const NAME_KEY = "wordmint:name";
const THEME_KEY = "wordmint:theme";

export function loadName() {
	return localStorage.getItem(NAME_KEY) || "";
}

export function saveName(name) {
	localStorage.setItem(NAME_KEY, name);
}

export function soloKey() {
	return "wordmint:solo";
}

export function roomKey(roomId) {
	return `wordmint:room:${roomId}`;
}

export function loadSave(key) {
	try {
		const raw = localStorage.getItem(key);
		if (!raw) return { vault: defaultVault(), slots: null, exists: false };
		const parsed = JSON.parse(raw);
		if (parsed && parsed.vault) {
			return { vault: sanitizeVault(parsed.vault), slots: Array.isArray(parsed.slots) ? parsed.slots : null, exists: true };
		}
		return { vault: sanitizeVault(parsed), slots: null, exists: true };
	} catch {
		return { vault: defaultVault(), slots: null, exists: false };
	}
}

export function loadVault(key) {
	return loadSave(key).vault;
}

export function saveVault(key, vault) {
	saveGame(key, vault, loadSave(key).slots);
}

export function saveGame(key, vault, slots) {
	localStorage.setItem(key, JSON.stringify({ vault: sanitizeVault(vault), slots: Array.isArray(slots) ? slots : [] }));
}

export function hasSavedGame(key) {
	const saved = loadSave(key);
	if (!saved.exists) return false;
	return saved.vault.lifetime > 0 || saved.vault.rev > 0 || saved.vault.coins > 0 || Boolean(saved.slots?.length);
}

export function clearSave(key) {
	localStorage.removeItem(key);
}

export function loadTheme() {
	return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
}

export function saveTheme(theme) {
	localStorage.setItem(THEME_KEY, theme === "dark" ? "dark" : "light");
}
