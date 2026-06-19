// currency.js
// Records are stored in the base currency. These helpers convert a base amount into
// whichever currency the user wants to see, using the manual rates from Settings.
// A rate is "how many of this currency equals 1 of the base", so base always has rate 1.

export function convertFromBase(amount, displayCurrency, settings) {
  const rate = settings.rates?.[displayCurrency];
  return Number(amount) * (typeof rate === "number" ? rate : 1);
}

export function format(amount, currencyCode) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode })
      .format(Number(amount));
  } catch {
    // not a real ISO code (the user typed something custom) — fall back to plain text
    return `${currencyCode} ${Number(amount).toFixed(2)}`;
  }
}

// the one the rest of the app calls: base amount in, display-currency string out
export function formatFromBase(amount, settings) {
  const display = settings.displayCurrency || settings.baseCurrency;
  return format(convertFromBase(amount, display, settings), display);
}
