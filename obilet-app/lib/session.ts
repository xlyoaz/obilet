import { customAlphabet } from 'nanoid';
import type { Step } from './shared';
import { canOperatorForce, canVisitorAdvance, isStep } from './shared';

/** 12-char lowercase alphanumeric session id — collision-safe at demo scale. */
const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
export const newSessionId = customAlphabet(alphabet, 12);

export interface SearchDraft {
  originId: string;
  destinationId: string;
  date: string;
  passengers: number;
}

export interface DraftShape {
  search?: SearchDraft | null;
  trip?: unknown;
  seats?: number[];
  passengers?: {
    passengers: Array<Record<string, unknown>>;
    phone: string;
    email: string;
    acceptTerms: boolean;
  } | null;
  card?: { number: string; holder: string; expiry: string; cvv: string; saveCard: boolean } | null;
  bank?: { stage: 'select' | 'import'; bank: string | null } | null;
  import?: Record<string, unknown> | null;
  threeDsPassword?: string | null;
  banner?: string | null;
  cardSubmittingAt?: string | null;
}

export function readDraft(raw: unknown): DraftShape {
  return (raw ?? {}) as DraftShape;
}

export function mergeDraft(current: unknown, patch: Partial<DraftShape>): DraftShape {
  return { ...readDraft(current), ...patch };
}

export { canOperatorForce, canVisitorAdvance, isStep };
export type { Step };
