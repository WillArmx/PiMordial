// Executes the real registered tool through Pi's extension loader without a model.
import register from '../extensions/index.js';
export default function (pi) {
  let tool;
  const proxy = new Proxy(pi, { get(target, key) {
    if (key === 'registerTool') return definition => { tool = definition; target.registerTool(definition); };
    const value = target[key];
    return typeof value === 'function' ? value.bind(target) : value;
  }});
  register(proxy);
  pi.registerCommand('test_inspect', {
    description: 'Execute the inspect tool for an integration test',
    async handler(_args, ctx) {
      const result = await tool.execute('test', {}, undefined, undefined, ctx);
      ctx.ui.notify(JSON.stringify(result), 'info');
    }
  });
}
