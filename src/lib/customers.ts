/** "First Last", tolerating an empty first or last name. */
export function customerDisplayName(customer: { firstName: string; lastName: string }): string {
  return `${customer.firstName} ${customer.lastName}`.trim();
}
