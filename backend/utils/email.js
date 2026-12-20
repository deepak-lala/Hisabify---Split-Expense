const nodemailer = require("nodemailer");

let transporter;

async function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
}

async function sendExpenseAddedEmail({ memberEmails = [], payerName, description, amount, groupName, currencySymbol = "₹" }) {
  const recipients = memberEmails.filter(Boolean);
  if (!recipients.length) return;

  try {
    const mailer = await getTransporter();
    if (!mailer) return;

    await mailer.sendMail({
      from: process.env.EMAIL_FROM || '"Hisabify" <no-reply@hisabify.app>',
      to: recipients.join(", "),
      subject: `New expense in ${groupName}: ${description}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background:#F5F6FB; padding:24px; color:#0B1020;">
          <h2 style="color:#6D28D9; margin:0 0 12px;">Hisabify — New Expense</h2>
          <p><strong>${payerName}</strong> added <strong>${description}</strong> in <strong>${groupName}</strong>.</p>
          <p style="font-size:20px; font-weight:700; color:#0B1020;">${currencySymbol}${Number(amount).toFixed(2)}</p>
          <p style="font-size:12px; color:#64748B; margin-top:24px;">Split Smart. Stay Sorted. — Hisabify</p>
        </div>
      `,
    });
  } catch (err) {
    console.warn("[Hisabify Email] Skipping expense notification:", err.message);
  }
}

async function sendPaymentReceivedEmail({ toEmail, recipientName, payerName, amount, groupName, currencySymbol = "₹" }) {
  if (!toEmail) return;

  try {
    const mailer = await getTransporter();
    if (!mailer) return;

    await mailer.sendMail({
      from: process.env.EMAIL_FROM || '"Hisabify" <no-reply@hisabify.app>',
      to: toEmail,
      subject: `Payment received in ${groupName}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background:#F5F6FB; padding:24px; color:#0B1020;">
          <h2 style="color:#10B981; margin:0 0 12px;">Hisabify — Payment Recorded</h2>
          <p>Hi <strong>${recipientName}</strong>,</p>
          <p><strong>${payerName}</strong> settled <strong>${currencySymbol}${Number(amount).toFixed(2)}</strong> in <strong>${groupName}</strong>.</p>
          <p style="font-size:12px; color:#64748B; margin-top:24px;">Split Smart. Stay Sorted. — Hisabify</p>
        </div>
      `,
    });
  } catch (err) {
    console.warn("[Hisabify Email] Skipping payment notification:", err.message);
  }
}

module.exports = {
  sendExpenseAddedEmail,
  sendPaymentReceivedEmail,
};
