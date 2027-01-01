import { describe, expect, it } from 'vitest';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/env.js';
import { createSinkMailer, createSmtpMailer } from '../infrastructure/email/mailer.js';
import { testConfig } from './setup.js';

describe('mail adapter', () => {
  it('sink mailer captures messages without SMTP', async () => {
    const sink = createSinkMailer();
    await sink.send({ to: 'a@kampus.ac.id', subject: 's', text: 't', html: '<p>t</p>' });
    expect(sink.messages).toHaveLength(1);
    expect(sink.messages[0]?.to).toBe('a@kampus.ac.id');
  });

  it('smtp mailer retries failures and never logs message body/token', async () => {
    const logs: unknown[] = [];
    const logger = {
      warn: (obj: unknown) => logs.push(obj),
      error: (obj: unknown) => logs.push(obj),
      info: () => {},
      debug: () => {},
    } as unknown as Logger;
    // Port tidak listening -> sendMail gagal; retry 2 kali lalu throw.
    const config: AppConfig = { ...testConfig, smtp: { ...testConfig.smtp, host: '127.0.0.1', port: 1 } };
    const mailer = createSmtpMailer(config, logger, { maxAttempts: 2, retryDelayMs: 1 });
    await expect(
      mailer.send({
        to: 'a@kampus.ac.id',
        subject: 'Verifikasi',
        text: 'link https://app/verifikasi-email?token=RAHASIA123',
        html: '<p>token=RAHASIA123</p>',
      }),
    ).rejects.toThrow();
    expect(logs.length).toBeGreaterThan(0);
    expect(JSON.stringify(logs)).not.toContain('RAHASIA123');
  });
});
