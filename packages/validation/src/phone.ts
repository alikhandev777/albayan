/**
 * Normalises a phone number to E.164. Saudi local formats (05XXXXXXXX, 5XXXXXXXX, 00966…) are expanded because
 * most customers are in Saudi Arabia. Returns null when the value cannot be a valid number.
 * Arabic-Indic and extended digits are converted to ASCII first.
 */
export function normalizePhone(raw: string): string | null {
  const ascii = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  let s = ascii.replace(/[\s().-]/g, "");
  if (s.startsWith("00")) s = `+${s.slice(2)}`;
  if (!s.startsWith("+")) {
    if (/^05\d{8}$/.test(s)) s = `+966${s.slice(1)}`;
    else if (/^5\d{8}$/.test(s)) s = `+966${s}`;
    else if (/^966\d{9}$/.test(s)) s = `+${s}`;
    else return null;
  }
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

/** Builds the WhatsApp deep link from a normalised number and optional starter text. */
export function whatsappLink(e164: string, message?: string): string {
  const digits = e164.replace(/\D/g, "");
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
