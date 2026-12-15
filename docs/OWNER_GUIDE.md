# Owner guide

## Current access

Customer login, order history, and the admin dashboard are disabled. Requests to `/admin` and its APIs return 404; `/login` and `/my-orders` redirect to the shop. Existing Supabase records are preserved.

Customers can still place guest orders from the storefront. Checkout collects their name, phone number, address, and delivery details. The order is saved in Supabase, the UPI app opens with the order amount, and a WhatsApp confirmation is prepared in a separate tab. Verify payment in your bank/UPI account before treating an order as paid; opening the UPI app does not confirm payment.

## Viewing orders

Until the admin dashboard is restored, view orders in the Supabase dashboard:

1. Open **Table Editor → `orders`** to view order number, customer details, total, status, and delivery information.
2. Open **Table Editor → `order_items`** to view the products in an order.
3. Use the order number to match related rows.

New guest orders have no linked user account (`user_id` is `NULL`). Existing customer and order records are not deleted or changed by disabling login.

## Store management

The web admin dashboard cannot currently manage products, stock, order status, or payments. Do not expose the Supabase secret/service-role key in the browser or share it with customers. Make any necessary data changes only through the Supabase dashboard using an authorized account.

The home-page product grids are defined in `lib/menu.ts`, not in Supabase. Changing a product in Supabase does not change those grids. The WhatsApp number is fixed to +91 97460 42397 in `lib/settings.ts`.

Wine age confirmation remains active when enabled in the shop settings. Confirm applicable licensing requirements with the Excise Department.
