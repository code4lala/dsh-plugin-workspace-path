window.__ModuleLoader__.load({
	id: "@code4lala/dsh-plugin-workspace-path",
	factory: function(require) {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		var CSS_TEXT =
			'.wkpath-subtitle {' +
				'display:block;' +
				'font-size:11px;' +
				'line-height:14px;' +
				'color:var(--dsw-alias-label-tertiary);' +
				'white-space:normal;' +
				'word-break:break-all;' +
				'overflow-wrap:break-word;' +
				'padding-top:0;' +
			'}' +
			'[class*="projectRow"]:has(.wkpath-subtitle) {' +
				'min-height:34px!important;' +
				'height:auto!important;' +
				'padding-top:2px!important;' +
				'padding-bottom:2px!important;' +
			'}' +
			'[class*="projectRow"]:has(.wkpath-subtitle) [class*="projectText"] {' +
				'gap:0!important;' +
			'}';

		var STYLE_TAG_ID = "@code4lala/dsh-plugin-workspace-path/styles";

		function ensureStyleTag() {
			if (typeof document === "undefined") return;
			if (document.querySelector("style[data-plugin-css=" + JSON.stringify(STYLE_TAG_ID) + "]") !== null) return;
			var tag = document.createElement("style");
			tag.dataset.plugin = "@code4lala/dsh-plugin-workspace-path";
			tag.dataset.pluginCss = STYLE_TAG_ID;
			tag.textContent = CSS_TEXT;
			document.head.appendChild(tag);
		}

		function removeStyleTag() {
			var tag = document.querySelector("style[data-plugin-css=" + JSON.stringify(STYLE_TAG_ID) + "]");
			if (tag) tag.remove();
		}

		var observer = null;
		var unsubscribe = null;

		// Sidebar workspace rows in DOM order. The workspace tree renders exactly
		// one projectRow per workspace, in the same stable Host order as the
		// workspaces snapshot items, with an optional trailing "ungrouped" row.
		// Titles can repeat across workspaces; positions cannot — so rows are
		// matched to workspaces positionally, never by title.
		function collectProjectRows() {
			var allElements = document.querySelectorAll('[class*="projectRow"]');
			var projectRows = [];
			for (var i = 0; i < allElements.length; i++) {
				var el = allElements[i];
				if (!el.classList) continue;
				for (var j = 0; j < el.classList.length; j++) {
					var name = el.classList[j];
					if (name.indexOf('projectRow') !== -1 && name.indexOf('searchResult') === -1) {
						projectRows.push(el);
						break;
					}
				}
			}
			return projectRows;
		}

		function removeSubtitle(row) {
			var existing = row.querySelector('.wkpath-subtitle');
			if (existing) existing.remove();
		}

		// Write only when the value actually differs: assigning textContent with
		// an identical string still replaces the text node, which fires the
		// MutationObserver and would re-enter syncPaths without this guard.
		function setSubtitleText(el, path) {
			var first = el.firstChild;
			if (first !== null && first.nodeType === 3 && first.data === path) return;
			el.textContent = path;
		}

		function syncPaths(ctx) {
			var workspaces = ctx.workspaces;
			if (!workspaces || !workspaces.list) return;

			var snapshot = workspaces.list.getSnapshot();
			var items = snapshot && snapshot.items ? snapshot.items : [];
			var rows = collectProjectRows();
			var count = items.length;

			// Positional match: rows.length === count (no ungrouped bucket) or
			// count + 1 (trailing ungrouped row). Any other count means the tree
			// is mid-render or another view is active — clear stale subtitles and
			// wait for the next mutation rather than risk showing wrong paths.
			if (rows.length !== count && rows.length !== count + 1) {
				for (var i = 0; i < rows.length; i++) removeSubtitle(rows[i]);
				return;
			}

			for (var i = 0; i < count; i++) {
				var row = rows[i];
				var path = items[i].path;
				var projectText = row.querySelector('[class*="projectText"]');
				if (!path || !projectText) {
					removeSubtitle(row);
					continue;
				}
				var subtitle = projectText.querySelector('.wkpath-subtitle');
				if (!subtitle) {
					subtitle = document.createElement('span');
					subtitle.className = 'wkpath-subtitle';
					projectText.appendChild(subtitle);
				}
				setSubtitleText(subtitle, path);
			}

			// The optional trailing row is the ungrouped bucket: it owns no path.
			if (rows.length === count + 1) removeSubtitle(rows[count]);
		}

		function startObserver(ctx) {
			var sidebar = document.querySelector('[class*="sidebarCol"]');
			if (!sidebar) {
				setTimeout(function() { startObserver(ctx); }, 500);
				return;
			}

			observer = new MutationObserver(function() {
				syncPaths(ctx);
			});

			observer.observe(sidebar, {
				childList: true,
				subtree: true
			});

			syncPaths(ctx);
		}

		function cleanup() {
			if (observer) observer.disconnect();
			observer = null;
			if (unsubscribe) unsubscribe();
			unsubscribe = null;
			removeStyleTag();

			var subtitles = document.querySelectorAll('.wkpath-subtitle');
			for (var i = 0; i < subtitles.length; i++) {
				subtitles[i].remove();
			}
		}

		function apply(ctx) {
			ensureStyleTag();

			var workspaces = ctx.workspaces;
			if (workspaces && workspaces.list) {
				unsubscribe = workspaces.list.subscribe(function() {
					syncPaths(ctx);
				});
			}

			startObserver(ctx);

			ctx.effect(function() {
				return cleanup;
			}, 'workspace-path: sidebar path display');
		}

		exports.apply = apply;
		exports.inject = ["workspaces"];
		return module.exports;
	}
});
