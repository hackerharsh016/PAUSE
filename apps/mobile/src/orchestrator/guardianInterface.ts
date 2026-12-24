/**
 * Typed Guardian service interface handed off to Task 08.
 *
 * Task 07 NEVER fakes guardian delivery or displays "Alert sent" without a real backend.
 * Guardian advice is always advisory — a guardian can NEVER authorise funds.
 */

export type GuardianAlertStatus =
  | 'SERVICE_UNAVAILABLE'
  | 'NOT_CONFIGURED'
  | 'PENDING'
  | 'SENT'
  | 'ADVISED_STOP'
  | 'ADVISED_CAUTION'
  | 'TIMEOUT_NO_RESPONSE';

export interface GuardianAlertSnapshot {
  available: boolean;
  alertId: string | null;
  status: GuardianAlertStatus;
  guardianLabel: string | null;
  message: string;
  updatedAtIso: string;
}

export interface GuardianServiceInterface {
  requestAdvisoryAlert(params: {
    draftId: string;
    revision: number;
    draftHash: string;
    assessmentId: string;
    isOfflineAssessment: boolean;
  }): Promise<GuardianAlertSnapshot>;
  getAlertStatus(alertId: string): Promise<GuardianAlertSnapshot>;
}

/** Honest Task 07 default until Task 08 implements real cloud guardian dispatch. */
export const unavailableGuardianService: GuardianServiceInterface = {
  async requestAdvisoryAlert({ isOfflineAssessment }) {
    return {
      available: false,
      alertId: null,
      status: 'SERVICE_UNAVAILABLE',
      guardianLabel: null,
      message: isOfflineAssessment
        ? 'Offline assessments cannot send server guardian alerts. Verify independently before paying.'
        : 'Guardian alert delivery is scheduled for Task 08 and is not active yet. No notification was sent.',
      updatedAtIso: new Date().toISOString(),
    };
  },
  async getAlertStatus() {
    return {
      available: false,
      alertId: null,
      status: 'SERVICE_UNAVAILABLE',
      guardianLabel: null,
      message: 'Guardian cloud status is unavailable until Task 08.',
      updatedAtIso: new Date().toISOString(),
    };
  },
};
