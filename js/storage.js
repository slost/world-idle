import { defaultVault, sanitizeVault } from "./economy.js";

const NAME_KEY = "wordmint:name";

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
