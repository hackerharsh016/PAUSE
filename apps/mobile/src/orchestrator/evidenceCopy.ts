/**
 * Deterministic client-side explanation copy for reason codes & outcomes.
 * Enforces SRS honesty rules:
 * - Risk scores are indicators (0–100), NEVER fraud probabilities.
 * - No fabricated receiver reputation, screen-share claims, or bank settlement claims.
 */

import type { RequestOutcome } from './paymentTypes';

export interface EvidenceCopy {
  title: string;
  detail: string;
}

const EVIDENCE_MAP: Record<string, EvidenceCopy> = {
  ACTIVE_CALL: {
    title: 'Active cellular call',
    detail: 'Android telecom state reported an active call. No phone number or audio is read.',
  },
  NEW_RECEIVER: {
    title: 'First request to this receiver in PAUSE',
    detail: 'This UPI ID does not appear in your local PAUSE request history.',
  },
  AMOUNT_ABOVE_BASELINE: {
    title: 'Higher than your typical PAUSE request',
    detail: 'Derived from your local PAUSE draft baseline, not your bank statement.',
  },
  RECENT_REMOTE_TOOL_USE: {
    title: 'Recent remote-access app usage',
    detail: 'Android Usage Access showed a known remote-support tool opened recently. PAUSE cannot confirm screen sharing.',
  },
  RECENT_REMOTE_TOOL_INSTALL: {
    title: 'Recently installed remote-access app',
    detail: 'A known remote-support package appeared as recently installed on this device.',
  },
  FREQUENT_COMM_SWITCHES: {
    title: 'Frequent switching with messaging/call apps',
    detail: 'Repeated foreground switches were observed before initiating this request.',
  },
  RECEIVER_ID_PASTED: {
    title: 'Receiver ID was pasted',
    detail: 'Detected via input edit burst; clipboard text itself is never read or uploaded.',
  },
  UNUSUAL_SESSION_TIME: {
    title: 'Unusual request hour',
    detail: 'Request started outside typical local daytime activity hours.',
  },
  HIGH_VELOCITY_24H: {
    title: 'Multiple recent requests (24 h)',
    detail: 'Derived from your local PAUSE request count over the past 24 hours.',
  },
  PRIOR_WARNING_DISMISSALS: {
    title: 'Previous warnings dismissed',
    detail: 'Local count of recent safety warnings dismissed without cancelling.',
  },
  PURPOSE_ADVANCE_FEE: {
    title: 'Self-reported advance-fee purpose',
    detail: 'You selected a category commonly linked to prize, refund, job, loan, or official-fee scams.',
  },
  PURPOSE_INVESTMENT: {
    title: 'Self-reported investment purpose',
    detail: 'Verify investment platforms independently through official regulators before paying.',
  },
  SOURCE_SHARED_LINK: {
    title: 'Entered from a shared link',
    detail: 'Requests received through messages or external links deserve extra receiver verification.',
  },
  LIMITED_CONTEXT: {
    title: 'Limited device context',
    detail: 'Some optional signals were unavailable or denied. Missing checks do NOT mean safe.',
  },
};

export function getEvidenceCopy(code: string): EvidenceCopy {
  return (
    EVIDENCE_MAP[code] ?? {
      title: code.replace(/_/g, ' '),
      detail: 'Recorded by the PAUSE risk policy engine.',
    }
  );
}

export function getOutcomeLabel(outcome: RequestOutcome): { label: string; tone: 'low' | 'medium' | 'high' | 'neutral' } {
  switch (outcome) {
    case 'PROVIDER_REPORTED_SUCCESS_UNVERIFIED':
      return { label: 'Provider reported success (unverified)', tone: 'low' };
    case 'DEMO_PREVIEW_COMPLETED':
      return { label: 'Demo preview only', tone: 'neutral' };
    case 'CANCELLED_BY_USER':
      return { label: 'Cancelled by you', tone: 'high' };
    case 'RETURNED_CANCELLED':
      return { label: 'Returned / cancelled', tone: 'medium' };
    case 'PRE_LAUNCH_REJECTED':
      return { label: 'Could not open app', tone: 'high' };
    case 'FAILED':
      return { label: 'Provider reported failure', tone: 'high' };
    case 'UNKNOWN':
      return { label: 'Outcome unknown', tone: 'medium' };
  }
}

export function maskVpaForHistory(vpa: string): string {
  const parts = vpa.split('@');
  if (parts.length !== 2) return '***';
  const [local, handle] = parts;
  if (local.length <= 2) return `${local[0] ?? '*'}*@${handle}`;
  return `${local.slice(0, 2)}***@${handle}`;
}
