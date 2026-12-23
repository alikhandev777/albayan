export type RfqSubmittedPayload = {
  rfqId: string;
  referenceNumber: string;
  type: string;
  contactName: string;
  company: string | null;
  city: string;
  phone: string | null;
  email: string | null;
  itemCount: number;
  attachmentCount: number;
  locale: string;
};

const TYPE_LABEL: Record<string, string> = {
  LAB_PRODUCTS: "Laboratory products",
  FURNITURE_PROJECT: "Furniture project",
  COMBINED: "Combined request",
  EQUIPMENT_SERVICE: "Equipment service",
};

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** Sales notification. Attachments are never emailed — staff open them through the authenticated admin. */
export function renderRfqSubmittedEmail(p: RfqSubmittedPayload, adminUrl: string) {
  const link = `${adminUrl.replace(/\/$/, "")}/rfqs/${encodeURIComponent(p.rfqId)}`;
  const type = TYPE_LABEL[p.type] ?? p.type;
  const rows: Array<[string, string]> = [
    ["Reference", p.referenceNumber],
    ["Type", type],
    ["Name", p.contactName],
    ["Company", p.company ?? "—"],
    ["City", p.city],
    ["Phone", p.phone ?? "—"],
    ["Email", p.email ?? "—"],
    ["Items", String(p.itemCount)],
    ["Attachments", String(p.attachmentCount)],
    ["Language", p.locale],
  ];
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#153654">
<h2 style="margin:0 0 12px">New quotation request ${escapeHtml(p.referenceNumber)}</h2>
<table cellpadding="6" style="border-collapse:collapse">${rows
    .map(([k, v]) => `<tr><td style="color:#555">${escapeHtml(k)}</td><td><strong>${escapeHtml(v)}</strong></td></tr>`)
    .join("")}</table>
<p><a href="${escapeHtml(link)}" style="background:#00766F;color:#fff;padding:10px 16px;text-decoration:none;border-radius:4px">Open in admin</a></p>
</body></html>`;
  const text = `New quotation request ${p.referenceNumber}\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\nOpen: ${link}`;
  return { subject: `New quotation request ${p.referenceNumber} — ${type}`, html, text };
}

export function renderContactEmail(p: { name: string; email: string | null; phone: string | null; message: string }, _adminUrl: string) {
  const rows: Array<[string, string]> = [["Name", p.name], ["Email", p.email ?? "—"], ["Phone", p.phone ?? "—"]];
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#153654"><h2>New website contact message</h2>
<table cellpadding="6">${rows.map(([k, v]) => `<tr><td style="color:#555">${escapeHtml(k)}</td><td><strong>${escapeHtml(v)}</strong></td></tr>`).join("")}</table>
<p style="white-space:pre-wrap">${escapeHtml(p.message)}</p></body></html>`;
  return { subject: `New website contact message from ${p.name}`, html, text: `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${p.message}` };
}
