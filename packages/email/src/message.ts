import { type Many, many } from '@seedcompany/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Address, SendMailOptions } from 'nodemailer';
import {
  type FunctionComponent as Component,
  createElement,
  type ReactElement as Element,
  isValidElement,
} from 'react';
import type { HasRequiredKeys, ReadonlyDeep } from 'type-fest';

export type MessageHeaders = ReadonlyDeep<SendMailOptions>;

type AddressInput = MessageHeaders['to'] & {};

// nodemailer 10 accepts arbitrarily nested address lists.
const flattenAddresses = (
  input: AddressInput,
): ReadonlyArray<string | ReadonlyDeep<Address>> =>
  Array.isArray(input)
    ? (input as readonly AddressInput[]).flatMap(flattenAddresses)
    : [input as string | ReadonlyDeep<Address>];

/**
 * Format an address for display, e.g. in logs:
 * `Jane Doe <jane@example.com>`, or `Team: a@example.com, b@example.com;` for a group.
 * @internal
 */
export const formatAddress = (addr: string | ReadonlyDeep<Address>): string => {
  if (typeof addr === 'string') {
    return addr;
  }
  // Quote a name that would be misread once addresses are joined into a list.
  const name =
    addr.name && /[",;:<>@()]/.test(addr.name)
      ? JSON.stringify(addr.name)
      : addr.name;
  if (addr.group) {
    const members = addr.group.map(formatAddress).filter(Boolean).join(', ');
    return name ? `${name}: ${members};` : members;
  }
  if (name && addr.address) {
    return `${name} <${addr.address}>`;
  }
  return addr.address ?? name ?? '';
};

export const asyncScope = Symbol('asyncScope');
type WithAsyncScope = ReturnType<typeof AsyncLocalStorage.snapshot>;

export class EmailMessage<Props = undefined> {
  /** @internal */
  [asyncScope]: WithAsyncScope;

  /** @internal */
  constructor(
    readonly body:
      | (Props extends object ? Element<Props, Component<Props>> : never)
      | (Props extends undefined ? undefined : never),
    readonly headers: MessageHeaders,
    scope?: WithAsyncScope,
  ) {
    this[asyncScope] = scope ?? AsyncLocalStorage.snapshot();
  }

  static from<P extends object>(body: Body<P>): EmailMessage<P>;
  static from<P extends object>(
    to: Many<string>,
    body: Body<P>,
  ): EmailMessage<P>;
  static from<P extends object>(
    // eslint-disable-next-line @typescript-eslint/unified-signatures -- I want the specific param name
    headers: MessageHeaders,
    body: Body<P>,
  ): EmailMessage<P>;
  static from(headers: MessageHeaders): EmailMessage;
  static from(
    headersOrBody: Many<string> | MessageHeaders | Body<any>,
    bodyMaybe?: Body<any>,
  ): EmailMessage {
    const firstArgIsBody =
      isValidElement(headersOrBody) ||
      typeof headersOrBody === 'function' ||
      (Array.isArray(headersOrBody) && typeof headersOrBody[0] === 'function');
    const body =
      bodyMaybe ?? (firstArgIsBody ? (headersOrBody as Body<any>) : undefined);
    const headersRaw = firstArgIsBody
      ? undefined
      : (headersOrBody as Many<string> | MessageHeaders);
    const headers =
      typeof headersRaw === 'string' || Array.isArray(headersRaw)
        ? { to: headersRaw }
        : ((headersRaw ?? {}) as MessageHeaders);

    return new EmailMessage(body ? bodyToElement(body) : undefined, headers);
  }

  get templateName() {
    return this.body?.type.displayName ?? this.body?.type.name;
  }

  get primaryRecipients(): ReadonlyArray<string | ReadonlyDeep<Address>> {
    const best = this.headers.to ?? this.headers.cc ?? this.headers.bcc;
    return best ? flattenAddresses(best) : [];
  }

  withHeaders(headers: MessageHeaders) {
    return new EmailMessage(
      this.body,
      {
        ...this.headers,
        ...headers,
      },
      this[asyncScope],
    );
  }

  withBody<PP extends object>(body: Body<PP>) {
    return EmailMessage.from<PP>(this.headers, body);
  }
}

export class SendableEmailMessage<
  Props = undefined,
> extends EmailMessage<Props> {
  /** @internal */
  constructor(
    private readonly sender: {
      send: (msg: EmailMessage<any>) => Promise<void>;
    },
    msg: EmailMessage<Props>,
  ) {
    super(msg.body, msg.headers, msg[asyncScope]);
  }

  withHeaders(headers: MessageHeaders) {
    return new SendableEmailMessage(this.sender, super.withHeaders(headers));
  }

  withBody<PP extends object>(body: Body<PP>): SendableEmailMessage<PP>;
  withBody(body: undefined): SendableEmailMessage;
  withBody<PP extends object>(body?: Body<PP>) {
    return new SendableEmailMessage<any>(
      this.sender,
      body
        ? EmailMessage.from(this.headers, body)
        : EmailMessage.from(this.headers),
    );
  }

  async send() {
    await this.sender.send(this);
  }
}

export type Body<P extends object = object> =
  | Element<P, Component<P>>
  | ComponentWithProps<P>;

export type ComponentWithProps<Props extends object> = Props extends Record<
  any,
  never
>
  ? Component<Props> | [component: Component<Props>]
  : HasRequiredKeys<Props> extends true
  ? [component: Component<Props>, props: Props]
  : Component<Props> | [component: Component<Props>, props?: Props];

function bodyToElement<P extends object>(
  body: Body<P>,
): Element<P, Component<P>> {
  if (isValidElement(body)) {
    if (typeof body.type !== 'function') {
      throw new Error(
        'Body must be a React element of a user defined component, not intrinsic elements',
      );
    }
    return body as Element<P, Component<P>>;
  }
  const [comp, props] = many(body) as [Component<P>, P?];
  return createElement(comp, props ?? ({} as unknown as P));
}
