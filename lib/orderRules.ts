// Minimum order value (subtotal excl. VAT) for every order.
// UI copy must not contain dates: if a time-limited promotion is added again, keep the date here in code only.
export const MIN_ORDER_TOTAL = 10000;

export function getMinOrderTotal(): number {
  return MIN_ORDER_TOTAL;
}
