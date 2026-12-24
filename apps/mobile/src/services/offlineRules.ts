/**
 * Offline deterministic rules evaluator (Task 06).
 *
 * Shares the EXACT same `packages/risk-config/risk_policy_v1.json` as Python.
 * Guarantees:
 * - Labels mode strictly `OFFLINE_RULES` (or `INCOMPLETE` when core data invalid/context limited).
 * - NEVER fakes an ML score.
 * - Local assessment IDs prefixed `local-` (never sent as server assessment IDs for guardian alerts).
 */

import riskPolicy from '../../../../packages/risk-config/risk_policy_v1.json';
import type {
  CoverageLevel,
  EvidenceItem,
  InterventionAction,
  RiskAssessResponse,
  RiskFeatures,
  RiskLevel,
} from '../../../../packages/contracts/src/api';

export interface OfflineRuleResult {
  ruleScore: number;
  floorScore: number;
  triggeredCodes: string[];
  evidence: EvidenceItem[];
  unavailableChecks: string[];
  applicableCount: number;
  availableCount: number;
  coverage: CoverageLevel;
}

function isTrue(v: unknown): boolean {
  return v === true || v === 1;
}

function numVal(v: unknown): number | null {
  if (v === null || v === undefined || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function evaluateRulesOffline(
  features: Record<string, unknown>,
  observedAtIso = new Date().toISOString(),
  policy: typeof riskPolicy = riskPolicy,
): OfflineRuleResult {
  const cfg = policy.rules;
  const covCfg = policy.coverage;

  let points = 0;
  const triggeredCodes: string[] = [];
  const evidence: EvidenceItem[] = [];

  const addEv = (
    code: string,
    type: 'OBSERVED' | 'DERIVED' | 'UNAVAILABLE',
    value: string | number | boolean | null,
    source: string,
  ) => {
    triggeredCodes.push(code);
    evidence.push({ code, type, value, source, observed_at: observedAtIso });
  };

  const activeCall = isTrue(features.active_call);
  const isNew = isTrue(features.is_new_receiver);
  const ratio = numVal(features.amount_to_baseline_ratio);
  const remoteUse = isTrue(features.recent_remote_app_usage);
  const remoteInstall = isTrue(features.recent_remote_app_install);
  const switches = numVal(features.communication_app_switch_count);
  const pasted = isTrue(features.receiver_id_pasted);
  const unusualTime = isTrue(features.unusual_session_time);
  const velocity = numVal(features.payment_velocity_24h);
  const dismissals = numVal(features.previous_warning_dismissals);
  const purpose = String(features.payment_purpose || 'unknown');
  const source = String(features.payment_source || 'unknown');

  if (activeCall) {
    points += cfg.active_call_points;
    addEv('ACTIVE_CALL', 'OBSERVED', true, 'offline_snapshot');
  }
  if (isNew) {
    points += cfg.new_receiver_points;
    addEv('NEW_RECEIVER', 'DERIVED', true, 'offline_snapshot');
  }
  let highRatio = false;
  if (ratio !== null) {
    if (ratio >= cfg.ratio_high_threshold) {
      points += cfg.ratio_high_points;
      highRatio = true;
      addEv('AMOUNT_ABOVE_BASELINE', 'DERIVED', Math.round(ratio * 100) / 100, 'offline_snapshot');
    } else if (ratio >= cfg.ratio_medium_threshold) {
      points += cfg.ratio_medium_points;
      addEv('AMOUNT_ABOVE_BASELINE', 'DERIVED', Math.round(ratio * 100) / 100, 'offline_snapshot');
    }
  }
  if (remoteUse) {
    points += cfg.recent_remote_usage_points;
    addEv('RECENT_REMOTE_TOOL_USE', 'OBSERVED', true, 'offline_snapshot');
  }
  if (remoteInstall) {
    points += cfg.recent_remote_install_points;
    addEv('RECENT_REMOTE_TOOL_INSTALL', 'OBSERVED', true, 'offline_snapshot');
  }
  if (switches !== null && switches >= cfg.high_comm_switch_threshold) {
    points += cfg.high_comm_switch_points;
    addEv('FREQUENT_COMM_SWITCHES', 'OBSERVED', Math.trunc(switches), 'offline_snapshot');
  }
  if (pasted) {
    points += cfg.pasted_vpa_points;
    addEv('RECEIVER_ID_PASTED', 'OBSERVED', true, 'offline_snapshot');
  }
  if (unusualTime) {
    points += cfg.unusual_time_points;
    addEv('UNUSUAL_SESSION_TIME', 'DERIVED', true, 'offline_snapshot');
  }
  if (velocity !== null && velocity >= cfg.high_velocity_threshold) {
    points += cfg.high_velocity_points;
    addEv('HIGH_VELOCITY_24H', 'DERIVED', Math.trunc(velocity), 'offline_snapshot');
  }
  if (dismissals !== null && dismissals > 0) {
    points += cfg.prior_dismissals_points;
    addEv('PRIOR_WARNING_DISMISSALS', 'DERIVED', Math.trunc(dismissals), 'offline_snapshot');
  }
  const isAdvanceFee = cfg.advance_fee_purposes.includes(purpose);
  if (isAdvanceFee) {
    points += cfg.advance_fee_purpose_points;
    addEv('PURPOSE_ADVANCE_FEE', 'OBSERVED', purpose, 'offline_snapshot');
  } else if (purpose === 'investment') {
    points += cfg.investment_purpose_points;
    addEv('PURPOSE_INVESTMENT', 'OBSERVED', purpose, 'offline_snapshot');
  }
  if (source === 'shared_link') {
    points += cfg.shared_link_points;
    addEv('SOURCE_SHARED_LINK', 'OBSERVED', source, 'offline_snapshot');
  }

  let floorScore = 0;
  if (activeCall && isNew && highRatio) {
    floorScore = Math.max(floorScore, cfg.combo_live_coaching_floor);
  }
  if (activeCall && remoteUse && (isNew || highRatio)) {
    floorScore = Math.max(floorScore, cfg.combo_remote_call_floor);
  }
  if (isAdvanceFee && isNew) {
    floorScore = Math.max(floorScore, cfg.combo_advance_fee_new_floor);
  }

  const ruleScore = Math.min(100, Math.max(points, floorScore));

  const applicable = covCfg.optional_signals.filter(
    (f) => !(f === 'receiver_id_pasted' && source !== 'upi_id'),
  );
  const unavailable = applicable.filter(
    (f) => features[f] === null || features[f] === undefined,
  );
  const availableCount = applicable.length - unavailable.length;
  const covRatio = applicable.length > 0 ? availableCount / applicable.length : 0;

  let coverage: CoverageLevel = 'LIMITED';
  if (availableCount === 0) coverage = 'NONE';
  else if (covRatio >= covCfg.full_min_ratio) coverage = 'FULL';
  else if (covRatio >= covCfg.partial_min_ratio) coverage = 'PARTIAL';

  return {
    ruleScore,
    floorScore,
    triggeredCodes,
    evidence,
    unavailableChecks: unavailable.map((f) => f.toUpperCase()),
    applicableCount: applicable.length,
    availableCount,
    coverage,
  };
}

export function buildOfflineAssessmentResponse(params: {
  draftId: string;
  revision: number;
  draftHash: string;
  features: RiskFeatures;
  nowMs?: number;
}): RiskAssessResponse {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const evalRes = evaluateRulesOffline(params.features as unknown as Record<string, unknown>, nowIso);

  const evidence = [...evalRes.evidence];
  if (evalRes.coverage === 'NONE' || evalRes.coverage === 'LIMITED') {
    evidence.push({
      code: 'LIMITED_CONTEXT',
      type: 'UNAVAILABLE',
      value: evalRes.coverage,
      source: 'offline_coverage_check',
      observed_at: nowIso,
    });
  }

  let riskLevel: RiskLevel;
  let action: InterventionAction;
  let durationSeconds = 0;

  if (evalRes.ruleScore >= riskPolicy.thresholds.high_min) {
    riskLevel = 'HIGH';
    action = 'COOLING_OFF';
    durationSeconds = riskPolicy.intervention.cooling_off_seconds;
  } else if (evalRes.ruleScore >= riskPolicy.thresholds.medium_min) {
    riskLevel = 'MEDIUM';
    action = 'ASK_PURPOSE';
  } else {
    // Offline fallback NEVER silently certifies low risk without online hybrid check
    riskLevel = 'INCOMPLETE';
    action = 'LIMITED_REVIEW';
  }

  return {
    // Local prefix guarantees offline IDs can never impersonate server assessment IDs
    assessment_id: `local-offline-${params.draftId}-r${params.revision}`,
    draft_id: params.draftId,
    revision: params.revision,
    draft_hash: params.draftHash,
    schema_version: riskPolicy.schema_version,
    model_version: null,
    policy_version: riskPolicy.policy_version,
    mode: 'OFFLINE_RULES',
    risk_score: evalRes.ruleScore,
    risk_level: riskLevel,
    coverage: evalRes.coverage,
    applicable_count: evalRes.applicableCount,
    available_count: evalRes.availableCount,
    evidence,
    unavailable_checks: evalRes.unavailableChecks,
    expires_at: new Date(nowMs + riskPolicy.intervention.assessment_ttl_seconds * 1000).toISOString(),
    intervention: {
      action,
      duration_seconds: durationSeconds,
      guardian_eligible: false, // Offline assessments cannot dispatch server guardian alerts
    },
  };
}
