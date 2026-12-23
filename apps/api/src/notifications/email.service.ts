import { Inject, Injectable, Logger } from "@nestjs/common";
import { ENV, type Env } from "../config/env";

export type OutgoingEmail = { to: string; subject: string; html: string; text: string; replyTo?: string };

/** Port for transactional email. Domain code depends on this, not on a provider. */
@Injectable()
export class EmailService {
  private readonly logger = new Logger("Email");

  constructor(@Inject(ENV) private readonly env: Env) {}

  async send(mail: OutgoingEmail): Promise<void> {
    switch (this.env.EMAIL_DRIVER) {
      case "none":
        return;
      case "console":
        this.logger.log(`[email:console] to=${mail.to} subject="${mail.subject}"\n${mail.text}`);
        return;
      case "brevo":
        await this.sendBrevo(mail);
        return;
    }
  }

  private async sendBrevo(mail: OutgoingEmail): Promise<void> {
    // The From address is fixed server-side; customer input is only ever used for Reply-To.
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": this.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: this.env.EMAIL_FROM, name: "Albayan Website" },
        to: [{ email: mail.to }],
        subject: mail.subject,
        htmlContent: mail.html,
        textContent: mail.text,
        ...(mail.replyTo ? { replyTo: { email: mail.replyTo } } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Brevo responded ${res.status}`);
  }
}
