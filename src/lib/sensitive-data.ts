// Detects numbers we must never collect through website forms. Client-safe.
// Deliberately pattern-only (no checksum): a false alarm costs the visitor one edit, a miss stores a secret.

// Exactly nine digits, optionally grouped 3-2-4 with dashes or spaces. The digit look-arounds stop it
// matching inside longer runs, so 10-digit phones, 12-digit tracking numbers and 5-digit ZIPs pass.
// Known false alarm: a ZIP+4 such as "10451-1234" has nine digits and is caught.
const SSN_LIKE = /(?<!\d)\d{3}[- ]?\d{2}[- ]?\d{4}(?!\d)/;

// A run of 13 to 19 digits, optionally separated by single spaces or dashes (the length of payment cards).
// Phones (10-11 digits) and 12-digit tracking numbers pass; 20+ digit USPS tracking numbers also pass
// because the look-arounds reject a partial match inside a longer run.
const CARD_LIKE = /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/;

/** True when the text contains a Social Security / ITIN-shaped number. */
export const containsSsnLike = (text: string): boolean => SSN_LIKE.test(text);

/** True when the text contains a payment-card-shaped number. */
export const containsCardLike = (text: string): boolean => CARD_LIKE.test(text);
