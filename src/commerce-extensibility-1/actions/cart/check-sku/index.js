// src/commerce-extensibility-1/actions/cart/check-sku/index.js
const { RESTRICTED } = require('./rules')

async function main (params) {
  const sku = params.product?.sku
  const op = RESTRICTED.has(sku)
    ? { op: 'exception', message: "This item can't be added to your cart." }
    : { op: 'success' }
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(op)
  }
}
exports.main = main
