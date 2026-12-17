import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { escapeHtml } from './escape-html';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter?: nodemailer.Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    this.from =
      config.get<string>('MAIL_FROM') ?? 'Campus Events <no-reply@campus.edu>';

    const host = config.get<string>('SMTP_HOST');
    if (!host) return; // email is optional: without SMTP settings it is skipped

    const port = Number(config.get<string>('SMTP_PORT') ?? 587);
    const user = config.get<string>('SMTP_USER');
    const pass = config.get<string>('SMTP_PASS');

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  /** Tells an organizer that someone else (an admin) changed their event. */
  async sendEventUpdated(to: string, eventTitle: string): Promise<void> {
    if (!this.transporter) {
      this.logger.warn('SMTP_HOST is not set, so the email was not sent');
      return;
    }

    // Only the event title and a short message. No tokens or personal details.
    const safeTitle = eventTitle.replace(/[\r\n]+/g, ' ');

    await this.transporter.sendMail({
      from: this.from,
      to,
      subject: `Your event "${safeTitle}" was updated`,
      text: `An administrator updated your event "${safeTitle}".`,
      html: `<p>An administrator updated your event <strong>${escapeHtml(safeTitle)}</strong>.</p>`,
    });
  }
}
