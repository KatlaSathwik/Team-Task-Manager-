import { Resend } from "resend";

const resendApiKey = process.env.RESEND_API_KEY;
const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
const appBaseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export async function sendInvitationEmail(to: string, token: string, projectName: string, role: "ADMIN" | "MEMBER") {
  if (!resendApiKey) {
    const reason = "RESEND_API_KEY missing";
    console.warn(`${reason}; skipping invitation email send`);
    return { sent: false, reason };
  }

  const resend = new Resend(resendApiKey);
  const inviteLink = `${appBaseUrl}/invite/${token}`;

  try {
    await resend.emails.send({
      from: fromEmail,
      to,
      subject: `You're invited to join ${projectName}`,
      html: `
        <h2>Project Invitation</h2>
        <p>You have been invited to join <strong>${projectName}</strong> as <strong>${role}</strong>.</p>
        <p>Click below to accept:</p>
        <p><a href="${inviteLink}">${inviteLink}</a></p>
      `,
    });
    return { sent: true };
  } catch (error: any) {
    const reason = error?.message || "Resend send failed";
    console.error("Invitation email send failed:", reason);
    return { sent: false, reason };
  }
}

export async function sendPasswordResetEmail(to: string, token: string, userName: string) {
  if (!resendApiKey) {
    const reason = "RESEND_API_KEY missing";
    console.warn(`${reason}; skipping password reset email send`);
    return { sent: false, reason };
  }

  const resend = new Resend(resendApiKey);
  const resetLink = `${appBaseUrl}/reset-password?token=${token}`;

  try {
    await resend.emails.send({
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
    const reason = error?.message || "Resend send failed";
    console.error("Password reset email send failed:", reason);
    return { sent: false, reason };
  }
}

