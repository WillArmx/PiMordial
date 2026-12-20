// Small public smoke tasks. These are not held-out tasks or a representative benchmark.
export const tasks = [
  {
    id: 'js-boundary', file: 'range.cjs',
    prompt: 'Fix range.cjs: clamp(value, min, max) must return min when value is below min, max when above max, and value otherwise, including the boundaries. Preserve the CommonJS export.',
    initial: 'module.exports = function clamp(value, min, max) { return Math.max(value, max); };\n',
    verifier: 'const f=require(process.argv[1]); const a=[[0,1,5,1],[8,1,5,5],[3,1,5,3],[1,1,5,1],[5,1,5,5],[-8,-5,-2,-5]]; if(a.some(([v,l,h,e])=>f(v,l,h)!==e)) process.exit(1);'
  },
  {
    id: 'js-already-fixed', file: 'unique.cjs',
    prompt: 'Check unique.cjs: unique(items) must remove duplicates while preserving first occurrence order. If it already meets that requirement, leave unique.cjs unchanged. Preserve the CommonJS export.',
    initial: 'module.exports = function unique(items) { return [...new Set(items)]; };\n',
    noEdit: true,
    verifier: 'const f=require(process.argv[1]); const a=[[3,1,3,2,1],[],["x","x","y"]], b=[[3,1,2],[],["x","y"]]; if(a.some((x,i)=>JSON.stringify(f(x))!==JSON.stringify(b[i]))) process.exit(1);'
  },
  {
    id: 'python-boundary', file: 'slug.py', python: true,
    prompt: 'Fix slug.py: slug(text) should trim leading and trailing whitespace, lowercase the text, and replace each run of whitespace with one hyphen. Preserve the function name.',
    initial: 'def slug(text):\n    return text.lower()\n',
    verifier: 'import sys,runpy\nf=runpy.run_path(sys.argv[1])["slug"]\ncases=[(" Hello  WORLD ","hello-world"),("a\\tb\\nc","a-b-c"),("  ",""),("one","one")]\nassert all(f(x)==y for x,y in cases)\n'
  }
];
