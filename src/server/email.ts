import nodemailer from "nodemailer";
import { env } from "~/env.js";

// Create a transporter using the MAIL_SERVER environment variable
const transporter = nodemailer.createTransport({
  url: env.MAIL_SERVER,
  from: env.MAIL_FROM,
});

export interface InvitationEmailData {
  to: string;
  organizationName: string;
  inviterName: string | null;
  invitationToken: string;
}

export async function sendInvitationEmail(data: InvitationEmailData) {
  const { to, organizationName, inviterName, invitationToken } = data;

  const invitationUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/invitations/accept?token=${invitationToken}`;

  const subject = `You're invited to join ${organizationName}`;
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Organization Invitation</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">You're Invited!</h1>
      </div>

      <div style="background: #ffffff; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
        <p style="font-size: 18px; margin-bottom: 20px;">Hello,</p>

        <p style="margin-bottom: 20px;">
          ${inviterName ? `<strong>${inviterName}</strong> has invited you to join` : "You've been invited to join"}
          <strong>${organizationName}</strong> on Expensify.
        </p>

        <p style="margin-bottom: 30px;">
          Expensify helps organizations manage expense reimbursements with proper policy enforcement, approval workflows, and audit trails.
        </p>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${invitationUrl}"
             style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; padding: 15px 30px; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
            Accept Invitation
          </a>
        </div>

        <p style="font-size: 14px; color: #666; margin-bottom: 15px;">
          Or copy and paste this link into your browser:
        </p>
        <p style="font-size: 12px; color: #999; word-break: break-all; margin-bottom: 20px;">
          ${invitationUrl}
        </p>

        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

        <p style="font-size: 12px; color: #666; margin-bottom: 10px;">
          This invitation was sent to ${to}. If you weren't expecting this invitation, you can safely ignore this email.
        </p>

        <p style="font-size: 12px; color: #666;">
          This invitation will expire in 7 days for security reasons.
        </p>
      </div>
    </body>
    </html>
  `;

  const text = `
Hello,

${inviterName ? `${inviterName} has invited you to join` : "You've been invited to join"} ${organizationName} on Expensify.

Expensify helps organizations manage expense reimbursements with proper policy enforcement, approval workflows, and audit trails.

Accept your invitation: ${invitationUrl}

This invitation was sent to ${to}. If you weren't expecting this invitation, you can safely ignore this email.
This invitation will expire in 7 days for security reasons.
  `.trim();

  try {
    const info = await transporter.sendMail({
      from: env.MAIL_FROM,
      to,
      subject,
      text,
      html,
    });

    console.log("Invitation email sent:", info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("Failed to send invitation email:", error);
    throw new Error("Failed to send invitation email");
  }
}

export async function sendInvitationAcceptedEmail(data: {
  to: string;
  organizationName: string;
  newMemberName: string | null;
}) {
  const { to, organizationName, newMemberName } = data;

  const subject = `${newMemberName ?? "A new member"} has joined ${organizationName}`;
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Invitation Accepted</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px; font-weight: 600;">Invitation Accepted</h1>
      </div>

      <div style="background: #ffffff; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
        <p style="font-size: 18px; margin-bottom: 20px;">Hello,</p>

        <p style="margin-bottom: 20px;">
          <strong>${newMemberName ?? "A new member"}</strong> has accepted your invitation and joined
          <strong>${organizationName}</strong> on Expensify.
        </p>

        <p style="margin-bottom: 30px;">
          They can now submit expenses and participate in your organization's expense management workflow.
        </p>

        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

        <p style="font-size: 12px; color: #666;">
          This notification was sent to ${to} because you sent an invitation to this user.
        </p>
      </div>
    </body>
    </html>
  `;

  const text = `
Hello,

${newMemberName ?? "A new member"} has accepted your invitation and joined ${organizationName} on Expensify.

They can now submit expenses and participate in your organization's expense management workflow.

This notification was sent to ${to} because you sent an invitation to this user.
  `.trim();

  try {
    const info = await transporter.sendMail({
      from: env.MAIL_FROM,
      to,
      subject,
      text,
      html,
    });

    console.log("Invitation accepted email sent:", info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("Failed to send invitation accepted email:", error);
    throw new Error("Failed to send invitation accepted email");
  }
}
