// lib/email-templates.ts
// HTML email templates for CallFlow AI

export function render(template: string, data: any): string {
  switch (template) {
    case "invitation":
      return invitationTemplate(data);
    case "welcome":
      return welcomeTemplate(data);
    default:
      return `<p>Template "${template}" not found.</p>`;
  }
}

function invitationTemplate(data: {
  inviterName: string;
  inviterEmail: string;
  organizationName: string;
  organizationSlug: string;
  invitationUrl: string;
  roleName: string;
  expiresAt: string;
  appUrl: string;
}): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>You're invited to join ${data.organizationName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #2563eb; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; }
    .button { display: inline-block; background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 16px 0; }
    .details { background: white; padding: 16px; border-radius: 6px; margin: 16px 0; }
    .detail-row { display: flex; justify-content: space-between; margin: 8px 0; font-size: 14px; }
    .footer { margin-top: 20px; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>You're invited to ${data.organizationName}</h1>
    </div>
    <div class="content">
      <p>Hi there,</p>
      <p><strong>${data.inviterName}</strong> (${data.inviterEmail}) has invited you to join <strong>${data.organizationName}</strong> on CallFlow AI as a <strong>${data.roleName}</strong>.</p>
      <p>CallFlow AI is your all-in-one platform for CRM, AI voice calling, knowledge base, and workflow automation.</p>
      <a href="${data.invitationUrl}" class="button">Accept Invitation</a>
      <div class="details">
        <div class="detail-row"><span>Organization:</span> <strong>${data.organizationName}</strong></div>
        <div class="detail-row"><span>Role:</span> ${data.roleName}</div>
        <div class="detail-row"><span>Expires:</span> ${data.expiresAt}</div>
        <div class="detail-row"><span>Invited by:</span> ${data.inviterName}</div>
      </div>
      <p>If you didn't expect this invitation, you can safely ignore this email.</p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} CallFlow AI. All rights reserved.</p>
      <p>This invitation was sent to ${data.inviterEmail ? "a team member" : "you"}.</p>
    </div>
  </div>
</body>
</html>
`;
}

function welcomeTemplate(data: {
  ownerName: string;
  organizationName: string;
  organizationSlug: string;
  appUrl: string;
}): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to CallFlow AI</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #2563eb; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; }
    .button { display: inline-block; background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 16px 0; }
    .details { background: white; padding: 16px; border-radius: 6px; margin: 16px 0; }
    .detail-row { display: flex; justify-content: space-between; margin: 8px 0; font-size: 14px; }
    .footer { margin-top: 20px; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Welcome to CallFlow AI!</h1>
    </div>
    <div class="content">
      <p>Hi ${data.ownerName},</p>
      <p>Your organization <strong>${data.organizationName}</strong> is now set up on CallFlow AI. You're ready to start managing your customers, leads, deals, and AI voice calls.</p>
      <a href="${data.appUrl}" class="button">Get Started</a>
      <div class="details">
        <div class="detail-row"><span>Organization:</span> <strong>${data.organizationName}</strong></div>
        <div class="detail-row"><span>Slug:</span> ${data.organizationSlug}</div>
        <div class="detail-row"><span>Your role:</span> Organization Owner</div>
      </div>
      <p>Need help? Visit our documentation or contact support.</p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} CallFlow AI. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
`;
}
