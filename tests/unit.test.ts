import { it, expect } from "vitest";
import {
	candidates,
	publicSlip,
	record,
	seal,
	open,
	type Desk,
	type Ticket,
} from "../src/desk";
const base: Ticket = {
	id: "lost",
	side: "lost",
	kind: "Bag",
	color: "blue",
	zone: "hall",
	description: "Canvas tote",
	sealed: "private-mark",
	date: "2026-03-02",
};
function fixture(): Desk {
	return {
		tickets: [
			base,
			{ ...base, id: "found", side: "found", sealed: "different secret" },
			{ ...base, id: "other", side: "found", zone: "elsewhere", color: "red" },
		],
		returns: [],
	};
}
it("ranks observable evidence only and requires human verification to close both tickets", () => {
	const d = fixture(),
		r = candidates(d, base);
	expect(r[0].item.id).toBe("found");
	expect(publicSlip(base)).not.toMatch(/private-mark|blue|hall|Canvas/);
	expect(() => record(d, "lost", "found", false)).toThrow();
	record(d, "lost", "found", true);
	expect(candidates(d, base)).toEqual([]);
	expect(() => record(d, "lost", "found", true)).toThrow();
});
it("encrypts the whole archive and rejects an incorrect passphrase", async () => {
	const d = fixture(),
		v = await seal(d, "invented test passphrase");
	expect(v).not.toContain("private-mark");
	expect(await open(v, "invented test passphrase")).toEqual(d);
	await expect(open(v, "another long passphrase")).rejects.toThrow(
		/Wrong passphrase/,
	);
});
