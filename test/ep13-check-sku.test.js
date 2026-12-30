const { main } = require('../src/commerce-extensibility-1/actions/cart/check-sku')
const op = async p => JSON.parse((await main(p)).body).op
test('a restricted SKU is refused', async () => expect(await op({ product: { sku: 'RESTRICTED-1' } })).toBe('exception'))
test('another SKU passes', async () => expect(await op({ product: { sku: 'OK-1' } })).toBe('success'))
test('a missing SKU passes, so a wrong field path allows everything', async () => expect(await op({})).toBe('success'))
test('the event action is the Ep 6 handler', () => {
  expect(require('../src/commerce-extensibility-1/actions/events/order-placed').main).toBe(require('../actions/order-placed').main)
})

test('the webhook answers 200 with JSON', async () => {
  expect(await main({ product: { sku: 'OK-1' } })).toMatchObject({ statusCode: 200, headers: { 'Content-Type': 'application/json' } })
})

// The manifest is what the library generates from app.commerce.config.ts, so it stands in for the config here.
test('every action the config names is declared in ext.config.yaml, with matching auth', () => {
  const fs = require('fs')
  const path = require('path')
  const dir = path.join(__dirname, '../src/commerce-extensibility-1')
  const { packages } = require('js-yaml').load(fs.readFileSync(path.join(dir, 'ext.config.yaml'), 'utf8')).runtimeManifest
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, '.generated/app.commerce.manifest.json'), 'utf8'))
  const find = ref => { const [pkg, name] = ref.split('/'); return packages[pkg]?.actions?.[name] }
  expect(manifest.webhooks).toHaveLength(1)
  for (const w of manifest.webhooks) {
    expect(find(w.runtimeAction).web).toBe('yes')
    expect(find(w.runtimeAction).annotations['require-adobe-auth']).toBe(w.requireAdobeAuth)
  }
  const refs = manifest.eventing.commerce.flatMap(p => p.events.flatMap(e => e.runtimeActions))
  expect(refs).toEqual(['events/order-placed'])
  for (const ref of refs) expect(find(ref).web).toBe('no')
})
