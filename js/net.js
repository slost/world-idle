const APP_ID = "slost/wordmint";

export async function sha256Hex(text) {
	const bytes = new TextEncoder().encode(text);
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function roomIdForPassword(password) {
	const hex = await sha256Hex(`wordmint:${password}`);
	return `wm-${hex.slice(0, 20)}`;
}

export function cleanPassword(value) {
	return String(value || "").trim();
}

export function cleanName(value) {
	const name = String(value || "").trim().slice(0, 18);
	return name || "Guest";
}

export async function connectRoom({ password, name }) {
	const secret = cleanPassword(password);
	if (secret.length < 3) {
		throw new Error("Password must be at least 3 characters.");
	}
	const { joinRoom } = await import("../vendor/trystero.js");
	const roomId = await roomIdForPassword(secret);
	const room = joinRoom(
		{
			appId: APP_ID,
			password: secret,
			identity: "none",
			maxUsers: 8,
		},
		roomId,
	);
	const self = await Promise.race([
		room.getSelf(),
		new Promise((_, reject) => {
			setTimeout(() => reject(new Error("Could not reach the room relays. Solo play still works.")), 12000);
		}),
	]);
	const profile = room.makeUserState("profile", {
		name: cleanName(name),
		solves: 0,
		length: 3,
		row: 0,
		pattern: "",
		word: "",
		guessSeq: 0,
		status: "play",
		streak: 0,
		max: 6,
		slot: 0,
	});
	profile.set({
		name: cleanName(name),
		solves: 0,
		length: 3,
		row: 0,
		pattern: "",
		word: "",
		guessSeq: 0,
		status: "play",
		streak: 0,
		max: 6,
		slot: 0,
	});
	const vaultState = room.makeState("vault", null);
	const slotState = room.makeState("slots", null);
	const solveAction = room.makeAction("solve");
	const buyAction = room.makeAction("buy");
	const prestigeAction = room.makeAction("prestige");
	const echoAction = room.makeAction("echo");
	const vaultPull = room.makeAction("vaultpull");
	const scrapAction = room.makeAction("scrap");
	const chatAction = room.makeAction("chat");
	const guessAction = room.makeAction("guess");
	const sparkAction = room.makeAction("spark");
	const undoAction = room.makeAction("undo");
	const skipAction = room.makeAction("skip");
	const skillAction = room.makeAction("skill");
	return {
		room,
		roomId,
		userId: self.userId,
		peerId: self.peerId,
		profile,
		vaultState,
		slotState,
		solveAction,
		buyAction,
		prestigeAction,
		echoAction,
		vaultPull,
		scrapAction,
		chatAction,
		guessAction,
		sparkAction,
		undoAction,
		skipAction,
		skillAction,
	};
}

export function cleanChat(value) {
	return String(value || "").replace(/\s+/g, " ").trim().slice(0, 120);
}

export function onlineUserIds(net) {
	if (!net) return [];
	return [net.userId, ...Object.keys(net.room.getUsers())];
}

export function electHostId(net, vault) {
	const online = onlineUserIds(net).sort();
	if (vault?.hostId && online.includes(vault.hostId)) return vault.hostId;
	return online[0] || net.userId;
}
