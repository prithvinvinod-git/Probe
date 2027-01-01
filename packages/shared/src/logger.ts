import { redactValue } from './redaction.js';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface Logger {
  debug(message: string, data?: unknown): void;
  info(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
  child(scope: string): Logger;
}

export function createLogger(scope = 'probe', sink: (line: string) => void = (l) => console.error(l)): Logger {
  const emit = (level: LogLevel, message: string, data?: unknown) => {
    const entry: Record<string, unknown> = {
      ts: new Date().toISOString(),
      level,
      scope,
      msg: message,
    };
    if (data !== undefined) {
      entry.data = redactValue(data).value;
    }
    sink(JSON.stringify(entry));
  };
  return {
    debug: (m, d) => emit('debug', m, d),
    info: (m, d) => emit('info', m, d),
    warn: (m, d) => emit('warn', m, d),
    error: (m, d) => emit('error', m, d),
    child: (childScope) => createLogger(`${scope}:${childScope}`, sink),
  };
}
