# Owner guide

## Current access

Customers do not need to sign in; `/login` and `/my-orders` redirect to the shop. The password-protected dashboard is at `/admin/login` once Supabase and the admin credentials are configured. Existing Supabase records are preserved.

Customers can still place guest orders from the storefront. Checkout collects their name, phone number, address, and delivery details. The order is saved in Supabase, the UPI app opens with the order amount, and a WhatsApp confirmation is prepared in a separate tab. Verify payment in your bank/UPI account before treating an order as paid; opening the UPI app does not confirm payment.

## Viewing orders

Use **Orders** in the admin dashboard, or view orders in the Supabase dashboard:

1. Open **Table Editor → `orders`** to view order number, customer details, total, status, and delivery information.
2. Open **Table Editor → `order_items`** to view the products in an order.
3. Use the order number to match related rows.

New guest orders have no linked user account (`user_id` is `NULL`). Existing customer and order records are not deleted or changed by disabling login.

## Store management

Use the admin dashboard to manage the Supabase catalogue, stock, order status and payments. Do not expose the Supabase secret/service-role key in the browser or share it with customers.

Use **Homepage grids** in the dashboard to add, edit or remove homepage cards, including their images, descriptions and prices. Each card can have 1–5 images; reorder them to choose the main image. Customers can swipe or use the arrows to view them. Mark a combo containing wine so the wine availability setting applies. These cards are separate from **Products** in the shop catalogue. The existing homepage menu remains visible until the first change is saved; after that, its entries are stored in Supabase settings. Checkout rechecks prices and availability on the server and asks customers to refresh if a price has changed. The WhatsApp number is fixed to +91 97460 42397 in `lib/settings.ts`.

To add a homepage section, enter its name, choose its product type and select **Add section**. Choose the section when adding or editing a card. Custom sections can be renamed or removed; their product type cannot be changed. Removing a custom section moves its cards to the matching default section. The four default sections cannot be removed. Wine visibility and candle colour options also apply to custom sections.

Wine orders no longer require age confirmation. The wine availability setting still controls whether wine products can be sold. Ensure products and sales meet applicable food safety and licensing requirements.
