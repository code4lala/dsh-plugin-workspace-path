# @code4lala/dsh-plugin-workspace-path

A [DeepSeek Harness (dsh)](https://www.npmjs.com/package/@deepseek-ai/dsh) client
plugin that displays the **full directory path** below each workspace title in
the web sidebar, with line wrapping.

侧边栏的每个工作区标题下方显示完整的目录路径，自动换行。

![dsh plugin](https://img.shields.io/badge/dsh-client--plugin-blue)

## Install

Install into your `web` profile:

```bash
dsh plugin --profile web add @code4lala/dsh-plugin-workspace-path
```

The plugin declares a `dsh.bundle` patch that inserts itself into the web
plugin roster, so it activates on the next `dsh web` boot. To activate it in an
already-running server without restarting, append to
`~/.dsh/profiles/web/cordis.patch.yml`:

```yaml
- insert:
    - id: workspace-path
      name: '@code4lala/dsh-plugin-workspace-path'
```

The running dsh web server watches this file and hot-loads the plugin.

## How it works

- **Host half** (`lib/index.js`): no behavior — everything happens in the browser.
- **Client half** (`lib/client.js`): reads the workspace list from the
  `workspaces` client service, then injects a `wkpath-subtitle` element with
  the workspace path below each sidebar title, kept in sync through a
  `MutationObserver` plus a subscription to the workspace list.

## License

MIT © code4lala
