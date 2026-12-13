// Login accepts an email address or a mobile number (digits only, last 10 digits used).
export function normalizeIdentifier(raw: string): { email?: string; mobile?: string } {
  const value = raw.trim();
  if (value.includes("@")) return { email: value.toLowerCase() };
  const digits = value.replace(/\D/g, "");
  return { mobile: digits.length > 10 ? digits.slice(-10) : digits };
}

export function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}
