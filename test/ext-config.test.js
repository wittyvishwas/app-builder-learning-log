/*
 * Ep 9 (Admin UI SDK V2): the four StuckOrders data actions keep the settings that protect them, the
 * V2 extension points are wired in app.config.yaml, and the generated App Management actions run on Node 24.
 * The page itself is not tested here (it needs a Commerce admin that hosts the app).
 * js-yaml is not a direct dependency: it comes with the Adobe CLI packages and is pinned by the lock file.
 */
const fs = require('fs')
const path = require('path')
const yaml = require('js-yaml')

const root = path.join(__dirname, '..')
const load = rel => yaml.load(fs.readFileSync(path.join(root, rel), 'utf8'))

const v2Dir = 'src/commerce-backend-ui-2'
const v2 = load(`${v2Dir}/ext.config.yaml`)
const stuck = v2.runtimeManifest.packages.StuckOrders.actions
const names = ['list-alerts', 'mark-handled', 'list-deliveries', 'retry-delivery']

test('the StuckOrders package has exactly the four data actions', () => {
  expect(Object.keys(stuck).sort()).toEqual([...names].sort())
})

describe.each(names)('StuckOrders/%s', name => {
  const action = stuck[name]

  test('is a protected web action', () => {
    expect(action.web).toBe('yes')
    expect(action.annotations['require-adobe-auth']).toBe(true)
    expect(action.annotations).not.toHaveProperty('final') // no effect with require-adobe-auth (Adobe, security guide, Known issue 1)
    expect(action.annotations['include-ims-credentials']).toBe(true)
  })

  test('takes neither the client allowlist nor the Commerce base URL as an input (both are built into the bundle)', () => {
    expect(action.inputs).not.toHaveProperty('ALLOWED_CLIENT_IDS')
    expect(action.inputs).not.toHaveProperty('COMMERCE_BASE_URL')
    expect(action.inputs.LOG_LEVEL).toBe('info')
  })

  test('runs on nodejs:20', () => {
    expect(action.runtime).toBe('nodejs:20')
  })

  test('its function file exists next to the V2 ext.config.yaml', () => {
    expect(action.function).toBe(`actions/${name}/index.js`)
    expect(fs.existsSync(path.join(root, v2Dir, action.function))).toBe(true)
  })
})

test('retry-delivery keeps COMMERCE_TOKEN as its only Commerce input (a dead row keeps no order, so Retry fetches it again)', () => {
  expect(stuck['retry-delivery'].inputs).toMatchObject({ COMMERCE_TOKEN: '$COMMERCE_TOKEN' })
})

// The config's plugin applies a DefinePlugin taken from the compiler (compiler.webpack): the definitions it builds.
function definitionsFor (cfgPath) {
  jest.resetModules() // jest has its own module registry: the config reads process.env when it is applied
  let captured
  const compiler = { webpack: { DefinePlugin: class { constructor (d) { captured = d } apply () {} } } }
  require(cfgPath).plugins.forEach(p => p.apply(compiler))
  return captured
}

test('the allowlist and the Commerce base URL are built into the actions from .env by a webpack DefinePlugin', () => {
  const cfgPath = path.join(root, v2Dir, 'actions/webpack-config.cjs')
  expect(fs.existsSync(cfgPath)).toBe(true)
  const saved = { a: process.env.ALLOWED_CLIENT_IDS, c: process.env.COMMERCE_BASE_URL }
  process.env.ALLOWED_CLIENT_IDS = 'client-a,client-b'
  process.env.COMMERCE_BASE_URL = 'https://shop.example'
  try {
    expect(definitionsFor(cfgPath)).toEqual({
      __ALLOWED_CLIENT_IDS__: '"client-a,client-b"',
      __COMMERCE_BASE_URL__: '"https://shop.example"'
    })
    // Unset in .env: an empty string, so the actions fail closed.
    delete process.env.ALLOWED_CLIENT_IDS
    delete process.env.COMMERCE_BASE_URL
    expect(definitionsFor(cfgPath)).toEqual({ __ALLOWED_CLIENT_IDS__: '""', __COMMERCE_BASE_URL__: '""' })
  } finally {
    for (const [k, v] of [['ALLOWED_CLIENT_IDS', saved.a], ['COMMERCE_BASE_URL', saved.c]]) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v
    }
    jest.resetModules()
  }
})

test('the config really compiles list-alerts and retry-delivery with the .env values in the bundle', async () => {
  const os = require('os')
  const cfgPath = path.join(root, v2Dir, 'actions/webpack-config.cjs')
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ep9-bundle-'))
  const saved = { a: process.env.ALLOWED_CLIENT_IDS, c: process.env.COMMERCE_BASE_URL }
  process.env.ALLOWED_CLIENT_IDS = 'marker-client-xyz'
  process.env.COMMERCE_BASE_URL = 'https://marker-shop.example'
  try {
    jest.resetModules()
    const webpack = require('webpack')
    const base = require(cfgPath)
    for (const name of ['list-alerts', 'retry-delivery']) {
      // What aio-lib-runtime does with the config: entry, node target, commonjs2 output.
      const config = {
        ...base,
        entry: [path.join(root, v2Dir, 'actions', name, 'index.js')],
        target: 'node',
        mode: 'production',
        optimization: { minimize: false },
        output: { path: out, filename: `${name}.js`, libraryTarget: 'commonjs2' },
        resolve: { ...base.resolve, extensions: [...base.resolve.extensions, '.js', '.json'] }
      }
      const stats = await new Promise((resolve, reject) => webpack(config, (e, s) => (e ? reject(e) : resolve(s))))
      expect(stats.hasErrors() ? stats.toString() : '').toBe('')
      const code = fs.readFileSync(path.join(out, `${name}.js`), 'utf8')
      expect(code).toContain('marker-client-xyz')
      if (name === 'retry-delivery') expect(code).toContain('https://marker-shop.example')
    }
  } finally {
    for (const [k, v] of [['ALLOWED_CLIENT_IDS', saved.a], ['COMMERCE_BASE_URL', saved.c]]) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v
    }
    fs.rmSync(out, { recursive: true, force: true })
    jest.resetModules()
  }
}, 60000)

test('the ops/stuck-orders job keeps include-ims-credentials (it writes stuck_alerts)', () => {
  const app = load('app.config.yaml')
  const job = app.application.runtimeManifest.packages.ops.actions['stuck-orders']
  expect(job.annotations['include-ims-credentials']).toBe(true)
})

test('app.config.yaml includes backend-ui/2 and extensibility/1, and no backend-ui/1', () => {
  const app = load('app.config.yaml')
  expect(Object.keys(app.extensions)).toEqual(['commerce/backend-ui/2', 'commerce/extensibility/1'])
  expect(app.extensions['commerce/backend-ui/2'].$include).toBe(`${v2Dir}/ext.config.yaml`)
  expect(app.extensions['commerce/extensibility/1'].$include).toBe('src/commerce-extensibility-1/ext.config.yaml')
  expect(fs.readFileSync(path.join(root, 'app.config.yaml'), 'utf8')).not.toContain('commerce/backend-ui/1')
})

test('the V1 registration action is gone', () => {
  expect(fs.existsSync(path.join(root, 'src/commerce-backend-ui-1/actions/registration'))).toBe(false)
})

test('the generated App Management actions are pinned to nodejs:24', () => {
  const ext = load('src/commerce-extensibility-1/ext.config.yaml')
  const actions = ext.runtimeManifest.packages['app-management'].actions
  expect(Object.keys(actions).length).toBeGreaterThan(0)
  for (const [name, action] of Object.entries(actions)) {
    expect([name, action.runtime]).toEqual([name, 'nodejs:24'])
  }
})
