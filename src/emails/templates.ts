/**
 * Email HTML templates — expand per notification type.
 */
export function baseLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
  <head><meta charset="utf-8" /><title>${title}</title></head>
  <body style="font-family:Segoe UI,Arial,sans-serif;background:#f6f7fb;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;">
      <h1 style="font-size:18px;margin:0 0 12px;">${title}</h1>
      ${bodyHtml}
      <p style="color:#888;font-size:12px;margin-top:24px;">Zentro Fleet · Do not reply to this email</p>
    </div>
  </body>
</html>`;
}

export function plainMessageTemplate(heading: string, message: string): string {
  return baseLayout(heading, `<p>${message}</p>`);
}
