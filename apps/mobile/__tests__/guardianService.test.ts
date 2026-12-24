import {
  DEFAULT_GUARDIAN_POLICY,
  guardianService,
  maskContactHint,
  sanitizeNoteLocal,
  useGuardianStore,
} from '../src/services/guardianService';

describe('Guardian advisory network service (Task 08)', () => {
  beforeEach(() => {
    useGuardianStore.setState({
      connectedToBackend: false,
      pushPermissionStatus: 'not_configured',
      relationships: [],
      policy: DEFAULT_GUARDIAN_POLICY,
      alerts: {},
      inbox: [],
      lastResponse: null,
    });
  });

  test('defaults to opt-in disabled and honestly reports unavailable when unconfigured or offline', async () => {
    expect(DEFAULT_GUARDIAN_POLICY.enabled).toBe(false);
    expect(DEFAULT_GUARDIAN_POLICY.timeoutSeconds).toBe(300);

    const offline = await guardianService.requestAdvisoryAlert({
      draftId: 'd-1',
      revision: 1,
      draftHash: 'a'.repeat(64),
      assessmentId: 'local-offline-d-1-r1',
      isOfflineAssessment: true,
    });
    expect(offline.available).toBe(false);
    expect(offline.status).toBe('SERVICE_UNAVAILABLE');

    const uncfg = await guardianService.requestAdvisoryAlert({
      draftId: 'd-1',
      revision: 1,
      draftHash: 'a'.repeat(64),
      assessmentId: 'srv-1',
      isOfflineAssessment: false,
    });
    expect(uncfg.available).toBe(false);
  });

  test('masks contact hints and sanitizes links/VPAs from advisory notes', () => {
    expect(maskContactHint('+919876543210')).toBe('+91 ••••••3210');
    expect(maskContactHint('parent.name@example.com')).toBe('pa***@example.com');
    expect(sanitizeNoteLocal('Check https://phish.test or send a@okaxis')).toBe(
      'Check [link removed] or send [id removed]',
    );
  });

  test('deduplicates inbox items and enforces single advisory response per alert', () => {
    const store = useGuardianStore.getState();
    store.addInboxItemDedup({
      id: 'n-1',
      category: 'guardian',
      title: 'Safety alert',
      subtitle: 'Open PAUSE',
      alertId: 'al-1',
      expired: false,
      read: false,
      createdAt: '2026-12-24T10:00:00Z',
    });
    store.addInboxItemDedup({
      id: 'n-1',
      category: 'guardian',
      title: 'Duplicate',
      subtitle: 'Should be ignored',
      alertId: 'al-1',
      expired: false,
      read: false,
      createdAt: '2026-12-24T10:01:00Z',
    });
    expect(useGuardianStore.getState().inbox).toHaveLength(1);

    store.upsertAlert({
      alertId: 'al-1',
      assessmentId: 'as-1',
      relationshipId: 'rel-1',
      senderLabel: 'Rohan',
      draftRevision: 1,
      deliveryStatus: 'RECEIPT_ACCEPTED',
      amountPaise: 8000000,
      maskedReceiver: 'ro***@okaxis',
      reasonCodes: ['ACTIVE_CALL'],
      expiresAt: '2099-01-01T00:00:00Z',
      advice: null,
      adviceNote: null,
    });

    store.recordAdvisoryResponseLocal({
      alertId: 'al-1',
      advice: 'RECOMMEND_CANCEL',
      note: 'Hang up and verify https://x.y',
    });
    // Second call must NOT overwrite first advisory response
    store.recordAdvisoryResponseLocal({
      alertId: 'al-1',
      advice: 'LOOKS_OKAY_AFTER_VERIFICATION',
      note: 'Changed mind',
    });

    const alert = useGuardianStore.getState().alerts['al-1'];
    expect(alert.advice).toBe('RECOMMEND_CANCEL');
    expect(alert.adviceNote).toBe('Hang up and verify [link removed]');
    expect(alert.deliveryStatus).toBe('DEVICE_ACKNOWLEDGED');
  });
});
