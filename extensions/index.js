import { Type } from 'typebox';
import { inspectProject, formatReport } from '../lib/inspect.js';
import { reviewChanges, formatReview } from '../lib/review.js';

export default function (pi) {
  pi.registerTool({
    name: 'pimordial_inspect',
    label: 'PiMordial project overview',
    description: 'Get a bounded overview of the current project, Git status and possible verification commands. Does not run project scripts.',
    parameters: Type.Object({}),
    async execute(_id, _params, _signal, _onUpdate, ctx) {
      try {
        const report = await inspectProject(ctx.cwd);
        return { content: [{ type: 'text', text: formatReport(report) }], details: report };
      } catch (error) {
        return { content: [{ type: 'text', text: `Project overview failed: ${error.message}` }], details: { error: true } };
      }
    }
  });
  pi.registerCommand('pimordial', {
    description: 'Show a project overview and possible checks',
    handler: async (_args, ctx) => {
      try { ctx.ui.notify(formatReport(await inspectProject(ctx.cwd)), 'info'); }
      catch (error) { ctx.ui.notify(`PiMordial: ${error.message}`, 'error'); }
    }
  });
  pi.registerCommand('pimordial-review', {
    description: 'Review Git status and whitespace/conflict markers in tracked changes',
    handler: async (_args, ctx) => {
      try {
        const report = await reviewChanges(ctx.cwd);
        const problem = report.status !== 'ok' || report.staged.status !== 'clean' || report.unstaged.status !== 'clean';
        ctx.ui.notify(formatReview(report), problem ? 'warning' : 'info');
      } catch (error) { ctx.ui.notify(`PiMordial review failed: ${error.message}`, 'error'); }
    }
  });

}
