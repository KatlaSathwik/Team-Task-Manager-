import nodemailer from "nodemailer";

interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

interface SendEmailResult {
  sent: boolean;
  reason?: string;
}

// Gmail SMTP configuration
const gmailConfig: EmailConfig = {
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.GMAIL_EMAIL || "",
    pass: process.env.GMAIL_APP_PASSWORD || "",
  },
};

export async function sendInvitationEmail(
  to: string,
  token: string,
  projectName: string,
  role: string,
  senderEmail?: string
): Promise<SendEmailResult> {
  const transporter = nodemailer.createTransport(gmailConfig);
  const fromEmail = senderEmail || process.env.GMAIL_EMAIL;

  if (!gmailConfig.auth.user || !gmailConfig.auth.pass) {
    const reason = "Gmail credentials not configured";
    console.warn(`${reason}; skipping invitation email send`);
    return { sent: false, reason };
  }

  const inviteLink = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/invite/${token}`;

  try {
    await transporter.sendMail({
      from: fromEmail,
      to,
      subject: `Invitation to join ${projectName}`,
      html: `
        <h2>You're Invited!</h2>
        <p>Hello,</p>
        <p>You have been invited to join the project <strong>${projectName}</strong> as a ${role}.</p>
        <p>Click the link below to accept the invitation:</p>
        <p><a href="${inviteLink}">${inviteLink}</a></p>
        <p>This invitation will expire in 7 days.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `,
    });
    return { sent: true };
  } catch (error: any) {
    const reason = error?.message || "Gmail send failed";
    console.error("Invitation email send failed:", reason);
    return { sent: false, reason };
  }
}

export async function sendPasswordResetEmail(
  to: string,
  token: string,
  userName: string
): Promise<SendEmailResult> {
  const transporter = nodemailer.createTransport(gmailConfig);
  const fromEmail = process.env.GMAIL_EMAIL;

  if (!gmailConfig.auth.user || !gmailConfig.auth.pass) {
    const reason = "Gmail credentials not configured";
    console.warn(`${reason}; skipping password reset email send`);
    return { sent: false, reason };
  }

  const resetLink = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/reset-password?token=${token}`;

  try {
    await transporter.sendMail({
      from: fromEmail,
      to,
      subject: "Reset your password",
      html: `
        <h2>Password Reset Request</h2>
        <p>Hi ${userName},</p>
        <p>You requested to reset your password. Click the link below to reset it:</p>
        <p><a href="${resetLink}">${resetLink}</a></p>
        <p>This link will expire in 24 hours.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `,
    });
    return { sent: true };
  } catch (error: any) {
    const reason = error?.message || "Gmail send failed";
    console.error("Password reset email send failed:", reason);
    return { sent: false, reason };
  }
}
