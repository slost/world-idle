export function initials(name) {
	const parts = String(name || "Guest").trim().split(/\s+/).filter(Boolean);
	const first = parts[0]?.[0] || "G";
	const second = parts[1]?.[0] || "";
	return `${first}${second}`.toUpperCase();
}

export function cleanGuessWord(value) {
	const word = String(value || "").toLowerCase().replace(/[^a-z]/g, "");
	return word.length >= 3 && word.length <= 6 ? word : "";
}

export function cleanPattern(value, length) {
	const pattern = String(value || "").toLowerCase().replace(/[^cpa]/g, "");
	return pattern.length === length ? pattern : "";
}

export function guessAdvanced(previousSeq, nextSeq) {
	const next = Number(nextSeq);
	if (!Number.isFinite(next) || next <= 0) return false;
	if (previousSeq == null) return false;
	const prev = Number(previousSeq);
	if (!Number.isFinite(prev)) return false;
	return next > prev;
}

export function avatarHue(id) {
	const text = String(id || "guest");
	let hash = 0;
	for (let i = 0; i < text.length; i += 1) {
		hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
	}
	return hash % 360;
}
