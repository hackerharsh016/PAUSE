/**
 * Pure Indian INR formatting helper (integer paise ONLY — zero float math).
 */

export function formatPaiseInrDisplay(paise: number): string {
  if (!Number.isSafeInteger(paise) || paise < 0) return '₹0';
  const rupees = Math.floor(paise / 100);
  const frac = paise % 100;
  const intStr = rupees.toString();
  // Indian grouping: last 3 digits, then pairs of 2
  const grouped =
    intStr.length <= 3
      ? intStr
      : `${intStr.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${intStr.slice(-3)}`;
  return frac === 0 ? `₹${grouped}` : `₹${grouped}.${frac.toString().padStart(2, '0')}`;
}

export function formatAmountInputDisplay(raw: string): string {
  if (!raw) return '₹0';
  const [intPartRaw, fracPart] = raw.split('.');
  const intPart = intPartRaw.replace(/^0+(?=\d)/, '') || '0';
  const grouped =
    intPart.length <= 3
      ? intPart
      : `${intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${intPart.slice(-3)}`;
  return fracPart !== undefined ? `₹${grouped}.${fracPart}` : `₹${grouped}`;
}
