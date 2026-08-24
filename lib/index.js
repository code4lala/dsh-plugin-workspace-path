/**
 * Host half of the Workspace Path Display plugin.
 * This plugin is purely client-side (DOM manipulation + CSS injection),
 * so the host half provides no behavior.
 */
function apply(ctx) {
  // No host-side behavior needed.
  // The client half extracts cwd from hoverPath elements in the DOM directly,
  // so no host RPC is required.
}

export { apply };