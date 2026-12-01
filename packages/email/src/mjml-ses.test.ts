import {
  SendEmailCommand,
  type SendEmailCommandOutput,
  SESv2Client,
} from '@aws-sdk/client-sesv2';
import { Test } from '@nestjs/testing';
import type { SendMailOptions } from 'nodemailer';
import { createElement } from 'react';
import { firstValueFrom, Subject, take } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { EmailModule } from './email.module.js';
import { MailerService } from './mailer.service.js';
import {
  Body,
  Button,
  Column,
  Head,
  Mjml,
  Section,
  Text,
  Title,
} from './templates/mjml.js';
import { Transporter } from './transporter.js';

const MjmlTemplate = () =>
  createElement(
    Mjml,
    null,
    createElement(Head, null, createElement(Title, null, 'Weekly digest')),
    createElement(
      Body,
      null,
      createElement(
        Section,
        null,
        createElement(
          Column,
          null,
          createElement(Text, null, 'Hello from MJML'),
          createElement(
            Button,
            { href: 'https://example.com/report' },
            'Open the report',
          ),
        ),
      ),
    ),
  );

class CapturingTransporter extends Transporter {
  transport = new Subject<SendMailOptions>();

  sendMail(msg: SendMailOptions): Promise<unknown> {
    this.transport.next(msg);
    return Promise.resolve(undefined);
  }
}

describe('MJML templates', () => {
  let mailer: MailerService;
  let transporter: CapturingTransporter;

  beforeAll(async () => {
    transporter = new CapturingTransporter();
    const app = await Test.createTestingModule({
      imports: [
        EmailModule.register({
          transporter: { useValue: transporter },
          send: true,
        }),
      ],
    }).compile();
    await app.init();
    mailer = app.get(MailerService);
  });

  it('converts MJML to email HTML and plain text', async () => {
    const sent = firstValueFrom(transporter.transport.pipe(take(1)));
    await mailer.compose(createElement(MjmlTemplate)).send();
    const { html, text } = await sent;

    expect(typeof html).toBe('string');
    const htmlStr = html as string;
    expect(htmlStr).toContain('Hello from MJML');
    expect(htmlStr).toContain('href="https://example.com/report"');
    expect(htmlStr).toMatch(/<html/i);
    // Every MJML tag was compiled away
    expect(htmlStr).not.toMatch(/<\/?mj(ml|-)/);

    expect(typeof text).toBe('string');
    expect(text).toContain('Hello from MJML');
    expect(text).toContain('Open the report');
    expect(text).not.toMatch(/<[a-z]/i);
  });
});

describe('SES transport', () => {
  const ses = new SESv2Client({
    region: 'us-east-1',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  });
  let mailer: MailerService;

  beforeAll(async () => {
    const app = await Test.createTestingModule({
      imports: [
        EmailModule.register({
          ses,
          send: true,
          defaultHeaders: { from: 'sender@example.com' },
        }),
      ],
    }).compile();
    await app.init();
    mailer = app.get(MailerService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends one raw MIME message through SendEmailCommand', async () => {
    const output: SendEmailCommandOutput = {
      MessageId: 'test-message-id',
      $metadata: {},
    };
    // `send` is overloaded; the stub only needs to satisfy SendEmailCommand.
    const send = vi.spyOn(ses, 'send').mockResolvedValue(output as never);

    await mailer
      .compose(
        { to: 'recipient@example.com', subject: 'Subject line' },
        createElement(MjmlTemplate),
      )
      .send();

    expect(send).toHaveBeenCalledTimes(1);
    const command = send.mock.calls[0]![0];
    expect(command).toBeInstanceOf(SendEmailCommand);

    const raw = (command as SendEmailCommand).input.Content?.Raw?.Data;
    expect(raw).toBeDefined();
    const mime = Buffer.from(raw!).toString('utf8');
    expect(mime).toMatch(/^Subject: Subject line$/m);
    expect(mime).toMatch(/^To: recipient@example\.com$/m);
    expect(mime).toMatch(/^From: sender@example\.com$/m);
    expect(mime).toMatch(/multipart\/alternative/);
    expect(mime).toMatch(/text\/plain/);
    expect(mime).toMatch(/text\/html/);
    expect(mime).toContain('Hello from MJML');
  });

  it('surfaces SES failures to the caller', async () => {
    vi.spyOn(ses, 'send').mockRejectedValue(new Error('Throttling'));

    await expect(
      mailer
        .compose({ to: 'recipient@example.com', subject: 'Will fail' })
        .send(),
    ).rejects.toThrow('Throttling');
  });
});
