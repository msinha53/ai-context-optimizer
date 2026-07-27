import { ILogger } from '../../models/ILogger';

/** Captures log output for assertion in tests. Thread-safe for sequential tests. */
export class MockLogger implements ILogger {
    readonly messages: Array<{ level: 'info' | 'warn' | 'error' | 'debug'; msg: string }> = [];

    info(msg: string):  void { this.messages.push({ level: 'info',  msg }); }
    warn(msg: string):  void { this.messages.push({ level: 'warn',  msg }); }
    error(msg: string): void { this.messages.push({ level: 'error', msg }); }
    debug(msg: string): void { this.messages.push({ level: 'debug', msg }); }

    /** Returns all messages at the given level. */
    getMessages(level: 'info' | 'warn' | 'error' | 'debug'): string[] {
        return this.messages.filter(m => m.level === level).map(m => m.msg);
    }

    /** Returns true when at least one message at any level contains the substring. */
    hasMessage(substring: string): boolean {
        return this.messages.some(m => m.msg.includes(substring));
    }

    /** Reset captured messages between tests. */
    clear(): void { this.messages.length = 0; }
}
