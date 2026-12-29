const { main } = require('../src/commerce-extensibility-1/actions/cart/check-sku')
const op = async p => JSON.parse((await main(p)).body).op
test('a restricted SKU is refused', async () => expect(await op({ product: { sku: 'RESTRICTED-1' } })).toBe('exception'))
test('another SKU passes', async () => expect(await op({ product: { sku: 'OK-1' } })).toBe('success'))
test('a missing SKU passes, so a wrong field path allows everything', async () => expect(await op({})).toBe('success'))
test('the event action is the Ep 6 handler', () => {
  expect(require('../src/commerce-extensibility-1/actions/events/order-placed').main).toBe(require('../actions/order-placed').main)
})
