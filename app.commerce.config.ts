// app.commerce.config.ts
import { defineConfig } from '@adobe/aio-commerce-lib-app/config'

export default defineConfig({
  metadata: {
    id: 'stuck-orders',
    displayName: 'Stuck orders',
    description: 'Open stuck-order alerts and export deliveries',
    version: '1.1.0',
    upgradeMode: 'manual'
  },
  adminUi: {
    menu: {
      id: 'StuckOrders::stuck',
      label: 'Stuck orders',
      description: 'Open stuck-order alerts and export deliveries',
      pageTitle: 'Stuck orders'
    }
  },
  webhooks: [
    {
      label: 'Restricted SKU check',
      description: 'Refuses products this shop may not sell',
      category: 'validation',
      runtimeAction: 'cart/check-sku',
      requireAdobeAuth: true,
      webhook: {
        webhook_method: 'observer.sales_quote_add_item',
        webhook_type: 'before',
        batch_name: 'cart_rules',
        hook_name: 'restricted_sku',
        method: 'POST',
        required: false,
        soft_timeout: 500,
        timeout: 2000,
        fallback_error_message: "We couldn't check this item. Please try again.",
        fields: [{ name: 'product.sku', source: 'data.quote_item.sku' }]
      }
    }
  ],
  eventing: {
    commerce: [
      {
        provider: {
          label: 'Stuck orders: order events',
          description: 'Order events for the export',
          key: 'stuck-orders-orders'
        },
        events: [
          {
            name: 'observer.sales_order_place_after',
            label: 'Order placed',
            description: 'Starts the export of a new order',
            fields: [{ name: 'order.increment_id' }, { name: 'order.grand_total' }],
            priority: true,
            runtimeActions: ['events/order-placed']
          }
        ]
      }
    ]
  }
})
