// The exact JSON body Resend's /emails endpoint accepts. Kept apart from the server-only fetch helper so a
// test can prove the attachment shape without network access.
export type EmailAttachment = { filename: string; content: string };

export type EmailRequest = {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  /** Resend takes base64 file contents. */
  attachments?: EmailAttachment[];
};

export function emailRequestBody({ from, to, subject, text, html, replyTo, attachments }: EmailRequest) {
  return {
    from,
    to: [to],
    subject,
    text,
    html,
    ...(replyTo ? { reply_to: replyTo } : {}),
    ...(attachments?.length ? { attachments } : {}),
  };
}
