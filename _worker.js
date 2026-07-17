const CATALOGUE = new Map([
  ["Tesamorelin|20 mg", 60],
  ["CJC-1295 No DAC|20 mg", 60],
  ["Ipamorelin|10 mg", 40],
  ["Oxytocin|10 mg", 30],
  ["KPV|10 mg", 30],
  ["BPC-157|10 mg", 30],
  ["TB-500|10 mg", 30],
  ["GHK-Cu|100 mg", 50],
  ["DSIP|10 mg", 20],
  ["Thymosin Alpha-1|10 mg", 40],
  ["FOXO4-DRI|10 mg", 60],
  ["ARA-290|10 mg", 20],
  ["SS-31 / Elamipretide|10 mg", 50],
  ["MOTS-c|20 mg", 60],
  ["IGF-1 LR3|1 mg", 60],
  ["Retatrutide|20 mg", 40],
  ["Retatrutide|60 mg", 80],
  ["5-Amino-1MQ|50 mg", 50],
  ["PT-141 / Bremelanotide|10 mg", 20],
  ["NAD+|1,000 mg", 40]
]);

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const cleanText = (value, maxLength) =>
  String(value ?? "").trim().slice(0, maxLength);

const validEmail = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

async function submitOrder(request, env) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  const apiKey = env.RESEND_API_KEY;
  const toEmail =
    env.ORDER_TO_EMAIL || "daforgebiohacking@gmail.com";
  const fromEmail =
    env.ORDER_FROM_EMAIL ||
    "DaForge Biohacking <onboarding@resend.dev>";

  if (!apiKey) {
    return json(
      { error: "Email service is not configured. Missing RESEND_API_KEY." },
      503
    );
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return json({ error: "Content-Type must be application/json." }, 415);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON request." }, 400);
  }

  // Honeypot: bots often fill hidden fields.
  if (cleanText(payload.website, 100)) {
    return json({ ok: true, orderId: "accepted", total: 0 });
  }

  const customer = payload.customer || {};
  const name = cleanText(customer.name, 100);
  const phone = cleanText(customer.phone, 40);
  const email = cleanText(customer.email, 160).toLowerCase();
  const notes = cleanText(customer.notes, 1500);

  if (!name || !phone || !validEmail(email)) {
    return json(
      { error: "Please provide a valid name, phone number and email address." },
      400
    );
  }

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    return json({ error: "No products were selected." }, 400);
  }

  if (payload.items.length > CATALOGUE.size) {
    return json({ error: "Too many order lines." }, 400);
  }

  const lines = [];
  let total = 0;
  let totalQuantity = 0;

  for (const rawItem of payload.items) {
    const itemName = cleanText(rawItem.name, 100);
    const itemSize = cleanText(rawItem.size, 40);
    const quantity = Number(rawItem.quantity);
    const key = `${itemName}|${itemSize}`;
    const unitPrice = CATALOGUE.get(key);

    if (
      unitPrice === undefined ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 10
    ) {
      return json({ error: "One or more order lines are invalid." }, 400);
    }

    const lineTotal = unitPrice * quantity;
    total += lineTotal;
    totalQuantity += quantity;

    lines.push({
      name: itemName,
      size: itemSize,
      quantity,
      unitPrice,
      lineTotal
    });
  }

  if (totalQuantity > 200 || total <= 0 || total > 100000) {
    return json({ error: "Order total is outside the accepted range." }, 400);
  }

  const orderId = `DF-${Date.now().toString(36).toUpperCase()}`;
  const submittedAt = new Date().toISOString();

  const textLines = lines
    .map(
      (line) =>
        `${line.name} ${line.size} — Qty ${line.quantity} × C$${line.unitPrice} = C$${line.lineTotal}`
    )
    .join("\n");

  const text = [
    "DAFORGE BIOHACKING — ORDER REQUEST",
    `Reference: ${orderId}`,
    `Submitted: ${submittedAt}`,
    "",
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Email: ${email}`,
    `Notes: ${notes || "—"}`,
    "",
    "ORDER:",
    textLines,
    "",
    `TOTAL: C$${total}`
  ].join("\n");

  const rows = lines
    .map(
      (line) => `
        <tr>
          <td style="padding:10px;border-bottom:1px solid #e5e7eb;">
            <strong>${escapeHtml(line.name)}</strong><br>
            <span style="color:#6b7280;">${escapeHtml(line.size)}</span>
          </td>
          <td style="padding:10px;text-align:center;border-bottom:1px solid #e5e7eb;">
            ${line.quantity}
          </td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #e5e7eb;">
            C$${line.unitPrice}
          </td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #e5e7eb;">
            <strong>C$${line.lineTotal}</strong>
          </td>
        </tr>`
    )
    .join("");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:760px;margin:auto;color:#111827;">
      <div style="background:#0b0f0c;padding:22px;border-radius:14px 14px 0 0;">
        <h1 style="margin:0;color:#ff7a00;font-size:26px;">DaForge Biohacking</h1>
        <p style="margin:7px 0 0;color:#b7d93f;">New order request</p>
      </div>

      <div style="padding:22px;border:1px solid #e5e7eb;border-top:0;">
        <p><strong>Reference:</strong> ${escapeHtml(orderId)}</p>
        <p><strong>Submitted:</strong> ${escapeHtml(submittedAt)}</p>

        <h2 style="margin-top:26px;">Customer</h2>
        <p>
          <strong>Name:</strong> ${escapeHtml(name)}<br>
          <strong>Phone:</strong> ${escapeHtml(phone)}<br>
          <strong>Email:</strong> ${escapeHtml(email)}
        </p>

        <p><strong>Notes:</strong><br>${escapeHtml(notes || "—").replaceAll("\n", "<br>")}</p>

        <h2 style="margin-top:26px;">Order</h2>
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr style="background:#f3f4f6;">
              <th style="padding:10px;text-align:left;">Product</th>
              <th style="padding:10px;text-align:center;">Qty</th>
              <th style="padding:10px;text-align:right;">Unit</th>
              <th style="padding:10px;text-align:right;">Line total</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>

        <div style="margin-top:18px;padding:16px;background:#fff3e6;border-radius:10px;text-align:right;font-size:20px;">
          <strong>Total: C$${total}</strong>
        </div>

        <p style="margin-top:22px;color:#6b7280;font-size:12px;">
          Replying to this email will reply directly to the customer.
        </p>
      </div>
    </div>`;

  const resendResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      reply_to: email,
      subject: `DaForge order ${orderId} — ${name} — C$${total}`,
      text,
      html
    })
  });

  const resendResult = await resendResponse.json().catch(() => ({}));

  if (!resendResponse.ok) {
    console.error("Resend error", resendResult);
    return json(
      {
        error:
          "The email service rejected the message. Check RESEND_API_KEY, ORDER_FROM_EMAIL and Resend domain verification."
      },
      502
    );
  }

  return json({
    ok: true,
    orderId,
    total,
    emailId: resendResult.id || null
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/submit-order") {
      return submitOrder(request, env);
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "API route not found." }, 404);
    }

    // Required in Pages advanced mode so index.html, logo.png, etc. still load.
    return env.ASSETS.fetch(request);
  }
};
