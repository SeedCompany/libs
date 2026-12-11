import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { EmailModule } from './email.module.js';
import { MailerService } from './mailer.service.js';
import { Transporter } from './transporter.js';

class UnusedTransporter extends Transporter {
  sendMail(): Promise<unknown> {
    throw new Error('Sending is off; nothing should be sent');
  }
}

describe('when sending is off', () => {
  let mailer: MailerService;

  beforeAll(async () => {
    const app = await Test.createTestingModule({
      imports: [
        EmailModule.register({
          transporter: { useValue: new UnusedTransporter() },
          send: false,
        }),
      ],
    }).compile();
    await app.init();
    mailer = app.get(MailerService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs every kind of recipient readably', async () => {
    const debug = vi
      .spyOn(Logger.prototype, 'debug')
      .mockImplementation(() => undefined);

    await mailer
      .compose({
        to: [
          'plain@example.com',
          { name: 'Jane Doe', address: 'jane@example.com' },
          [{ address: 'nested@example.com' }],
          { name: 'Doe, John', address: 'john@example.com' },
          {
            name: 'Team',
            group: [{ address: 'a@example.com' }, { address: 'b@example.com' }],
          },
        ],
      })
      .send();

    expect(debug).toHaveBeenCalledWith(
      'Would have sent some email if enabled to plain@example.com, ' +
        'Jane Doe <jane@example.com>, nested@example.com, ' +
        '"Doe, John" <john@example.com>, Team: a@example.com, b@example.com;',
    );
  });
});
