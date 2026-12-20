// Evaluation-only extension; not included in the Pi package.
export default function (pi) {
  pi.registerCommand('eval_probe', {
    description: 'Report active tool names for the local ablation',
    handler: async (_args, ctx) => ctx.ui.notify(JSON.stringify({ tools: pi.getActiveTools() }), 'info')
  });
}
