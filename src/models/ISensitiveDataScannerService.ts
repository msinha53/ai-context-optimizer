import { SensitiveMatch } from './SensitiveMatch';

export interface ISensitiveDataScannerService {
    /** Scan text and return all detected sensitive data matches. */
    scan(text: string): SensitiveMatch[];
    /** Return a copy of text with all matched values replaced by their maskedValue. */
    mask(text: string, matches: SensitiveMatch[]): string;
}
