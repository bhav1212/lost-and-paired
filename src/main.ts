import {
	kinds,
	candidates,
	valid,
	closed,
	record,
	publicSlip,
	colour,
	seal,
	open,
	type Desk,
	type Ticket,
} from "./desk";
import "./style.css";
const el = <T extends HTMLElement>(id: string) =>
		document.getElementById(id) as T,
	inp = (id: string) => el<HTMLInputElement>(id),
	msg = (s: string) => {
		el("status").textContent = s;
	};
let desk: Desk = { tickets: [], returns: [] };
let changed = false;
function guard(fn: () => void | Promise<void>) {
	return () =>
		Promise.resolve()
			.then(fn)
			.catch((e: Error) => msg(e.message));
}
function node(tag: string, text: string) {
	const n = document.createElement(tag);
	n.textContent = text;
	return n;
}
function download(s: string, n: string) {
	const u = URL.createObjectURL(
			new Blob([s], {
				type: n.endsWith(".json") ? "application/json" : "text/plain",
			}),
		),
		a = document.createElement("a");
	a.href = u;
	a.download = n;
	a.click();
	setTimeout(() => URL.revokeObjectURL(u), 1500);
}
const reports = el<HTMLSelectElement>("reports");
function chosen() {
	return desk.tickets.find((t) => t.id === reports.value);
}
function draw() {
	const prev = reports.value;
	reports.replaceChildren(
		...desk.tickets
			.filter((t) => t.side === "lost" && !closed(desk, t.id))
			.map(
				(t) =>
					new Option(
						`${t.kind}: ${t.description.slice(0, 45)} (${t.date})`,
						t.id,
					),
			),
	);
	if ([...reports.options].some((o) => o.value === prev)) reports.value = prev;
	el("counts").textContent =
		`${desk.tickets.length} tickets · ${desk.returns.length} verified returns`;
	const root = el("matches");
	root.replaceChildren();
	const l = chosen();
	el<HTMLButtonElement>("slip").disabled = !l;
	if (!l) {
		root.append(
			node("p", "File a lost report to compare against found items."),
		);
		return;
	}
	const matches = candidates(desk, l);
	if (!matches.length)
		root.append(
			node("p", "No eligible found items in this category/date range."),
		);
	for (const m of matches.slice(0, 8)) {
		const art = document.createElement("article");
		art.append(
			node("h3", `${m.item.kind} / ${m.item.color || "unknown colour"}`),
			node("p", m.item.description),
			node("small", m.reasons.join(" · ")),
		);
		const details = document.createElement("details");
		details.append(
			node("summary", "Staff verification — do not show to claimant"),
			node("p", "Found detail: " + (m.item.sealed || "Not supplied")),
			node("p", "Reported detail: " + (l.sealed || "Not supplied")),
		);
		const lab = document.createElement("label"),
			check = document.createElement("input");
		check.type = "checkbox";
		lab.append(check, " I independently verified ownership");
		const done = node("button", "Record return") as HTMLButtonElement;
		done.type = "button";
		done.disabled = true;
		check.onchange = () => {
			done.disabled = !check.checked;
		};
		done.onclick = guard(() => {
			record(desk, l.id, m.item.id, check.checked);
			changed = true;
			draw();
			msg("Return recorded. These tickets no longer appear as open leads.");
		});
		details.append(lab, done);
		art.append(details);
		root.append(art);
	}
}
function ticket(
	side: "lost" | "found",
	kind: string,
	color: string,
	zone: string,
	description: string,
	sealed: string,
	date: string,
): Ticket {
	return {
		id: crypto.randomUUID(),
		side,
		kind,
		color,
		zone,
		description,
		sealed,
		date,
	};
}
el("demo").onclick = () => {
	if (
		desk.tickets.length &&
		!confirm("Replace this desk with invented example tickets?")
	)
		return;
	desk = {
		tickets: [
			ticket(
				"found",
				"Bottle",
				"blue",
				"Reading room",
				"Metal bottle with a loop",
				"Invented mark A",
				"2026-03-03",
			),
			ticket(
				"found",
				"Bottle",
				"red",
				"Lobby",
				"Plastic sports bottle",
				"Invented mark B",
				"2026-03-03",
			),
			ticket(
				"lost",
				"Bottle",
				"blue",
				"Reading room",
				"Metal bottle with loop cap",
				"Invented mark A",
				"2026-03-02",
			),
		],
		returns: [],
	};
	changed = true;
	draw();
	msg("Invented practice records. Results are leads, not proof.");
};
el<HTMLSelectElement>("kind").replaceChildren(
	...kinds.map((k) => new Option(k, k)),
);
inp("date").value = new Date().toISOString().slice(0, 10);
reports.onchange = draw;
el("intake").onsubmit = (e) => {
	e.preventDefault();
	guard(() => {
		const t = ticket(
			el<HTMLSelectElement>("side").value === "found" ? "found" : "lost",
			el<HTMLSelectElement>("kind").value,
			inp("color").value.trim(),
			inp("zone").value.trim(),
			el<HTMLTextAreaElement>("description").value.trim(),
			el<HTMLTextAreaElement>("sealed").value.trim(),
			inp("date").value,
		);
		valid(t);
		if (desk.tickets.length >= 1500)
			throw Error("Desk limit reached; archive before starting a new desk.");
		desk.tickets.push(t);
		changed = true;
		for (const id of ["color", "zone", "description", "sealed", "photo"])
			inp(id).value = "";
		draw();
		if (t.side === "lost") {
			reports.value = t.id;
			draw();
		}
		msg("Ticket filed locally. No photo retained.");
	})();
};
inp("photo").onchange = guard(async () => {
	const f = inp("photo").files?.[0];
	if (!f) return;
	if (f.size > 12e6) throw Error("Choose an item photo under 12 MB.");
	const im = await createImageBitmap(f),
		c = document.createElement("canvas");
	c.width = c.height = 64;
	const g = c.getContext("2d")!;
	g.drawImage(
		im,
		im.width * 0.2,
		im.height * 0.2,
		im.width * 0.6,
		im.height * 0.6,
		0,
		0,
		64,
		64,
	);
	im.close();
	inp("color").value = colour(g.getImageData(0, 0, 64, 64).data);
	inp("photo").value = "";
	msg(
		"Colour estimated from the centre crop. Review or change it; pixels are not saved.",
	);
});
el("slip").onclick = () => {
	const l = chosen();
	if (l) download(publicSlip(l), "enquiry-slip.txt");
};
el("backup").onclick = guard(async () => {
	download(await seal(desk, inp("pass").value), "private-desk.json");
	inp("pass").value = "";
	changed = false;
	msg("Encrypted archive downloaded. Keep it private.");
});
inp("restore").onchange = guard(async () => {
	const f = inp("restore").files?.[0];
	if (!f) return;
	if (f.size > 4e6) throw Error("Archive too large.");
	const next = await open(await f.text(), inp("pass").value);
	if (
		desk.tickets.length &&
		!confirm("Replace current records with the verified archive?")
	)
		return;
	desk = next;
	changed = false;
	inp("pass").value = "";
	draw();
	msg("Archive restored locally.");
});
window.addEventListener("beforeunload", (e) => {
	if (changed) {
		e.preventDefault();
		e.returnValue = "";
	}
});
draw();
