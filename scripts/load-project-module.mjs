import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

export function loadProjectModule(entry, externals = {}) {
  const root = process.cwd();
  const cache = new Map();
  function load(file) {
    const filename = [file, `${file}.ts`, `${file}.tsx`, `${file}.json`].find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!filename || !path.resolve(filename).startsWith(root + path.sep)) throw new Error(`Unsupported source module: ${file}`);
    if (cache.has(filename)) return cache.get(filename).exports;
    if (filename.endsWith('.json')) return JSON.parse(fs.readFileSync(filename, 'utf8'));
    const module = {exports: {}};
    cache.set(filename, module);
    const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true}, reportDiagnostics: true});
    const errors = compiled.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error) || [];
    if (errors.length) throw new Error(`${filename}: ${errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n')}`);
    const code = compiled.outputText;
    const requireSource = specifier => {
      if (Object.prototype.hasOwnProperty.call(externals, specifier)) return externals[specifier];
      if (specifier.startsWith('@/')) return load(path.join(root, 'src', specifier.slice(2)));
      if (specifier.startsWith('.')) return load(path.resolve(path.dirname(filename), specifier));
      throw new Error(`Unexpected external import: ${specifier}`);
    };
    vm.runInNewContext(code, {module, exports: module.exports, require: requireSource, Intl, Date, URL, URLSearchParams, TextEncoder}, {filename});
    return module.exports;
  }
  return load(path.resolve(root, entry));
}
