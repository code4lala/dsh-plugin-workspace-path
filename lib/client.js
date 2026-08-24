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

		function addPathToRows(workspacePaths) {
			var allElements = document.querySelectorAll('[class*="projectRow"]');
			var projectRows = [];
			for (var i = 0; i < allElements.length; i++) {
				var el = allElements[i];
				if (el.classList) {
					for (var j = 0; j < el.classList.length; j++) {
						if (el.classList[j].indexOf('projectRow') !== -1 && el.classList[j].indexOf('searchResult') === -1) {
							projectRows.push(el);
							break;
						}
					}
				}
			}

			for (var i = 0; i < projectRows.length; i++) {
				var row = projectRows[i];
				if (row.getAttribute('data-wkpath-processed')) continue;

				var titleEl = row.querySelector('[class*="title"]');
				if (!titleEl) continue;

				var title = titleEl.textContent;
				if (!title) continue;

				var path = workspacePaths[title];
				if (!path) continue;

				var existing = row.querySelector('.wkpath-subtitle');
				if (existing) continue;

				row.setAttribute('data-wkpath-processed', 'true');

				var projectText = row.querySelector('[class*="projectText"]');
				if (projectText) {
					var pathEl = document.createElement('span');
					pathEl.className = 'wkpath-subtitle';
					pathEl.textContent = path;
					projectText.appendChild(pathEl);
				}
			}
		}

		function buildPathsMap(items) {
			var paths = {};
			for (var i = 0; i < items.length; i++) {
				var item = items[i];
				paths[item.title] = item.path;
			}
			return paths;
		}

		function syncPaths(ctx) {
			var workspaces = ctx.workspaces;
			if (!workspaces || !workspaces.list) return;

			var snapshot = workspaces.list.getSnapshot();
			var items = snapshot && snapshot.items ? snapshot.items : [];

			if (items.length === 0) return;

			var pathsMap = buildPathsMap(items);
			addPathToRows(pathsMap);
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

			var processed = document.querySelectorAll('[data-wkpath-processed]');
			for (var i = 0; i < processed.length; i++) {
				processed[i].removeAttribute('data-wkpath-processed');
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