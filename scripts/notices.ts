import { readFileSync } from 'node:fs'

function read(path: string) {
  return readFileSync('node_modules/' + path, 'utf8').trim()
}

function dependency(id: string, file = 'LICENSE') {
  const { version } = JSON.parse(read(id + '/package.json'))
  return id + ' ' + version + '\n' + read(id + '/' + file)
}

function block(source: string, anchor: string) {
  const at = source.indexOf(anchor)
  const start = source.lastIndexOf('/*', at)
  const end = source.indexOf('*/', at)
  if (at < 0 || start < 0 || end < 0) throw new Error('Review third-party notices: ' + anchor)
  return source.slice(start + 2, end).replace(/^\s*\* ?/gm, '').trim()
}

export function dependencyNotices() {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, { dev?: boolean }> }
  const reviewed = new Set(['node_modules/phaser', 'node_modules/eventemitter3', 'node_modules/@noble/hashes'])
  for (const [path, pkg] of Object.entries(lock.packages)) {
    if (path && !pkg.dev && !reviewed.has(path)) throw new Error('Review runtime notices for ' + path)
  }
  const phaser = read('phaser/dist/phaser.esm.js')
  const notices = [
    dependency('phaser', 'LICENSE.md'),
    dependency('eventemitter3'),
    dependency('@noble/hashes'),
    'Components included by Phaser:',
    'Matter.js\n' + block(read('phaser/src/physics/matter-js/lib/license.js'), 'Liam Brummitt'),
    'Earcut\n' + block(phaser, 'Copyright (c) 2016, Mapbox'),
    'Simplify.js\n' + block(phaser, 'Copyright (c) 2017, Vladimir Agafonkin'),
    'Additional credits in the Phaser distribution:',
    ...new Set(Array.from(phaser.matchAll(/@copyright\s+([^\n]+)/g), m => 'Copyright (c) ' + m[1])),
    ...new Set(Array.from(phaser.matchAll(/\/\/ Copyright \(c\) ([^\n]+)/g), m => 'Copyright (c) ' + m[1])),
    'PSRDNoise: https://github.com/stegu/psrdnoise/ (MIT)',
    'LineToCircle based on code by Matt DesLauriers: https://github.com/mattdesl/line-circle-collision',
    'SVG path conversion: Gavin Kistner, http://phrogz.net/js/_ReuseLicense.txt (formatting and naming changes)',
  ].join('\n\n')
  if (notices.includes('-->')) throw new Error('Invalid third-party notice delimiter')
  return 'Strataforge: notices for bundled dependencies\n\n' + notices + '\n'
}
