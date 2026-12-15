import { dirname, relative, resolve } from 'node:path'
import { strict as assert } from 'node:assert'
import ts from 'typescript'

const root = process.cwd()
const config = ts.getParsedCommandLineOfConfigFile('tsconfig.core.json', {}, {
  ...ts.sys, onUnRecoverableConfigFileDiagnostic(error) { throw new Error(String(error.messageText)) },
})
if (!config || config.errors.length) throw new Error('Cannot load core type configuration')

function inspect(overlay = new Map()) {
  const host = ts.createCompilerHost(config.options, true)
  const { fileExists, readFile } = host
  host.fileExists = p => overlay.has(resolve(p)) || fileExists(p)
  host.readFile = p => overlay.get(resolve(p)) ?? readFile(p)
  const program = ts.createProgram([...config.fileNames, ...overlay.keys()].filter(p =>
    !overlay.has(resolve(p)) || resolve(p) === resolve('src/core/__probe.ts')), config.options, host)
  const lib = dirname(ts.getDefaultLibFilePath(config.options))
  const failures = new Set()
  for (const source of program.getSourceFiles()) {
    const path = relative(root, source.fileName).replaceAll('\\', '/')
    if (dirname(resolve(source.fileName)) === lib && /^lib\.(es\d+|decorators)(\.[a-z0-9]+)*\.d\.ts$/.test(path.split('/').at(-1))) continue
    if (/^data\/(conduits|crk-kick-table|molds|materials|depths)\.json$/.test(path)) continue
    if (path.endsWith('.json') || (!path.startsWith('src/core/') && path !== 'specs/core-types.ts')) {
      failures.add(path)
      continue
    }
    function visit(node) {
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) failures.add(path + ': dynamic import')
      if (ts.isIdentifier(node) && /^(Date|globalThis|eval|Function|require)$/.test(node.text)) failures.add(path + ': ' + node.text)
      if (ts.isIdentifier(node) && node.text === 'Math' && !(ts.isPropertyAccessExpression(node.parent)
        && node.parent.expression === node && node.parent.name.text !== 'random')) failures.add(path + ': indirect Math or unseeded randomness')
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return [...failures]
}

const failures = inspect()
assert.deepEqual(failures, [], 'Core escaped the simulation boundary: ' + failures.join(', '))
const probe = new Map([
  [resolve('src/core/__probe.ts'), "import './__bridge'"],
  [resolve('src/core/__bridge.ts'), "import '../__renderer'"],
  [resolve('src/__renderer.ts'), "document.title = 'renderer'"],
])
assert(inspect(probe).includes('src/__renderer.ts'), 'Transitive renderer import escaped boundary check')
console.log('Core import boundary passed; denied a transitive renderer in the synthetic control.')
