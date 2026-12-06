import type { DebuggerNodeId } from '../engines/interactiveGraphDebuggerEngine';

export type LivingPhaseId =
  | 'claim_ingest'
  | 'contradiction_probe'
  | 'policy_adjudicate'
  | 'signed_verdict';

export type LivingPhaseAccent = 'indigo' | 'amber' | 'teal' | 'emerald';

export interface LivingPhaseSpec {
  id: LivingPhaseId;
  index: string;
  labelEn: string;
  labelVi: string;
  summaryEn: string;
  summaryVi: string;
  accent: LivingPhaseAccent;
  focusNodes: readonly DebuggerNodeId[];
  primaryEdges: readonly string[];
  architectTarget: DebuggerNodeId;
  analystTarget: DebuggerNodeId;
  architectCalloutEn: string;
  architectCalloutVi: string;
  analystCalloutEn: string;
  analystCalloutVi: string;
  observatoryMetricA: { labelEn: string; labelVi: string; value: string; ratio: number };
  observatoryMetricB: { labelEn: string; labelVi: string; value: string; ratio: number };
  observatoryMetricC: { labelEn: string; labelVi: string; value: string; ratio: number };
  courierSpeedMultiplier: number;
}

export const LIVING_PHASE_ORDER: readonly LivingPhaseId[] = [
  'claim_ingest',
  'contradiction_probe',
  'policy_adjudicate',
  'signed_verdict',
] as const;

export const LIVING_PHASE_DURATION_SEC = 6.5;

export const LIVING_PHASE_SPECS: Record<LivingPhaseId, LivingPhaseSpec> = {
  claim_ingest: {
    id: 'claim_ingest',
    index: '01',
    labelEn: 'Claim Ingest',
    labelVi: 'Nạp Khẳng Định',
    summaryEn: 'Couriers mapping incoming assertions onto the evidence DAG',
    summaryVi: 'Đội truyền tin ánh xạ khẳng định vào đồ thị bằng chứng',
    accent: 'indigo',
    focusNodes: ['user_prompt', 'planner_agent', 'hybrid_rag'],
    primaryEdges: [
      'e-user-planner',
      'e-user-rag',
      'e-planner-mcp',
      'e-rag-firewall',
      'e-rag-sandbox',
    ],
    architectTarget: 'user_prompt',
    analystTarget: 'hybrid_rag',
    architectCalloutEn: '14 CLAIMS LIVE',
    architectCalloutVi: '14 KHẲNG ĐỊNH',
    analystCalloutEn: '8 RAG HOPS',
    analystCalloutVi: '8 CHẶNG RAG',
    observatoryMetricA: { labelEn: 'CLAIMS', labelVi: 'KHẲNG ĐỊNH', value: '14 / 14', ratio: 0.88 },
    observatoryMetricB: { labelEn: 'GROUNDING', labelVi: 'CĂN CỨ', value: '0.94', ratio: 0.94 },
    observatoryMetricC: { labelEn: 'QUORUM', labelVi: 'ĐỒNG THUẬN', value: '3 / 7', ratio: 0.43 },
    courierSpeedMultiplier: 1.0,
  },
  contradiction_probe: {
    id: 'contradiction_probe',
    index: '02',
    labelEn: 'Contradiction Probe',
    labelVi: 'Dò Mâu Thuẫn',
    summaryEn: 'Analyst firing adversarial counter-example check with amber quarantine',
    summaryVi: 'Chuyên gia kích hoạt phản ví dụ đối kháng và khoanh vùng hổ phách',
    accent: 'amber',
    focusNodes: ['hybrid_rag', 'owasp_firewall', 'code_sql_sandbox'],
    primaryEdges: [
      'e-rag-firewall',
      'e-planner-firewall',
      'e-critic-planner',
      'e-rag-sandbox',
      'e-user-rag',
    ],
    architectTarget: 'owasp_firewall',
    analystTarget: 'hybrid_rag',
    architectCalloutEn: 'QUARANTINE · 1',
    architectCalloutVi: 'CÁCH LY · 1',
    analystCalloutEn: 'PROBE · 0.42',
    analystCalloutVi: 'DÒ · 0.42',
    observatoryMetricA: { labelEn: 'CONFLICT', labelVi: 'MÂU THUẪN', value: '1 CAUGHT', ratio: 0.72 },
    observatoryMetricB: { labelEn: 'SHIELD', labelVi: 'LÁ CHẮN', value: 'QUARANTINE', ratio: 0.96 },
    observatoryMetricC: { labelEn: 'EXFIL', labelVi: 'RÒ RỈ', value: '0 BYTES', ratio: 1.0 },
    courierSpeedMultiplier: 1.24,
  },
  policy_adjudicate: {
    id: 'policy_adjudicate',
    index: '03',
    labelEn: 'Policy Adjudicate',
    labelVi: 'Thẩm Định Luật',
    summaryEn: 'Architect weighing rule predicates across verified evidence hops',
    summaryVi: 'Kiến trúc sư rà soát trọng số quy tắc trên từng chặng bằng chứng',
    accent: 'teal',
    focusNodes: ['planner_agent', 'mcp_tool_router', 'owasp_firewall', 'critic_verifier'],
    primaryEdges: [
      'e-planner-firewall',
      'e-rag-firewall',
      'e-mcp-critic',
      'e-firewall-critic',
      'e-sandbox-critic',
    ],
    architectTarget: 'owasp_firewall',
    analystTarget: 'code_sql_sandbox',
    architectCalloutEn: '6/6 RULES PASS',
    architectCalloutVi: '6/6 LUẬT ĐẠT',
    analystCalloutEn: '0.98 GROUNDED',
    analystCalloutVi: '0.98 CĂN CỨ',
    observatoryMetricA: { labelEn: 'RULES', labelVi: 'QUY TẮC', value: '6 / 6 PASS', ratio: 1.0 },
    observatoryMetricB: { labelEn: 'WEIGHT', labelVi: 'TRỌNG SỐ', value: '0.97 CONF', ratio: 0.97 },
    observatoryMetricC: { labelEn: 'QUORUM', labelVi: 'ĐỒNG THUẬN', value: '6 / 7', ratio: 0.86 },
    courierSpeedMultiplier: 1.08,
  },
  signed_verdict: {
    id: 'signed_verdict',
    index: '04',
    labelEn: 'Signed Verdict',
    labelVi: 'Phán Quyết Ký Số',
    summaryEn: 'Cryptographic emerald verdict seal radiating across verified subgraph',
    summaryVi: 'Con dấu mật mã ngọc lục bảo lan tỏa trên toàn đồ thị xác thực',
    accent: 'emerald',
    focusNodes: [
      'user_prompt',
      'planner_agent',
      'hybrid_rag',
      'mcp_tool_router',
      'owasp_firewall',
      'code_sql_sandbox',
      'critic_verifier',
    ],
    primaryEdges: [
      'e-user-planner',
      'e-planner-firewall',
      'e-rag-firewall',
      'e-firewall-critic',
      'e-sandbox-critic',
    ],
    architectTarget: 'critic_verifier',
    analystTarget: 'critic_verifier',
    architectCalloutEn: 'SIGNED · 7/7',
    architectCalloutVi: 'ĐÃ KÝ · 7/7',
    analystCalloutEn: 'QUORUM · 0B',
    analystCalloutVi: 'ĐỒNG THUẬN · 0B',
    observatoryMetricA: { labelEn: 'SEAL', labelVi: 'CON DẤU', value: 'ED25519', ratio: 1.0 },
    observatoryMetricB: { labelEn: 'GROUNDING', labelVi: 'CĂN CỨ', value: '0.99 PASS', ratio: 0.99 },
    observatoryMetricC: { labelEn: 'QUORUM', labelVi: 'ĐỒNG THUẬN', value: '7 / 7 OK', ratio: 1.0 },
    courierSpeedMultiplier: 1.15,
  },
};

export interface VerificationCourier {
  id: string;
  slotIndex: number;
  edgeId: string;
  t: number;
  baseSpeed: number;
  tag: string;
  role: 'claim' | 'probe' | 'policy' | 'seal';
}

export interface LivingWorldState {
  activePhase: LivingPhaseId;
  autoCycle: boolean;
  clockSec: number;
  phaseElapsedSec: number;
  transitionSeq: number;
  couriers: VerificationCourier[];
}

export interface ActorPoseKinematics {
  breathY: number;
  headTiltRad: number;
  eyeLookX: number;
  eyeLookY: number;
  blinkAmount: number;
  smileAmount: number;
  browLift: number;
  leftHandOffsetX: number;
  leftHandOffsetY: number;
  rightHandOffsetX: number;
  rightHandOffsetY: number;
  pointingIntensity: number;
  sealPressIntensity: number;
}

export interface LivingWorldKinematics {
  architect: ActorPoseKinematics;
  analyst: ActorPoseKinematics;
  quarantinePulse: number;
  verdictSealPulse: number;
  adjudicateSweep: number;
  ingestWave: number;
  architectBeamAlpha: number;
  analystBeamAlpha: number;
}

const COURIER_ROLES_BY_PHASE: Record<LivingPhaseId, VerificationCourier['role']> = {
  claim_ingest: 'claim',
  contradiction_probe: 'probe',
  policy_adjudicate: 'policy',
  signed_verdict: 'seal',
};

const COURIER_TAGS_BY_PHASE: Record<LivingPhaseId, readonly string[]> = {
  claim_ingest: ['CLM-01', 'CLM-02', 'RAG-03', 'EVD-04', 'CTX-05'],
  contradiction_probe: ['PRB-X1', 'CHK-02', 'ADV-03', 'QRN-04', 'CNT-05'],
  policy_adjudicate: ['POL-R1', 'POL-R2', 'WGT-R3', 'AUD-R4', 'EVL-R5'],
  signed_verdict: ['SIG-01', 'MRK-02', 'QRM-03', 'ATT-04', 'ED25519'],
};

function buildCouriersForPhase(phase: LivingPhaseId, seedOffset = 0): VerificationCourier[] {
  const spec = LIVING_PHASE_SPECS[phase];
  const role = COURIER_ROLES_BY_PHASE[phase];
  const tags = COURIER_TAGS_BY_PHASE[phase];
  return spec.primaryEdges.map((edgeId, idx) => ({
    id: `courier-${idx}`,
    slotIndex: idx,
    edgeId,
    t: (idx * 0.21 + seedOffset) % 1,
    baseSpeed: 0.27 + (idx % 3) * 0.055,
    tag: tags[idx % tags.length],
    role,
  }));
}

export function createInitialLivingWorldState(
  initialPhase: LivingPhaseId = 'claim_ingest',
  autoCycle = true
): LivingWorldState {
  return {
    activePhase: initialPhase,
    autoCycle,
    clockSec: 0.4,
    phaseElapsedSec: 0,
    transitionSeq: 0,
    couriers: buildCouriersForPhase(initialPhase, 0.14),
  };
}

export function getNextLivingPhase(current: LivingPhaseId): LivingPhaseId {
  const idx = LIVING_PHASE_ORDER.indexOf(current);
  return LIVING_PHASE_ORDER[(idx + 1) % LIVING_PHASE_ORDER.length];
}

export function selectLivingPhase(
  state: LivingWorldState,
  phase: LivingPhaseId,
  preserveAutoCycle = false
): LivingWorldState {
  const spec = LIVING_PHASE_SPECS[phase];
  const role = COURIER_ROLES_BY_PHASE[phase];
  const tags = COURIER_TAGS_BY_PHASE[phase];

  const updatedCouriers = state.couriers.map((courier, idx) => ({
    ...courier,
    edgeId: spec.primaryEdges[idx % spec.primaryEdges.length],
    t: (0.12 + idx * 0.19) % 1,
    tag: tags[idx % tags.length],
    role,
  }));

  return {
    ...state,
    activePhase: phase,
    autoCycle: preserveAutoCycle ? state.autoCycle : false,
    phaseElapsedSec: 0,
    transitionSeq: state.transitionSeq + 1,
    couriers: updatedCouriers,
  };
}

export function toggleLivingAutoCycle(state: LivingWorldState): LivingWorldState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
    phaseElapsedSec: !state.autoCycle ? 0 : state.phaseElapsedSec,
  };
}

/**
 * In-place zero-allocation tick helper for 60 FPS animation loop.
 * Returns the newly transitioned phase id if autoCycle advanced, else null.
 */
export function advanceLivingWorldInPlace(
  state: LivingWorldState,
  rawDtSec: number,
  reducedMotion = false
): LivingPhaseId | null {
  const dtSec = Number.isFinite(rawDtSec) ? Math.min(0.05, Math.max(0, rawDtSec)) : 0;
  if (dtSec <= 0 || reducedMotion) return null;

  state.clockSec += dtSec;
  state.phaseElapsedSec += dtSec;

  const spec = LIVING_PHASE_SPECS[state.activePhase];
  const speedMul = spec.courierSpeedMultiplier;
  for (let i = 0; i < state.couriers.length; i += 1) {
    const c = state.couriers[i];
    c.t = (c.t + c.baseSpeed * speedMul * dtSec) % 1;
  }

  if (state.autoCycle && state.phaseElapsedSec >= LIVING_PHASE_DURATION_SEC) {
    const nextPhase = getNextLivingPhase(state.activePhase);
    const nextSpec = LIVING_PHASE_SPECS[nextPhase];
    const nextRole = COURIER_ROLES_BY_PHASE[nextPhase];
    const nextTags = COURIER_TAGS_BY_PHASE[nextPhase];
    state.activePhase = nextPhase;
    state.phaseElapsedSec = 0;
    state.transitionSeq += 1;
    for (let i = 0; i < state.couriers.length; i += 1) {
      const c = state.couriers[i];
      c.edgeId = nextSpec.primaryEdges[i % nextSpec.primaryEdges.length];
      c.tag = nextTags[i % nextTags.length];
      c.role = nextRole;
    }
    return nextPhase;
  }
  return null;
}

/**
 * Pure immutable step function for deterministic unit tests and React reducers.
 */
export function advanceLivingWorld(
  state: LivingWorldState,
  rawDtSec: number,
  reducedMotion = false
): LivingWorldState {
  const clone: LivingWorldState = {
    ...state,
    couriers: state.couriers.map((c) => ({ ...c })),
  };
  advanceLivingWorldInPlace(clone, rawDtSec, reducedMotion);
  return clone;
}

function computeBlink(clockSec: number, periodSec: number, offsetSec: number): number {
  const phase = (clockSec + offsetSec) % periodSec;
  if (phase > 0.14) return 0;
  return Math.sin((phase / 0.14) * Math.PI);
}

export function computeLivingWorldKinematics(
  state: LivingWorldState,
  reducedMotion = false
): LivingWorldKinematics {
  const t = reducedMotion ? 0 : state.clockSec;
  const phase = state.activePhase;

  const isIngest = phase === 'claim_ingest';
  const isProbe = phase === 'contradiction_probe';
  const isAdjudicate = phase === 'policy_adjudicate';
  const isVerdict = phase === 'signed_verdict';

  const archBreath = reducedMotion ? 0 : Math.sin(t * 2.1) * 1.15;
  const analystBreath = reducedMotion ? 0 : Math.sin(t * 2.35 + 1.4) * 1.15;

  const archTypeL = reducedMotion ? 0 : Math.sin(t * 7.8) * (isIngest ? 2.6 : 1.4);
  const archTypeR = reducedMotion ? 0 : Math.cos(t * 8.4) * (isIngest ? 2.6 : 1.5);
  const analystTypeL = reducedMotion ? 0 : Math.sin(t * 7.2 + 0.9) * (isProbe ? 1.8 : 2.2);
  const analystTypeR = reducedMotion ? 0 : Math.cos(t * 7.6 + 0.4) * (isProbe ? 1.4 : 2.1);

  const architect: ActorPoseKinematics = {
    breathY: archBreath,
    headTiltRad: reducedMotion
      ? 0.02
      : Math.sin(t * 1.25) * 0.045 + (isAdjudicate ? 0.05 : isVerdict ? -0.03 : 0.01),
    eyeLookX: isVerdict ? 1.5 : isAdjudicate ? 1.3 : isProbe ? 1.1 : 0.7,
    eyeLookY: isIngest ? 0.35 : -0.45,
    blinkAmount: reducedMotion ? 0 : computeBlink(t, 4.1, 0.8),
    smileAmount: isVerdict ? 1.0 : isIngest ? 0.78 : isAdjudicate ? 0.7 : 0.55,
    browLift: isVerdict ? 0.9 : isProbe ? -0.25 : isAdjudicate ? 0.45 : 0.3,
    leftHandOffsetX: isAdjudicate ? 14 : isVerdict ? 10 : archTypeL * 0.7,
    leftHandOffsetY: isAdjudicate ? -16 + Math.sin(t * 3.1) * 2.2 : isVerdict ? -11 : archTypeL,
    rightHandOffsetX: isVerdict ? 8 : archTypeR * 0.6,
    rightHandOffsetY: isVerdict ? -4 + Math.sin(t * 4.5) * 1.6 : archTypeR,
    pointingIntensity: isAdjudicate ? 1 : 0,
    sealPressIntensity: isVerdict ? 1 : 0,
  };

  const analyst: ActorPoseKinematics = {
    breathY: analystBreath,
    headTiltRad: reducedMotion
      ? -0.02
      : Math.sin(t * 1.4 + 2.1) * 0.045 + (isProbe ? -0.06 : isVerdict ? 0.03 : -0.01),
    eyeLookX: isProbe ? -1.6 : isVerdict ? -1.4 : -0.9,
    eyeLookY: isProbe ? -0.65 : isVerdict ? -0.4 : 0.25,
    blinkAmount: reducedMotion ? 0 : computeBlink(t, 4.7, 2.3),
    smileAmount: isVerdict ? 1.0 : isAdjudicate ? 0.8 : isIngest ? 0.72 : 0.52,
    browLift: isVerdict ? 0.95 : isProbe ? -0.35 : 0.35,
    leftHandOffsetX: isProbe ? -18 : isVerdict ? -12 : analystTypeL * 0.65,
    leftHandOffsetY: isProbe ? -20 + Math.sin(t * 4.2) * 2.5 : isVerdict ? -16 + Math.sin(t * 3.6) * 1.8 : analystTypeL,
    rightHandOffsetX: analystTypeR * 0.5,
    rightHandOffsetY: analystTypeR,
    pointingIntensity: isProbe ? 1 : 0,
    sealPressIntensity: isVerdict ? 1 : 0,
  };

  return {
    architect,
    analyst,
    quarantinePulse: isProbe ? (reducedMotion ? 0.75 : 0.55 + 0.45 * Math.sin(t * 4.6)) : 0,
    verdictSealPulse: isVerdict ? (reducedMotion ? 0.85 : 0.6 + 0.4 * Math.sin(t * 3.2)) : 0,
    adjudicateSweep: isAdjudicate ? (reducedMotion ? 0.5 : (t * 0.55) % 1) : 0,
    ingestWave: isIngest ? (reducedMotion ? 0.5 : (t * 0.65) % 1) : 0,
    architectBeamAlpha: isAdjudicate || isVerdict ? 0.72 : isIngest ? 0.48 : 0.42,
    analystBeamAlpha: isProbe ? 0.88 : isVerdict ? 0.68 : 0.46,
  };
}
