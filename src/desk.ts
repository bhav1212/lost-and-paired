export const kinds = [
	"Bag",
	"Bottle",
	"Book",
	"Umbrella",
	"Clothing",
	"Other",
] as const;
export type Ticket = {
	id: string;
	side: "found" | "lost";
	kind: string;
	color: string;
	zone: string;
	date: string;
	description: string;
	sealed: string;
};
export type Return = { lost: string; found: string; at: string };
export type Desk = { tickets: Ticket[]; returns: Return[] };
const norm = (s: string) => s.trim().toLowerCase().normalize("NFKC");
export function valid(t: Ticket) {
	if (
		!t ||
		!["lost", "found"].includes(t.side) ||
		!kinds.some((k) => k === t.kind) ||
		typeof t.id !== "string" ||
		!/^[\w-]{1,60}$/.test(t.id) ||
		!["color", "zone", "description", "sealed"].every(
			(k) =>
				typeof t[k as keyof Ticket] === "string" &&
				t[k as keyof Ticket].length <= 400,
		) ||
		!t.description.trim() ||
		!/^\d{4}-\d\d-\d\d$/.test(t.date) ||
		!Number.isFinite(Date.parse(t.date)) ||
		new Date(t.date).toISOString().slice(0, 10) !== t.date
	)
		throw Error(
			"Provide a category, valid date and brief description (max 400 characters per field).",
		);
}
export function validate(d: Desk) {
	if (
		!d ||
		!Array.isArray(d.tickets) ||
		!Array.isArray(d.returns) ||
		d.tickets.length > 1500 ||
		d.returns.length > 750
	)
		throw Error("Invalid desk archive.");
	for (const t of d.tickets) valid(t);
	if (new Set(d.tickets.map((t) => t.id)).size !== d.tickets.length)
		throw Error("Duplicate ticket ID.");
	const used = new Set<string>();
	for (const r of d.returns) {
		const a = d.tickets.find((t) => t.id === r.lost),
			b = d.tickets.find((t) => t.id === r.found);
		if (
			!a ||
			!b ||
			a.side !== "lost" ||
			b.side !== "found" ||
			a.kind !== b.kind ||
			used.has(a.id) ||
			used.has(b.id) ||
			!Number.isFinite(Date.parse(r.at))
		)
			throw Error("Inconsistent return record.");
		used.add(a.id);
		used.add(b.id);
	}
	return d;
}
export function closed(d: Desk, id: string) {
	return d.returns.some((r) => r.lost === id || r.found === id);
}
const words = (s: string) => new Set(norm(s).match(/[\p{L}\d]{3,}/gu) ?? []);
export function candidates(d: Desk, lost: Ticket) {
	if (lost.side !== "lost" || closed(d, lost.id)) return [];
	const a = words(lost.description);
	return d.tickets
		.flatMap((t) => {
			if (t.side !== "found" || t.kind !== lost.kind || closed(d, t.id))
				return [];
			const delta = (Date.parse(t.date) - Date.parse(lost.date)) / 86400000;
			if (delta < -1) return [];
			const b = words(t.description),
				shared = [...a].filter((v) => b.has(v)),
				sameColor = !!norm(lost.color) && norm(lost.color) === norm(t.color),
				sameZone = !!norm(lost.zone) && norm(lost.zone) === norm(t.zone);
			const rank =
				0.35 * Number(sameColor) +
				0.25 * Number(sameZone) +
				(0.3 * shared.length) / (new Set([...a, ...b]).size || 1) +
				0.1 / (1 + Math.abs(delta) / 7);
			return [
				{
					item: t,
					rank,
					reasons: [
						sameColor ? "matching colour" : "colour not confirmed",
						sameZone ? "same area" : "different or unknown area",
						`${shared.length} shared description words`,
						`${delta} day(s) between dates`,
					],
				},
			];
		})
		.sort((x, y) => y.rank - x.rank || x.item.id.localeCompare(y.item.id));
}
export function record(
	d: Desk,
	lost: string,
	found: string,
	verified: boolean,
) {
	const l = d.tickets.find((t) => t.id === lost);
	if (!verified || !l || !candidates(d, l).some((c) => c.item.id === found))
		throw Error(
			"Select an open candidate and independently verify ownership first.",
		);
	d.returns.push({ lost, found, at: new Date().toISOString() });
}
export function publicSlip(t: Ticket) {
	return `Lost & Paired / enquiry ${t.id}\nCategory: ${t.kind}\nContact the desk in person and describe a distinguishing feature. This reference is not proof of ownership.\n`;
}
const palette: Record<string, number[]> = {
	red: [180, 45, 45],
	orange: [215, 125, 40],
	yellow: [222, 194, 61],
	green: [66, 128, 75],
	blue: [52, 96, 165],
	purple: [123, 76, 151],
	brown: [116, 80, 54],
	black: [35, 35, 35],
	grey: [132, 132, 132],
	white: [233, 233, 233],
};
export function colour(rgb: Uint8ClampedArray) {
	const bins = new Map<string, number>();
	for (let i = 0; i < rgb.length; i += 4) {
		if (rgb[i + 3] < 150) continue;
		let best = "",
			dist = Infinity;
		for (const [k, p] of Object.entries(palette)) {
			const v =
				(rgb[i] - p[0]) ** 2 +
				(rgb[i + 1] - p[1]) ** 2 +
				(rgb[i + 2] - p[2]) ** 2;
			if (v < dist) {
				dist = v;
				best = k;
			}
		}
		bins.set(best, (bins.get(best) ?? 0) + 1);
	}
	return [...bins].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}
const b64 = (b: Uint8Array) => {
	let s = "";
	for (const v of b) s += String.fromCharCode(v);
	return btoa(s);
};
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function key(pass: string, salt: Uint8Array<ArrayBuffer>) {
	if (pass.length < 12)
		throw Error("Use at least 12 characters for the archive passphrase.");
	const base = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(pass),
		"PBKDF2",
		false,
		["deriveKey"],
	);
	return crypto.subtle.deriveKey(
		{ name: "PBKDF2", salt, iterations: 250000, hash: "SHA-256" },
		base,
		{ name: "AES-GCM", length: 256 },
		false,
		["encrypt", "decrypt"],
	);
}
export async function seal(d: Desk, pass: string) {
	validate(d);
	const salt = crypto.getRandomValues(new Uint8Array(16)),
		iv = crypto.getRandomValues(new Uint8Array(12)),
		k = await key(pass, salt);
	const enc = await crypto.subtle.encrypt(
		{ name: "AES-GCM", iv },
		k,
		new TextEncoder().encode(JSON.stringify(d)),
	);
	return JSON.stringify({
		version: 1,
		salt: b64(salt),
		iv: b64(iv),
		ciphertext: b64(new Uint8Array(enc)),
	});
}
export async function open(raw: string, pass: string) {
	if (raw.length > 4e6) throw Error("Archive too large.");
	const v = JSON.parse(raw);
	if (v.version !== 1 || typeof v.ciphertext !== "string")
		throw Error("Unsupported archive.");
	const salt = bytes(v.salt),
		iv = bytes(v.iv);
	if (salt.length !== 16 || iv.length !== 12)
		throw Error("Invalid archive header.");
	const k = await key(pass, salt);
	let decrypted: ArrayBuffer;
	try {
		decrypted = await crypto.subtle.decrypt(
			{ name: "AES-GCM", iv },
			k,
			bytes(v.ciphertext),
		);
	} catch {
		throw Error("Wrong passphrase or damaged archive. Nothing was imported.");
	}
	return validate(JSON.parse(new TextDecoder().decode(decrypted)));
}
