import { Type } from 'typebox';
import { inspectProject, formatReport, resolveProjectDirectory } from '../lib/inspect.js';
import { reviewChanges, formatReview } from '../lib/review.js';

export default function (pi) {
  pi.registerTool({
    name: 'pimordial_inspect',
    label: 'PiMordial project overview',
    description: 'Inspect the workspace or a relative subproject: bounded project overview, Git status and possible checks. Does not run project scripts.',
    parameters: Type.Object({ path: Type.Optional(Type.String({ description: 'Relative directory inside the current workspace; defaults to the workspace root', maxLength: 1024 })) }),
    async execute(_id, params, _signal, _onUpdate, ctx) {
      try {
        const target = await resolveProjectDirectory(ctx.cwd, params.path);
        const report = await inspectProject(target.directory, target);
        return { content: [{ type: 'text', text: formatReport(report) }], details: report };
      } catch (error) {
        return { content: [{ type: 'text', text: `Project overview failed: ${error.message}` }], details: { error: true } };
      }
    }
  });
  pi.registerTool({
    name: 'pimordial_diff_check',
    label: 'PiMordial Git check',
    description: 'Inspect Git status and check staged and unstaged tracked changes for whitespace errors and conflict markers. Does not run tests; untracked files are not checked.',
    parameters: Type.Object({}),
    async execute(_id, _params, signal, _onUpdate, ctx) {
      try {
        const report = await reviewChanges(ctx.cwd, { signal });
        return { content: [{ type: 'text', text: formatReview(report) }], details: report };
      } catch (error) {
        if (signal?.aborted) throw error;
        return { content: [{ type: 'text', text: `Git check failed: ${error.message}` }], details: { error: true } };
      }
    }
  });
  pi.registerCommand('pimordial', {
    description: 'Show a project overview; optionally specify a relative subdirectory',
    handler: async (args, ctx) => {
      try {
        const target = await resolveProjectDirectory(ctx.cwd, args.trim());
        ctx.ui.notify(formatReport(await inspectProject(target.directory, target)), 'info');
      }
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
