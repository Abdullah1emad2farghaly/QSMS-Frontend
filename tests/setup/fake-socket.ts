/*
 * A fake `socket.io-client` (mocked for every test in vitest.setup.ts): no
 * network. Each `io()` call makes a FakeSocket that a test drives as the
 * server would (connect, `connection:ready`, `notification:new`, errors).
 */

type Listener = (...args: unknown[]) => void;

export class FakeSocket {
  readonly listeners = new Map<string, Listener[]>();
  connected = false;
  disconnected = false;
  connectCalls = 0;

  readonly url: string;
  readonly options: {
    path?: string;
    transports?: string[];
    auth?: (send: (data: { token: string }) => void) => void;
  };

  constructor(url: string, options: FakeSocket['options']) {
    this.url = url;
    this.options = options;
  }

  on(event: string, listener: Listener): this {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    return this;
  }

  removeAllListeners(): this {
    this.listeners.clear();
    return this;
  }

  connect(): this {
    this.connectCalls += 1;
    this.disconnected = false;
    return this;
  }

  disconnect(): this {
    this.connected = false;
    this.disconnected = true;
    return this;
  }

  /** The token the client would send in the handshake (`auth.token`). */
  handshakeToken(): Promise<string> {
    return new Promise((resolve) => this.options.auth?.((data) => resolve(data.token)));
  }

  /** The server says something: runs the client's listeners for `event`. */
  serverEmit(event: string, ...args: unknown[]): void {
    for (const listener of this.listeners.get(event) ?? []) listener(...args);
  }

  /** The server accepts the connection: `connect`, then `connection:ready`. */
  serverAccept(): void {
    this.connected = true;
    this.serverEmit('connect');
    this.serverEmit('connection:ready', { serverTime: '2026-12-03T07:30:00.000Z' });
  }
}

export const sockets: FakeSocket[] = [];

export function io(url: string, options: FakeSocket['options']): FakeSocket {
  const socket = new FakeSocket(url, options);
  sockets.push(socket);
  return socket;
}

/** The latest socket the app opened, if any. */
export const latestSocket = (): FakeSocket | undefined => sockets.at(-1);

export function resetSockets(): void {
  sockets.length = 0;
}
