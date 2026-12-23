import { formatAmountInputDisplay, formatPaiseInrDisplay } from '../src/lib/formatInr';
import { applyKeypadKey, usePaymentDraftStore } from '../src/stores/paymentDraftStore';

describe('formatInr (integer-paise Indian grouping)', () => {
  test('formats rupees and paise accurately', () => {
    expect(formatPaiseInrDisplay(0)).toBe('₹0');
    expect(formatPaiseInrDisplay(50000)).toBe('₹500');
    expect(formatPaiseInrDisplay(50025)).toBe('₹500.25');
    expect(formatPaiseInrDisplay(2500000)).toBe('₹25,000');
    expect(formatPaiseInrDisplay(10000000)).toBe('₹1,00,000');
    expect(formatAmountInputDisplay('100000.5')).toBe('₹1,00,000.5');
    expect(formatAmountInputDisplay('')).toBe('₹0');
  });
});

describe('applyKeypadKey', () => {
  test('enforces <= 2 decimals, single dot, backspace, and overflow bound', () => {
    expect(applyKeypadKey('', '5')).toBe('5');
    expect(applyKeypadKey('0', '5')).toBe('5');
    expect(applyKeypadKey('', '.')).toBe('0.');
    expect(applyKeypadKey('12.3', '.')).toBe('12.3');
    expect(applyKeypadKey('12.34', '5')).toBe('12.34');
    expect(applyKeypadKey('12.3', 'BACKSPACE')).toBe('12.');
    expect(applyKeypadKey('99999999', '9')).toBe('99999999');
  });
});

describe('usePaymentDraftStore revision & single-flight freeze', () => {
  beforeEach(() => {
    usePaymentDraftStore.getState().resetDraft();
  });

  test('increments revision on receiver/amount/provider edits and prevents double freeze', () => {
    const store = usePaymentDraftStore;
    const rev0 = store.getState().revision;

    store.getState().setReceiver({
      vpa: 'demo@example',
      displayName: 'Demo',
      source: 'upi_id',
      verificationStatus: 'unverified_syntax',
      inPauseHistory: false,
    });
    expect(store.getState().revision).toBe(rev0 + 1);

    store.getState().appendKeypadKey('5');
    store.getState().appendKeypadKey('0');
    store.getState().appendKeypadKey('0');
    expect(store.getState().amountPaise).toBe(50000);

    // No provider selected -> freeze blocked
    expect(store.getState().freezeForAssessment()).toBeNull();

    const revBeforeProvider = store.getState().revision;
    store.getState().setProvider({
      packageName: 'demo.pause.external.gpay',
      label: 'Demo handoff',
      isDemoAdapter: true,
    });
    expect(store.getState().revision).toBe(revBeforeProvider + 1);

    // Rapid double tap -> first succeeds, second returns null while freezing
    const snap1 = store.getState().freezeForAssessment();
    const snap2 = store.getState().freezeForAssessment();
    expect(snap1).not.toBeNull();
    expect(snap2).toBeNull();
    expect(snap1?.amountPaise).toBe(50000);

    store.getState().releaseFreeze();
  });

  test('locks fixed signed amount from keypad mutation', () => {
    const store = usePaymentDraftStore;
    store.getState().setReceiver(
      {
        vpa: 'merchant@example',
        displayName: 'Merchant',
        source: 'qr',
        verificationStatus: 'qr_unverified_pn',
        inPauseHistory: false,
      },
      {
        originalUri: 'upi://pay?pa=merchant%40example&am=250.00&cu=INR&sign=XYZ',
        fixedAmountPaise: 25000,
        fixedAmountRaw: '250.00',
        isSignedMerchant: true,
      },
    );
    expect(store.getState().isFixedAmount).toBe(true);
    store.getState().appendKeypadKey('9');
    store.getState().setAmountRaw('999');
    expect(store.getState().amountPaise).toBe(25000);
    expect(store.getState().originalUri).toContain('sign=XYZ');
  });
});
