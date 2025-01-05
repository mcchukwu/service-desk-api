import { Injectable, LoggerService } from '@nestjs/common';

type Level = 'log' | 'error' | 'warn' | 'debug' | 'verbose';

const withoutColours = (value: string) =>
  value.replace(/\u001b\[[0-9;]*m/g, '');

@Injectable()
export class JsonLogger implements LoggerService {
  log(message: unknown, ...params: unknown[]) {
    this.write('log', message, params);
  }

  error(message: unknown, ...params: unknown[]) {
    this.write('error', message, params);
  }

  warn(message: unknown, ...params: unknown[]) {
    this.write('warn', message, params);
  }

  debug(message: unknown, ...params: unknown[]) {
    this.write('debug', message, params);
  }

  verbose(message: unknown, ...params: unknown[]) {
    this.write('verbose', message, params);
  }

  private write(level: Level, message: unknown, params: unknown[]) {
    const strings = params.filter(
      (value): value is string => typeof value === 'string',
    );
    const context =
      strings.length > 0 ? strings[strings.length - 1] : undefined;
    const stack =
      level === 'error' && strings.length > 1 ? strings[0] : undefined;

    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
    };

    if (context) {
      entry.context = withoutColours(context);
    }
    if (typeof message === 'object' && message !== null) {
      Object.assign(entry, message);
    } else {
      entry.message = withoutColours(String(message));
    }
    if (stack) {
      entry.stack = withoutColours(stack);
    }

    const line = `${JSON.stringify(entry)}\n`;

    if (level === 'error' || level === 'warn') {
      process.stderr.write(line);
    } else {
      process.stdout.write(line);
    }
  }
}
