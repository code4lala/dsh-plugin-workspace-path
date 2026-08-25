// Simulation test for @code4lala/dsh-plugin-workspace-path client bundle.
// Builds a minimal fake DOM implementing just the selectors the plugin uses,
// loads the bundle through a stubbed __ModuleLoader__, and checks positional
// path assignment — especially duplicate workspace titles.

import { readFileSync } from "node:fs";

let currentFactory = null;
globalThis.window = {
	__ModuleLoader__: {
		load: (def) => { currentFactory = def.factory; }
	}
};

const code = readFileSync(new URL("./lib/client.js", import.meta.url), "utf8");
(0, eval)(code);

// ── fake DOM ────────────────────────────────────────────────────────────────

class FakeNode {
	constructor(tag, classes = [], text = null) {
		this.tag = tag;
		this.classes = classes;
		this.children = [];
		this.parentNode = null;
		this.textContentValue = text;
		this.removed = false;
		this.dataset = {};
	}
	get classList() { return this.classes; }
	set className(v) { this.classes = String(v).split(/\s+/); }
	get firstChild() { return this.children[0] ?? null; }
	set textContent(v) {
		this.children = v === "" ? [] : [{ nodeType: 3, data: v }];
	}
	get textContent() {
		return this.children.map((c) => c.nodeType === 3 ? c.data : c.textContent ?? "").join("");
	}
	appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
	remove() { this.removed = true; if (this.parentNode) { const a = this.parentNode.children; a.splice(a.indexOf(this), 1); this.parentNode = null; } }
	matches(selector) {
		if (selector.startsWith("[class*=")) {
			const needle = selector.slice(9, -2);
			return this.classes.some((c) => c.includes(needle));
		}
		if (selector.startsWith(".")) return this.classes.includes(selector.slice(1));
		if (selector.startsWith("style[")) return this.tag === "style" && this.dataset?.pluginCss === selector.slice(6, -2).replace(/^data-plugin-css=/, "").replace(/^"|"$/g, "");
		return this.tag === selector;
	}
	querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
	querySelectorAll(selector) {
		const out = [];
		const walk = (n) => { for (const c of n.children) { if (c.nodeType === 3) continue; if (!c.removed && c.matches(selector)) out.push(c); walk(c); } };
		walk(this);
		return out;
	}
}

function makeSidebar(rows) {
	// rows: array of { classes: [...], title, subtitle?: existing text }
	const sidebarCol = new FakeNode("div", ["sidebarCol"]);
	for (const r of rows) {
		const row = new FakeNode("div", r.classes);
		const projectText = new FakeNode("span", ["projectText"]);
		const title = new FakeNode("span", ["title"], r.title);
		projectText.appendChild(title);
		if (r.subtitle !== undefined) {
			const sub = new FakeNode("span", ["wkpath-subtitle"]);
			sub.textContent = r.subtitle;
			projectText.appendChild(sub);
		}
		row.appendChild(projectText);
		sidebarCol.appendChild(row);
	}
	return sidebarCol;
}

// ── harness ─────────────────────────────────────────────────────────────────

let listeners = [];
const document = {
	head: new FakeNode("head"),
	querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; },
	querySelectorAll(sel) { return root.querySelectorAll(sel); },
	createElement(tag) { return new FakeNode(tag); }
};
globalThis.document = document;
globalThis.MutationObserver = class { observe() {} disconnect() {} };
let root = new FakeNode("div", ["app"]);

let effects = [];
const ctx = {
	workspaces: {
		list: {
			getSnapshot: () => ({ items: snapshotItems }),
			subscribe: (fn) => { listeners.push(fn); return () => {}; }
		}
	},
	effect: (fn) => { effects.push(fn); }
};

let snapshotItems = [];

const exports = currentFactory(() => ({}));
document.head = new FakeNode("head");
const apply = exports.apply;

function sync() { listeners.length = 0; apply(ctx); } // fresh apply per scenario is overkill; call syncPaths via mutation
// simpler: apply once, then drive via subscription listeners
function run(items, rows) {
	snapshotItems = items;
	root = new FakeNode("div", ["app"]);
	root.appendChild(makeSidebar(rows));
	document.querySelectorAll = (sel) => root.querySelectorAll(sel);
	listeners = [];
	apply(ctx);
	listeners.forEach((fn) => fn()); // subscription fires syncPaths
	return root.querySelectorAll(".wkpath-subtitle").map((s) => s.textContent);
}

function assertEq(actual, expected, label) {
	const a = JSON.stringify(actual), e = JSON.stringify(expected);
	if (a === e) console.log(`  PASS ${label}`);
	else { console.error(`  FAIL ${label}\n    expected ${e}\n    actual   ${a}`); process.exitCode = 1; }
}

// ── scenarios ───────────────────────────────────────────────────────────────

console.log("scenario: two workspaces with the SAME title (the reported bug)");
assertEq(
	run(
		[
			{ title: "huks", path: "/a/b/c/huks" },
			{ title: "huks", path: "/d/e/f/huks" }
		],
		[
			{ classes: ["YDXeBa_projectRow"], title: "huks" },
			{ classes: ["YDXeBa_projectRow"], title: "huks" }
		]
	),
	["/a/b/c/huks", "/d/e/f/huks"],
	"each row shows its own path"
);

console.log("scenario: same-title workspaces in reverse DOM order (reorder)");
assertEq(
	run(
		[
			{ title: "huks", path: "/d/e/f/huks" },
			{ title: "huks", path: "/a/b/c/huks" }
		],
		[
			{ classes: ["YDXeBa_projectRow"], title: "huks" },
			{ classes: ["YDXeBa_projectRow"], title: "huks" }
		]
	),
	["/d/e/f/huks", "/a/b/c/huks"],
	"paths follow positions, not titles"
);

console.log("scenario: trailing ungrouped row gets no path");
assertEq(
	run(
		[
			{ title: "alpha", path: "/x/alpha" },
			{ title: "huks", path: "/a/b/c/huks" },
			{ title: "huks", path: "/d/e/f/huks" }
		],
		[
			{ classes: ["YDXeBa_projectRow"], title: "alpha" },
			{ classes: ["YDXeBa_projectRow"], title: "huks" },
			{ classes: ["YDXeBa_projectRow"], title: "huks" },
			{ classes: ["YDXeBa_projectRow"], title: "未分组" }
		]
	),
	["/x/alpha", "/a/b/c/huks", "/d/e/f/huks"],
	"three workspaces annotated, ungrouped row skipped"
);

console.log("scenario: stale subtitle on the ungrouped row is removed");
assertEq(
	run(
		[{ title: "alpha", path: "/x/alpha" }],
		[
			{ classes: ["YDXeBa_projectRow"], title: "alpha" },
			{ classes: ["YDXeBa_projectRow"], title: "未分组", subtitle: "/stale/path" }
		]
	),
	["/x/alpha"],
	"stale subtitle cleaned"
);

console.log("scenario: row-count mismatch clears subtitles instead of guessing");
assertEq(
	run(
		[
			{ title: "huks", path: "/a/b/c/huks" },
			{ title: "huks", path: "/d/e/f/huks" }
		],
		[
			{ classes: ["YDXeBa_projectRow"], title: "huks", subtitle: "/old" },
			{ classes: ["YDXeBa_projectRow"], title: "huks", subtitle: "/old" },
			{ classes: ["YDXeBa_projectRow"], title: "huks" },
			{ classes: ["YDXeBa_projectRow"], title: "huks" }
		]
	),
	[],
	"no wrong guesses mid-render"
);

console.log("scenario: search result rows are ignored");
assertEq(
	run(
		[{ title: "huks", path: "/a/b/c/huks" }],
		[
			{ classes: ["YDXeBa_projectRow"], title: "huks" },
			{ classes: ["YDXeBa_searchResultRow"], title: "huks" }
		]
	),
	["/a/b/c/huks"],
	"only real project rows annotated"
);

console.log("scenario: existing subtitle text is updated in place (rename cwd)");
{
	snapshotItems = [{ title: "huks", path: "/a/b/c/huks" }];
	root = new FakeNode("div", ["app"]);
	root.appendChild(makeSidebar([{ classes: ["YDXeBa_projectRow"], title: "huks" }]));
	document.querySelectorAll = (sel) => root.querySelectorAll(sel);
	listeners = [];
	apply(ctx);
	listeners.forEach((fn) => fn());
	const before = root.querySelectorAll(".wkpath-subtitle")[0];
	snapshotItems = [{ title: "huks", path: "/moved/huks" }];
	listeners.forEach((fn) => fn());
	const after = root.querySelectorAll(".wkpath-subtitle")[0];
	assertEq([after.textContent], ["/moved/huks"], "path text updated");
	assertEq([before === after], [true], "same node reused, no duplicate subtitle");
}

console.log(process.exitCode ? "SOME TESTS FAILED" : "ALL TESTS PASSED");
