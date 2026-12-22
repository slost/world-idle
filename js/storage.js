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

export function loadVault(key) {
	try {
		const raw = localStorage.getItem(key);
		if (!raw) return defaultVault();
		return sanitizeVault(JSON.parse(raw));
	} catch {
		return defaultVault();
	}
}

export function saveVault(key, vault) {
	localStorage.setItem(key, JSON.stringify(sanitizeVault(vault)));
}

export function loadTheme() {
	return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
}

export function saveTheme(theme) {
	localStorage.setItem(THEME_KEY, theme === "dark" ? "dark" : "light");
}
