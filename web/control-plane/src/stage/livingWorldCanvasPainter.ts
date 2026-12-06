import {
  DEBUGGER_NODE_H,
  DEBUGGER_NODE_W,
  sampleBezierPoint,
  type DebuggerEdge,
  type DebuggerNode,
  type DebuggerNodeId,
  type DynamicEdgeGeometry,
} from '../engines/interactiveGraphDebuggerEngine';
import {
  LIVING_PHASE_SPECS,
  computeLivingWorldKinematics,
  type ActorPoseKinematics,
  type LivingPhaseAccent,
  type LivingWorldState,
} from '../engine/livingWorldDirector';

interface AccentColors {
  solid: string;
  bright: string;
  softFill: string;
  glowStroke: string;
  text: string;
}

function getAccentColors(accent: LivingPhaseAccent, isLight: boolean): AccentColors {
  if (accent === 'amber') {
    return {
      solid: isLight ? '#D97706' : '#F59E0B',
      bright: isLight ? '#F59E0B' : '#FCD34D',
      softFill: isLight ? 'rgba(217, 119, 6, 0.13)' : 'rgba(245, 158, 11, 0.18)',
      glowStroke: isLight ? 'rgba(217, 119, 6, 0.52)' : 'rgba(251, 191, 36, 0.62)',
      text: isLight ? '#92400E' : '#FDE68A',
    };
  }
  if (accent === 'emerald') {
    return {
      solid: isLight ? '#059669' : '#10B981',
      bright: isLight ? '#10B981' : '#34D399',
      softFill: isLight ? 'rgba(5, 150, 105, 0.13)' : 'rgba(16, 185, 129, 0.18)',
      glowStroke: isLight ? 'rgba(5, 150, 105, 0.54)' : 'rgba(52, 211, 153, 0.65)',
      text: isLight ? '#065F46' : '#A7F3D0',
    };
  }
  if (accent === 'teal') {
    return {
      solid: isLight ? '#0D9488' : '#14B8A6',
      bright: isLight ? '#14B8A6' : '#2DD4BF',
      softFill: isLight ? 'rgba(13, 148, 136, 0.13)' : 'rgba(20, 184, 166, 0.18)',
      glowStroke: isLight ? 'rgba(13, 148, 136, 0.50)' : 'rgba(45, 212, 191, 0.60)',
      text: isLight ? '#115E59' : '#99F6E4',
    };
  }
  return {
    solid: isLight ? '#4F46E5' : '#6366F1',
    bright: isLight ? '#6366F1' : '#818CF8',
    softFill: isLight ? 'rgba(79, 70, 229, 0.12)' : 'rgba(99, 102, 241, 0.18)',
    glowStroke: isLight ? 'rgba(79, 70, 229, 0.48)' : 'rgba(129, 140, 248, 0.58)',
    text: isLight ? '#312E81' : '#C7D2FE',
  };
}

export interface LivingWorldPaintParams {
  ctx: CanvasRenderingContext2D;
  isLight: boolean;
  isVi: boolean;
  reducedMotion: boolean;
  livingWorld: LivingWorldState;
  nodes: Record<DebuggerNodeId, DebuggerNode>;
  nodeOrder: DebuggerNodeId[];
  edgeGeoms: Array<{ edge: DebuggerEdge; geom: DynamicEdgeGeometry }>;
}

/**
 * Draws the Living Policy & Verdict Graph world in Graph-Space (1216 x 500):
 * 1. Phase-driven subgraph halos (Amber Quarantine Rings / Emerald Merkle Waves)
 * 2. Actor-to-DAG sightline telemetry tethers
 * 3. Top-Left Verdict Quorum & Cryptographic Seal Observatory
 * 4. Bottom-Left Chief Risk & Compliance Architect at illuminated Graph-Audit Desk
 * 5. Bottom-Right Adversarial Verification Analyst at illuminated Probe Console
 * 6. Dynamic Verification Probe Couriers / Attestation Drones along Bezier conduits
 */
export function paintLivingWorldLayer(params: LivingWorldPaintParams): number {
  const { ctx, isLight, isVi, reducedMotion, livingWorld, nodes, nodeOrder, edgeGeoms } = params;
  const spec = LIVING_PHASE_SPECS[livingWorld.activePhase];
  const accent = getAccentColors(spec.accent, isLight);
  const kin = computeLivingWorldKinematics(livingWorld, reducedMotion);
  const t = livingWorld.clockSec;

  let drawCalls = 0;

  // 1. Phase-Specific Subgraph Effects (drawn cleanly behind node cards)
  drawPhaseSubgraphEffects(ctx, isLight, livingWorld, kin, nodes, nodeOrder, edgeGeoms, accent, t);
  drawCalls += 4;

  // 2. Sightline Telemetry Tethers connecting Human Actors -> Active DAG Nodes
  const archNode = nodes[spec.architectTarget];
  const analystNode = nodes[spec.analystTarget];
  drawTelemetryTether(
    ctx,
    182,
    370,
    archNode.x + DEBUGGER_NODE_W * 0.35,
    archNode.y + DEBUGGER_NODE_H * 0.55,
    accent.solid,
    kin.architectBeamAlpha,
    t,
    false
  );
  drawTelemetryTether(
    ctx,
    1042,
    370,
    analystNode.x + DEBUGGER_NODE_W * 0.65,
    analystNode.y + DEBUGGER_NODE_H * 0.55,
    livingWorld.activePhase === 'contradiction_probe'
      ? isLight
        ? '#D97706'
        : '#FBBF24'
      : accent.solid,
    kin.analystBeamAlpha,
    t + 0.5,
    livingWorld.activePhase === 'contradiction_probe'
  );
  drawCalls += 2;

  // 3. Top-Left Verdict Quorum & Cryptographic Merkle Seal Observatory
  drawVerdictObservatory(ctx, isLight, isVi, livingWorld, spec, accent, t);
  drawCalls += 3;

  // 4. Bottom-Left Chief Risk & Compliance Architect at Graph-Audit Desk
  drawArchitectStation(
    ctx,
    isLight,
    isVi,
    livingWorld.activePhase,
    isVi ? spec.architectCalloutVi : spec.architectCalloutEn,
    kin.architect,
    accent,
    t
  );
  drawCalls += 4;

  // 5. Bottom-Right Adversarial Verification Analyst at Counter-Example Probe Console
  drawAnalystStation(
    ctx,
    isLight,
    isVi,
    livingWorld.activePhase,
    isVi ? spec.analystCalloutVi : spec.analystCalloutEn,
    kin.analyst,
    accent,
    t
  );
  drawCalls += 4;

  // 6. Dynamic Verification Probe Couriers / Evidence Attestation Drones
  drawVerificationCouriers(ctx, isLight, livingWorld, edgeGeoms, accent, t);
  drawCalls += 3;

  return drawCalls;
}

function drawPhaseSubgraphEffects(
  ctx: CanvasRenderingContext2D,
  isLight: boolean,
  livingWorld: LivingWorldState,
  kin: ReturnType<typeof computeLivingWorldKinematics>,
  nodes: Record<DebuggerNodeId, DebuggerNode>,
  nodeOrder: DebuggerNodeId[],
  edgeGeoms: Array<{ edge: DebuggerEdge; geom: DynamicEdgeGeometry }>,
  accent: AccentColors,
  t: number
): void {
  const phase = livingWorld.activePhase;

  if (phase === 'claim_ingest') {
    const src = nodes.user_prompt;
    const cx = src.x + DEBUGGER_NODE_W * 0.5;
    const cy = src.y + DEBUGGER_NODE_H * 0.5;
    for (let i = 0; i < 2; i += 1) {
      const wave = (kin.ingestWave + i * 0.5) % 1;
      const rx = 108 + wave * 84;
      const ry = 60 + wave * 48;
      const alpha = (1 - wave) * (isLight ? 0.34 : 0.44);
      ctx.strokeStyle = isLight
        ? `rgba(79, 70, 229, ${alpha.toFixed(3)})`
        : `rgba(129, 140, 248, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (phase === 'contradiction_probe') {
    // Glowing Amber Quarantine Rings around contested RAG & OWASP Firewall nodes
    const targets: DebuggerNodeId[] = ['hybrid_rag', 'owasp_firewall'];
    for (let idx = 0; idx < targets.length; idx += 1) {
      const node = nodes[targets[idx]];
      const cx = node.x + DEBUGGER_NODE_W * 0.5;
      const cy = node.y + DEBUGGER_NODE_H * 0.5;
      const pulse = kin.quarantinePulse;

      ctx.fillStyle = isLight
        ? `rgba(217, 119, 6, ${(0.09 + pulse * 0.08).toFixed(3)})`
        : `rgba(245, 158, 11, ${(0.12 + pulse * 0.1).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 134 + pulse * 8, 76 + pulse * 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fast 8-segment rotating aerospace quarantine ring (zero Skia curve dash overhead)
      const rot = (idx === 0 ? 1 : -1) * t * 0.75;
      ctx.strokeStyle = isLight ? 'rgba(217, 119, 6, 0.82)' : 'rgba(251, 191, 36, 0.88)';
      ctx.lineWidth = 2.4;
      for (let seg = 0; seg < 8; seg += 1) {
        const a0 = rot + (seg * Math.PI) / 4 + 0.08;
        const a1 = rot + ((seg + 1) * Math.PI) / 4 - 0.16;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 126, 70, 0, a0, a1);
        ctx.stroke();
      }
    }

    // Highlight contested edge e-rag-firewall with amber quarantine aura
    const contested = edgeGeoms.find((g) => g.edge.id === 'e-rag-firewall');
    if (contested) {
      const c = contested.geom.curve;
      ctx.strokeStyle = isLight
        ? `rgba(217, 119, 6, ${(0.45 + kin.quarantinePulse * 0.35).toFixed(3)})`
        : `rgba(251, 191, 36, ${(0.55 + kin.quarantinePulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(c.p0.x, c.p0.y);
      ctx.bezierCurveTo(c.p1.x, c.p1.y, c.p2.x, c.p2.y, c.p3.x, c.p3.y);
      ctx.stroke();
    }
  } else if (phase === 'policy_adjudicate') {
    const focusEdges = new Set([
      'e-planner-firewall',
      'e-rag-firewall',
      'e-mcp-critic',
      'e-firewall-critic',
      'e-sandbox-critic',
    ]);
    for (const item of edgeGeoms) {
      if (!focusEdges.has(item.edge.id)) continue;
      const c = item.geom.curve;
      ctx.strokeStyle = accent.glowStroke;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(c.p0.x, c.p0.y);
      ctx.bezierCurveTo(c.p1.x, c.p1.y, c.p2.x, c.p2.y, c.p3.x, c.p3.y);
      ctx.stroke();
    }
  } else if (phase === 'signed_verdict') {
    // Expanding Cryptographic Emerald Merkle Seal Pulses radiating from Critic Verifier
    const verdictNode = nodes.critic_verifier;
    const vx = verdictNode.x + DEBUGGER_NODE_W * 0.5;
    const vy = verdictNode.y + DEBUGGER_NODE_H * 0.5;

    for (let i = 0; i < 3; i += 1) {
      const wave = (t * 0.42 + i / 3) % 1;
      const radius = 84 + wave * 560;
      const alpha = (1 - wave) * (isLight ? 0.36 : 0.46);
      ctx.strokeStyle = isLight
        ? `rgba(5, 150, 105, ${alpha.toFixed(3)})`
        : `rgba(52, 211, 153, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 3.0 - wave * 1.4;
      ctx.beginPath();
      ctx.arc(vx, vy, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp unanimous emerald attestation glow under every verified node
    for (const nid of nodeOrder) {
      const node = nodes[nid];
      ctx.strokeStyle = isLight
        ? `rgba(5, 150, 105, ${(0.34 + kin.verdictSealPulse * 0.25).toFixed(3)})`
        : `rgba(52, 211, 153, ${(0.42 + kin.verdictSealPulse * 0.25).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(node.x - 4, node.y - 4, DEBUGGER_NODE_W + 8, DEBUGGER_NODE_H + 8, 13);
      ctx.stroke();
    }
  }
}

function drawTelemetryTether(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  colorHex: string,
  alpha: number,
  t: number,
  isProbeBeam: boolean
): void {
  const cx = (x0 + x1) * 0.5;
  const cy = Math.min(y0, y1) - 24;

  ctx.save();
  ctx.globalAlpha = alpha * (isProbeBeam ? 0.44 : 0.26);
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = isProbeBeam ? 2.0 : 1.35;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();

  // 2 Traveling telemetry pips along the quadratic sightline
  ctx.globalAlpha = Math.min(1, alpha + 0.15);
  ctx.fillStyle = colorHex;
  for (let i = 0; i < 2; i += 1) {
    const u = (t * (isProbeBeam ? 0.65 : 0.42) + i * 0.5) % 1;
    const inv = 1 - u;
    const px = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const py = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
    ctx.beginPath();
    ctx.arc(px, py, isProbeBeam ? 3.2 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVerdictObservatory(
  ctx: CanvasRenderingContext2D,
  isLight: boolean,
  isVi: boolean,
  livingWorld: LivingWorldState,
  spec: (typeof LIVING_PHASE_SPECS)[LivingWorldState['activePhase']],
  accent: AccentColors,
  t: number
): void {
  const bx = 18;
  const by = 14;
  const bw = 232;
  const bh = 160;

  // Panel shell
  ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(16, 21, 34, 0.92)';
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 11);
  ctx.fill();
  ctx.stroke();

  // Top accent rail
  ctx.fillStyle = accent.solid;
  ctx.beginPath();
  ctx.roundRect(bx + 1, by + 1, bw - 2, 3.5, 2);
  ctx.fill();

  // Header
  ctx.font = '700 8.8px "JetBrains Mono", monospace';
  ctx.fillStyle = accent.text;
  ctx.fillText(
    isVi ? `PHA ${spec.index} // ĐÀI QUAN SÁT QUORUM` : `PHASE ${spec.index} // VERDICT QUORUM`,
    bx + 11,
    by + 19
  );

  // Subtle divider
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(bx + 10, by + 26);
  ctx.lineTo(bx + bw - 10, by + 26);
  ctx.stroke();

  // Left Circular Interactive Emblem (cx = 64, cy = 104)
  const ecx = bx + 52;
  const ecy = by + 91;
  const phase = livingWorld.activePhase;

  ctx.fillStyle = accent.softFill;
  ctx.beginPath();
  ctx.arc(ecx, ecy, 38, 0, Math.PI * 2);
  ctx.fill();

  if (phase === 'claim_ingest') {
    ctx.strokeStyle = accent.solid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ecx, ecy, 30, t * 1.1, t * 1.1 + Math.PI * 1.45);
    ctx.stroke();

    ctx.strokeStyle = accent.glowStroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ecx, ecy, 20, -t * 1.5, -t * 1.5 + Math.PI * 1.3);
    ctx.stroke();

    for (let k = 0; k < 4; k += 1) {
      const ang = t * 1.2 + (k * Math.PI) / 2;
      const dist = 33 - ((t * 0.9 + k * 0.25) % 1) * 19;
      ctx.fillStyle = accent.bright;
      ctx.beginPath();
      ctx.arc(ecx + Math.cos(ang) * dist, ecy + Math.sin(ang) * dist, 3.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = accent.solid;
    ctx.beginPath();
    ctx.arc(ecx, ecy, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (phase === 'contradiction_probe') {
    // Rotating 6-Segment Amber Quarantine Ring + Radar Sweep (zero Skia dash stall)
    ctx.save();
    ctx.translate(ecx, ecy);
    ctx.strokeStyle = accent.solid;
    ctx.lineWidth = 2.4;
    for (let seg = 0; seg < 6; seg += 1) {
      const a0 = t * 1.0 + (seg * Math.PI) / 3 + 0.08;
      const a1 = t * 1.0 + ((seg + 1) * Math.PI) / 3 - 0.16;
      ctx.beginPath();
      ctx.arc(0, 0, 32, a0, a1);
      ctx.stroke();
    }

    // Radar sweep sector
    const sweepAng = t * 2.4;
    ctx.fillStyle = isLight ? 'rgba(217, 119, 6, 0.26)' : 'rgba(251, 191, 36, 0.32)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 29, sweepAng - 0.65, sweepAng);
    ctx.closePath();
    ctx.fill();

    // Inner amber diamond alert glyph
    ctx.strokeStyle = accent.solid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = accent.solid;
    ctx.fillRect(-1.4, -6, 2.8, 7.5);
    ctx.beginPath();
    ctx.arc(0, 5.2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (phase === 'policy_adjudicate') {
    // 6-Segment Weighted Policy Adjudication Dial
    ctx.save();
    ctx.translate(ecx, ecy);
    const activeSeg = Math.floor(t * 2.2) % 6;
    for (let s = 0; s < 6; s += 1) {
      const a0 = (s * Math.PI) / 3 + 0.09;
      const a1 = ((s + 1) * Math.PI) / 3 - 0.09;
      ctx.strokeStyle =
        s === activeSeg
          ? isLight
            ? '#4F46E5'
            : '#818CF8'
          : accent.solid;
      ctx.lineWidth = s === activeSeg ? 5.5 : 3.6;
      ctx.beginPath();
      ctx.arc(0, 0, 28, a0, a1);
      ctx.stroke();
    }
    // Precision balance beam icon
    ctx.strokeStyle = accent.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, -3);
    ctx.lineTo(13, -3);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 11);
    ctx.moveTo(-7, 11);
    ctx.lineTo(7, 11);
    ctx.stroke();
    ctx.restore();
  } else {
    // Signed Verdict: Rotating 12-Tooth Cryptographic Emerald Merkle Seal
    ctx.save();
    ctx.translate(ecx, ecy);
    ctx.rotate(t * 0.45);
    ctx.fillStyle = accent.solid;
    ctx.beginPath();
    const teeth = 12;
    for (let k = 0; k < teeth * 2; k += 1) {
      const r = k % 2 === 0 ? 33 : 27.5;
      const ang = (k * Math.PI) / teeth;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Unrotated crisp white check inside seal
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ecx - 9.5, ecy + 0.5);
    ctx.lineTo(ecx - 2.5, ecy + 7.5);
    ctx.lineTo(ecx + 10.5, ecy - 7.5);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // Right Telemetry Meters Stack
  const metrics = [spec.observatoryMetricA, spec.observatoryMetricB, spec.observatoryMetricC];
  const mx = bx + 102;
  const mw = 118;
  for (let i = 0; i < metrics.length; i += 1) {
    const m = metrics[i];
    const my = by + 44 + i * 38;
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.fillStyle = isLight ? '#64748B' : '#94A3B8';
    ctx.fillText(isVi ? m.labelVi : m.labelEn, mx, my);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.fillStyle = isLight ? '#0F172A' : '#F8FAFC';
    ctx.fillText(m.value, mx + mw, my);
    ctx.restore();

    // Track
    ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.16)';
    ctx.beginPath();
    ctx.roundRect(mx, my + 6, mw, 6.5, 3.2);
    ctx.fill();

    // Fill bar
    const animPulse = 0.94 + Math.sin(t * 2.5 + i * 1.2) * 0.04;
    const fillW = Math.max(10, mw * Math.min(1, m.ratio * animPulse));
    ctx.fillStyle = accent.solid;
    ctx.beginPath();
    ctx.roundRect(mx, my + 6, fillW, 6.5, 3.2);
    ctx.fill();
  }
}

interface HumanActorAppearance {
  facingRight: boolean;
  skinLight: string;
  skinShadow: string;
  hairBase: string;
  hairHighlight: string;
  hairStyle: 'executive_part' | 'swept_bun';
  jacketColor: string;
  jacketLapel: string;
  shirtColor: string;
  badgeCode: string;
  hasGlasses: boolean;
  hasHeadset: boolean;
}

/**
 * Sculpted Expressive Human Actor Painter (Vector Portrait Craft):
 * - Open forehead guarantee: hair crown is sculpted strictly above brow line and behind temples.
 * - Distinct white sclera + rich dark iris + crisp white catchlight dot + smooth natural blink.
 * - Arched expressive eyebrows + warm smiling mouth + breathing torso + articulated arms.
 */
function drawHumanActor(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  pose: ActorPoseKinematics,
  look: HumanActorAppearance,
  isLight: boolean,
  accentHex: string
): void {
  const dir = look.facingRight ? 1 : -1;
  const breath = pose.breathY;
  const torsoTopY = baseY - 60 + breath;
  const headX = cx + dir * 2;
  const headY = baseY - 86 + breath * 0.85;

  // 1. Ergonomic Command Chair Backrest
  ctx.fillStyle = isLight ? '#334155' : '#1E293B';
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.25)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(cx - 26 - dir * 5, torsoTopY - 8, 52, 58, 13);
  ctx.fill();
  ctx.stroke();

  // 2. Sculpted Shoulders & Tailored Attire
  ctx.fillStyle = look.jacketColor;
  ctx.beginPath();
  ctx.moveTo(cx - 33, baseY);
  ctx.quadraticCurveTo(cx - 32, torsoTopY + 4, cx - 15, torsoTopY);
  ctx.lineTo(cx + 15, torsoTopY);
  ctx.quadraticCurveTo(cx + 32, torsoTopY + 4, cx + 33, baseY);
  ctx.closePath();
  ctx.fill();

  // Crisp inner shirt / turtleneck
  ctx.fillStyle = look.shirtColor;
  ctx.beginPath();
  ctx.moveTo(cx - 10, torsoTopY);
  ctx.lineTo(cx + 10, torsoTopY);
  ctx.lineTo(cx + dir * 2, torsoTopY + 24);
  ctx.closePath();
  ctx.fill();

  // Jacket lapel seams
  ctx.strokeStyle = look.jacketLapel;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 11, torsoTopY + 1);
  ctx.lineTo(cx + dir * 2, torsoTopY + 25);
  ctx.lineTo(cx + 11, torsoTopY + 1);
  ctx.stroke();

  // Subtle Security ID Lanyard Badge on chest
  const badgeX = cx - dir * 13;
  const badgeY = torsoTopY + 20;
  ctx.fillStyle = isLight ? '#F8FAFC' : '#E2E8F0';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(badgeX - 6.5, badgeY, 13, 15, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accentHex;
  ctx.fillRect(badgeX - 4, badgeY + 3, 8, 2.8);
  ctx.fillStyle = '#475569';
  ctx.fillRect(badgeX - 4, badgeY + 8, 6.5, 2);

  // 3. Neck & Soft Jaw Shadow
  ctx.fillStyle = look.skinShadow;
  ctx.beginPath();
  ctx.roundRect(cx - 7, headY + 13, 14, 15, 5.5);
  ctx.fill();

  // 4. Head Group (with natural gentle tilt)
  ctx.save();
  ctx.translate(headX, headY + 12);
  ctx.rotate(pose.headTiltRad);
  ctx.translate(0, -12);

  // 4a. Back Hair Silhouette (behind skull & ears ONLY)
  ctx.fillStyle = look.hairBase;
  if (look.hairStyle === 'swept_bun') {
    // Neat swept bun cleanly behind crown
    ctx.beginPath();
    ctx.arc(-dir * 14, -13, 9.2, 0, Math.PI * 2);
    ctx.fill();
    // Hair tie accent around bun
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-dir * 13, -12, 5.8, 0.2, Math.PI * 1.4);
    ctx.stroke();
    // Rear bob curve behind ears
    ctx.fillStyle = look.hairBase;
    ctx.beginPath();
    ctx.ellipse(-dir * 3, -3, 20.2, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Executive tailored back/side skull frame
    ctx.beginPath();
    ctx.ellipse(-dir * 1.5, -5, 19.8, 19, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4b. Ears
  ctx.fillStyle = look.skinShadow;
  ctx.beginPath();
  ctx.ellipse(-18.5, 1, 3.6, 5.2, 0, 0, Math.PI * 2);
  ctx.ellipse(18.5, 1, 3.6, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4c. Face Oval with Warm Sculpted Shading (zero per-frame gradient allocation)
  ctx.fillStyle = look.skinShadow;
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 18.5, 20.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = look.skinLight;
  ctx.beginPath();
  ctx.ellipse(-1.4 * dir, -1.6, 15.8, 17.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft warm cheek blush
  ctx.fillStyle = 'rgba(225, 104, 104, 0.17)';
  ctx.beginPath();
  ctx.ellipse(-9.5, 5.5, 4.2, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(9.5, 5.5, 4.2, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4d. Top Hair Crown — STRICTLY ABOVE FOREHEAD (y <= -11.5) so face is 100% open & bright!
  ctx.fillStyle = look.hairBase;
  ctx.beginPath();
  if (look.hairStyle === 'executive_part') {
    ctx.moveTo(-18.5, -6);
    ctx.quadraticCurveTo(-19, -22, -2, -23.5);
    ctx.quadraticCurveTo(16, -24, 18.5, -6);
    ctx.quadraticCurveTo(14, -14.5, 4, -13.5);
    ctx.quadraticCurveTo(-7, -15.5, -14.5, -12);
    ctx.closePath();
  } else {
    ctx.moveTo(-18.5, -5);
    ctx.quadraticCurveTo(-18, -23, 0, -23.5);
    ctx.quadraticCurveTo(18, -23, 18.5, -5);
    ctx.quadraticCurveTo(12, -14.5, 0, -13.8);
    ctx.quadraticCurveTo(-12, -14.5, -18.5, -5);
    ctx.closePath();
  }
  ctx.fill();

  // Glossy hair highlight ridge
  ctx.strokeStyle = look.hairHighlight;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, -18.5);
  ctx.quadraticCurveTo(0, -21.2, 9.5, -17.5);
  ctx.stroke();

  // 4e. Expressive Eyes (White Sclera + Rich Iris + Crisp White Catchlight + Smooth Blink!)
  const eyeOffsetX = dir * 1.2;
  const leftEyeX = -6.8 + eyeOffsetX;
  const rightEyeX = 6.8 + eyeOffsetX;
  const eyeY = -1.2;
  const openRatio = Math.max(0.08, 1 - pose.blinkAmount * 0.92);

  for (const ex of [leftEyeX, rightEyeX]) {
    if (pose.blinkAmount > 0.72) {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 0.8, 3.6, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      // Bright white sclera
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 3.9, 3.5 * openRatio, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris
      const ix = ex + pose.eyeLookX * 0.72;
      const iy = eyeY + pose.eyeLookY * 0.48;
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(ix, iy, 2.15 * Math.min(1, openRatio + 0.15), 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(ix, iy, 1.05 * Math.min(1, openRatio + 0.15), 0, Math.PI * 2);
      ctx.fill();

      // Bright Pure-White Catchlight Dot
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ix - 0.8, iy - 0.85, 0.88, 0, Math.PI * 2);
      ctx.fill();

      // Subtle upper eyelid contour
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 0.4, 3.95, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  }

  // 4f. Ultra-Thin Analytical Glasses (Analyst Only — Zero Eye Obstruction!)
  if (look.hasGlasses) {
    ctx.strokeStyle = isLight ? '#334155' : '#CBD5E1';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.roundRect(leftEyeX - 5.4, eyeY - 4.7, 10.8, 9.0, 3.2);
    ctx.roundRect(rightEyeX - 5.4, eyeY - 4.7, 10.8, 9.0, 3.2);
    ctx.fill();
    ctx.stroke();
    // Bridge
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 5.4, eyeY - 0.8);
    ctx.lineTo(rightEyeX - 5.4, eyeY - 0.8);
    ctx.stroke();
  }

  // 4g. Arched Expressive Eyebrows
  const browY = eyeY - 6.2 - pose.browLift * 1.1;
  ctx.strokeStyle = look.hairBase;
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leftEyeX - 3.8, browY + 0.6);
  ctx.quadraticCurveTo(leftEyeX, browY - 1.5, leftEyeX + 3.8, browY + (pose.browLift < 0 ? 1.1 : 0.2));
  ctx.moveTo(rightEyeX - 3.8, browY + (pose.browLift < 0 ? 1.1 : 0.2));
  ctx.quadraticCurveTo(rightEyeX, browY - 1.5, rightEyeX + 3.8, browY + 0.6);
  ctx.stroke();

  // 4h. Delicate Sculpted Nose
  ctx.strokeStyle = 'rgba(130, 74, 48, 0.52)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(eyeOffsetX + 0.2, eyeY + 3.2);
  ctx.quadraticCurveTo(eyeOffsetX + dir * 2.1, eyeY + 6.4, eyeOffsetX - dir * 0.4, eyeY + 7.2);
  ctx.stroke();

  // 4i. Warm Expressive Smiling Mouth
  const mouthY = 10.2;
  const mouthW = 4.6 + pose.smileAmount * 2.4;
  const curveDrop = 1.8 + pose.smileAmount * 2.6;
  ctx.strokeStyle = '#88353B';
  ctx.lineWidth = 1.85;
  ctx.beginPath();
  ctx.moveTo(eyeOffsetX - mouthW, mouthY);
  ctx.quadraticCurveTo(eyeOffsetX, mouthY + curveDrop, eyeOffsetX + mouthW, mouthY);
  ctx.stroke();

  if (pose.smileAmount > 0.86) {
    // Cheerful subtle smile highlight during Signed Verdict
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.moveTo(eyeOffsetX - mouthW + 1.4, mouthY + 0.4);
    ctx.quadraticCurveTo(eyeOffsetX, mouthY + curveDrop - 0.5, eyeOffsetX + mouthW - 1.4, mouthY + 0.4);
    ctx.closePath();
    ctx.fill();
  }

  // 4j. Single-Ear Comms Headset + Glowing Boom Mic (Analyst)
  if (look.hasHeadset) {
    const earSide = -dir * 18.5;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(earSide - 2.6, -4.5, 5.2, 11, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(earSide, 4);
    ctx.quadraticCurveTo(earSide * 0.72, 13.5, eyeOffsetX - dir * 6.5, 12.2);
    ctx.stroke();
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(eyeOffsetX - dir * 6.5, 12.2, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'butt';
  ctx.restore();
}

function drawArchitectStation(
  ctx: CanvasRenderingContext2D,
  isLight: boolean,
  isVi: boolean,
  phase: LivingWorldState['activePhase'],
  callout: string,
  pose: ActorPoseKinematics,
  accent: AccentColors,
  t: number
): void {
  const bx = 18;
  const by = 336;
  const bw = 238;
  const bh = 146;

  // Architectural Command Bay Deck
  ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(16, 21, 34, 0.92)';
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 11);
  ctx.fill();
  ctx.stroke();

  // Top Header Strip
  ctx.fillStyle = accent.solid;
  ctx.beginPath();
  ctx.arc(bx + 14, by + 14, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 8.2px "JetBrains Mono", monospace';
  ctx.fillStyle = isLight ? '#334155' : '#CBD5E1';
  ctx.fillText(isVi ? 'KIẾN TRÚC SƯ' : 'CHIEF ARCHITECT', bx + 23, by + 17);

  // Live Telemetry Callout Pill (Top-Right of Bay)
  const pillW = Math.min(126, Math.max(96, callout.length * 5.2 + 14));
  const pillX = bx + bw - pillW - 8;
  ctx.fillStyle = accent.softFill;
  ctx.strokeStyle = accent.glowStroke;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.roundRect(pillX, by + 6.5, pillW, 15.5, 7.5);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 7.4px "JetBrains Mono", monospace';
  ctx.fillStyle = accent.text;
  ctx.fillText(callout, pillX + pillW * 0.5, by + 16.8);
  ctx.restore();

  // Draw Seated Chief Risk & Compliance Architect (Left side of bay, facing +X right)
  drawHumanActor(
    ctx,
    bx + 56,
    by + bh - 4,
    pose,
    {
      facingRight: true,
      skinLight: '#F7D2B6',
      skinShadow: '#E3AD88',
      hairBase: '#271E1A',
      hairHighlight: '#5A473E',
      hairStyle: 'executive_part',
      jacketColor: isLight ? '#1E293B' : '#312E81',
      jacketLapel: isLight ? '#475569' : '#6366F1',
      shirtColor: '#F8FAFC',
      badgeCode: 'ARCH',
      hasGlasses: false,
      hasHeadset: false,
    },
    isLight,
    accent.solid
  );

  // Illuminated Graph-Audit Console Monitor (Right side of bay)
  const monX = bx + 146;
  const monY = by + 38;
  const monW = 82;
  const monH = 56;

  // Monitor stand
  ctx.fillStyle = isLight ? '#64748B' : '#475569';
  ctx.fillRect(monX + monW * 0.5 - 4, monY + monH, 8, 12);

  // Monitor bezel
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = accent.glowStroke;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(monX, monY, monW, monH, 6);
  ctx.fill();
  ctx.stroke();

  // Monitor live screen contents
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(monX + 4, monY + 4, monW - 8, monH - 8, 3.5);
  ctx.fill();

  // Phase-reactive mini policy bars on monitor
  for (let b = 0; b < 5; b += 1) {
    const barH = 12 + ((Math.sin(t * 2.8 + b * 1.1) + 1) * 0.5) * 20;
    ctx.fillStyle =
      phase === 'signed_verdict'
        ? '#34D399'
        : phase === 'contradiction_probe' && b === 2
          ? '#FBBF24'
          : '#818CF8';
    ctx.beginPath();
    ctx.roundRect(monX + 9 + b * 13.2, monY + monH - 10 - barH, 8.2, barH, 2);
    ctx.fill();
  }

  // Illuminated Angled Audit Desk Surface
  ctx.fillStyle = isLight ? '#E2E8F0' : '#1E293B';
  ctx.strokeStyle = accent.glowStroke;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(bx + 86, by + 104, 144, 36, 7);
  ctx.fill();
  ctx.stroke();

  // Glowing desk top edge strip
  ctx.fillStyle = accent.solid;
  ctx.fillRect(bx + 92, by + 105, 132, 2.5);

  // Illuminated Keyboard & Merkle Seal Pad on Desk
  ctx.fillStyle = isLight ? '#CBD5E1' : '#0F172A';
  ctx.beginPath();
  ctx.roundRect(bx + 94, by + 113, 60, 16, 3);
  ctx.fill();
  // Keyboard key light dots
  ctx.fillStyle = accent.bright;
  for (let k = 0; k < 6; k += 1) {
    ctx.fillRect(bx + 99 + k * 8.8, by + 117, 5.8, 3);
    ctx.fillRect(bx + 101 + k * 8.8, by + 123, 5, 3);
  }

  // Merkle Seal Pad (glows emerald when pressed in Signed Verdict)
  const padX = bx + 190;
  const padY = by + 121;
  ctx.fillStyle = phase === 'signed_verdict' ? 'rgba(16, 185, 129, 0.28)' : accent.softFill;
  ctx.strokeStyle = phase === 'signed_verdict' ? '#10B981' : accent.solid;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(padX, padY, 20, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (phase === 'signed_verdict') {
    const ring = (t * 1.4) % 1;
    ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - ring).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(padX, padY, 20 + ring * 18, 9.5 + ring * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Articulated Arms & Hands (typing / adjudicating / pressing seal)
  const shoulderL = { x: bx + 76, y: by + 94 + pose.breathY };
  const handL = { x: bx + 132 + pose.leftHandOffsetX, y: by + 115 + pose.leftHandOffsetY };
  const shoulderR = { x: bx + 44, y: by + 98 + pose.breathY };
  const handR = {
    x: (phase === 'signed_verdict' ? bx + 184 : bx + 114) + pose.rightHandOffsetX,
    y: by + 120 + pose.rightHandOffsetY,
  };

  drawArticulatedArm(ctx, shoulderL.x, shoulderL.y, handL.x, handL.y, isLight ? '#1E293B' : '#312E81', '#F0C09E');
  drawArticulatedArm(ctx, shoulderR.x, shoulderR.y, handR.x, handR.y, isLight ? '#283548' : '#3730A3', '#F7D2B6');

  // Floating Holo Rule Chips above Architect's raised left hand during Policy Adjudicate
  if (pose.pointingIntensity > 0.5) {
    ctx.fillStyle = accent.softFill;
    ctx.strokeStyle = accent.solid;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(handL.x - 16, handL.y - 26, 44, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 7.2px "JetBrains Mono", monospace';
    ctx.fillStyle = accent.text;
    ctx.fillText('RULE 6/6', handL.x - 12, handL.y - 16);
  }
}

function drawAnalystStation(
  ctx: CanvasRenderingContext2D,
  isLight: boolean,
  isVi: boolean,
  phase: LivingWorldState['activePhase'],
  callout: string,
  pose: ActorPoseKinematics,
  accent: AccentColors,
  t: number
): void {
  const bx = 966;
  const by = 336;
  const bw = 238;
  const bh = 146;

  // Architectural Command Bay Deck
  ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(16, 21, 34, 0.92)';
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 11);
  ctx.fill();
  ctx.stroke();

  // Live Telemetry Callout Pill (Top-Left of Bay)
  const pillW = Math.min(120, Math.max(92, callout.length * 5.2 + 14));
  const pillX = bx + 8;
  ctx.fillStyle = accent.softFill;
  ctx.strokeStyle = accent.glowStroke;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.roundRect(pillX, by + 6.5, pillW, 15.5, 7.5);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 7.4px "JetBrains Mono", monospace';
  ctx.fillStyle = accent.text;
  ctx.fillText(callout, pillX + pillW * 0.5, by + 16.8);
  ctx.restore();

  // Right Role Header
  ctx.save();
  ctx.textAlign = 'right';
  ctx.font = '700 8.2px "JetBrains Mono", monospace';
  ctx.fillStyle = isLight ? '#334155' : '#CBD5E1';
  ctx.fillText(isVi ? 'CHUYÊN GIA DÒ' : 'VERIFY ANALYST', bx + bw - 22, by + 17);
  ctx.restore();

  ctx.fillStyle = accent.solid;
  ctx.beginPath();
  ctx.arc(bx + bw - 13, by + 14, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Draw Seated Adversarial Verification Analyst (Right side of bay, facing -X left toward DAG)
  drawHumanActor(
    ctx,
    bx + bw - 56,
    by + bh - 4,
    pose,
    {
      facingRight: false,
      skinLight: '#F8D6BD',
      skinShadow: '#E4B18D',
      hairBase: '#3A1F1D',
      hairHighlight: '#7C4742',
      hairStyle: 'swept_bun',
      jacketColor: isLight ? '#0F766E' : '#115E59',
      jacketLapel: isLight ? '#14B8A6' : '#2DD4BF',
      shirtColor: '#F8FAFC',
      badgeCode: 'ANL',
      hasGlasses: true,
      hasHeadset: true,
    },
    isLight,
    accent.solid
  );

  // Illuminated Counter-Example Probe Monitor (Left side of bay)
  const monX = bx + 10;
  const monY = by + 38;
  const monW = 82;
  const monH = 56;

  ctx.fillStyle = isLight ? '#64748B' : '#475569';
  ctx.fillRect(monX + monW * 0.5 - 4, monY + monH, 8, 12);

  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = accent.glowStroke;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(monX, monY, monW, monH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(monX + 4, monY + 4, monW - 8, monH - 8, 3.5);
  ctx.fill();

  // Live Probe Oscilloscope Waveform inside Analyst Monitor
  ctx.strokeStyle =
    phase === 'contradiction_probe'
      ? '#FBBF24'
      : phase === 'signed_verdict'
        ? '#34D399'
        : '#38BDF8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i <= 16; i += 1) {
    const wx = monX + 9 + (i / 16) * (monW - 18);
    const amp = phase === 'contradiction_probe' ? 13 : 7;
    const wy =
      monY +
      monH * 0.5 +
      Math.sin(i * 0.8 + t * (phase === 'contradiction_probe' ? 6.5 : 3.2)) * amp;
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();

  // Illuminated Angled Probe Console Surface
  ctx.fillStyle = isLight ? '#E2E8F0' : '#1E293B';
  ctx.strokeStyle = accent.glowStroke;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(bx + 8, by + 104, 144, 36, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent.solid;
  ctx.fillRect(bx + 14, by + 105, 132, 2.5);

  // Probe Touchpad + Matrix Keys
  ctx.fillStyle = isLight ? '#CBD5E1' : '#0F172A';
  ctx.beginPath();
  ctx.roundRect(bx + 84, by + 113, 60, 16, 3);
  ctx.fill();
  ctx.fillStyle = accent.bright;
  for (let k = 0; k < 6; k += 1) {
    ctx.fillRect(bx + 89 + k * 8.8, by + 117, 5.8, 3);
    ctx.fillRect(bx + 91 + k * 8.8, by + 123, 5, 3);
  }

  // Mini Radar Scope Pad on left of desk
  const rcx = bx + 44;
  const rcy = by + 121;
  ctx.strokeStyle = accent.solid;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(rcx, rcy, 19, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = accent.softFill;
  ctx.fill();

  // Articulated Arms + Glowing Verification Probe Stylus
  const shoulderL = { x: bx + bw - 74, y: by + 94 + pose.breathY };
  const handL = { x: bx + bw - 122 + pose.leftHandOffsetX * 0.7, y: by + 114 + pose.leftHandOffsetY * 0.8 };
  const shoulderR = { x: bx + bw - 44, y: by + 98 + pose.breathY };
  const handR = { x: bx + bw - 108 + pose.rightHandOffsetX, y: by + 121 + pose.rightHandOffsetY };

  drawArticulatedArm(ctx, shoulderL.x, shoulderL.y, handL.x, handL.y, isLight ? '#0F766E' : '#115E59', '#F2C5A5');
  drawArticulatedArm(ctx, shoulderR.x, shoulderR.y, handR.x, handR.y, isLight ? '#0D9488' : '#0F766E', '#F8D6BD');

  // Glowing Verification Stylus in Analyst's Left Hand when probing or signing
  if (pose.pointingIntensity > 0.5 || pose.sealPressIntensity > 0.5) {
    const tipX = handL.x - 14;
    const tipY = handL.y - 10;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(handL.x + 3, handL.y + 2);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Glowing stylus emitter tip + crisp diagnostic ripple ring
    const tipColor = phase === 'contradiction_probe' ? '#F59E0B' : '#10B981';
    ctx.fillStyle = tipColor;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.6, 0, Math.PI * 2);
    ctx.fill();

    const pulseR = 6 + ((t * 1.8) % 1) * 10;
    ctx.strokeStyle =
      phase === 'contradiction_probe'
        ? `rgba(245, 158, 11, ${(0.85 - ((t * 1.8) % 1) * 0.7).toFixed(2)})`
        : `rgba(16, 185, 129, ${(0.85 - ((t * 1.8) % 1) * 0.7).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(tipX, tipY, pulseR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

function drawArticulatedArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  sleeveColor: string,
  handSkin: string
): void {
  const elbowX = (sx + hx) * 0.5;
  const elbowY = Math.max(sy, hy) + 9;

  ctx.strokeStyle = sleeveColor;
  ctx.lineWidth = 9.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(elbowX, elbowY, hx, hy);
  ctx.stroke();

  // Crisp cuff trim
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(hx, hy, 4.6, 0, Math.PI * 2);
  ctx.stroke();

  // Sculpted hand
  ctx.fillStyle = handSkin;
  ctx.beginPath();
  ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'butt';
}

function drawVerificationCouriers(
  ctx: CanvasRenderingContext2D,
  isLight: boolean,
  livingWorld: LivingWorldState,
  edgeGeoms: Array<{ edge: DebuggerEdge; geom: DynamicEdgeGeometry }>,
  accent: AccentColors,
  t: number
): void {
  const geomMap = new Map<string, DynamicEdgeGeometry>();
  for (const item of edgeGeoms) {
    geomMap.set(item.edge.id, item.geom);
  }

  for (const courier of livingWorld.couriers) {
    const geom = geomMap.get(courier.edgeId);
    if (!geom) continue;

    const head = sampleBezierPoint(geom.curve, courier.t);
    const ahead = sampleBezierPoint(geom.curve, Math.min(1, courier.t + 0.015));
    const behind = sampleBezierPoint(geom.curve, Math.max(0, courier.t - 0.015));
    const angle = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);

    const roleColor =
      courier.role === 'probe'
        ? isLight
          ? '#D97706'
          : '#FBBF24'
        : courier.role === 'seal'
          ? isLight
            ? '#059669'
            : '#34D399'
          : courier.role === 'policy'
            ? isLight
              ? '#0D9488'
              : '#2DD4BF'
            : accent.solid;

    // 1. Tapered 3-node energy wake behind courier
    for (let w = 1; w <= 3; w += 1) {
      const wt = Math.max(0, courier.t - w * 0.026);
      const wp = sampleBezierPoint(geom.curve, wt);
      ctx.fillStyle = roleColor;
      ctx.globalAlpha = 0.44 - w * 0.11;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 4.2 - w * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Sculpted Courier Attestation Drone Hull
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(angle);

    // Soft orbital halo
    ctx.fillStyle = accent.softFill;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5 + Math.sin(t * 6 + courier.slotIndex) * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Swept chevron drone hull
    ctx.fillStyle = roleColor;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(10.5, 0);
    ctx.lineTo(-5.5, -7.2);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5.5, 7.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright photonic core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(1.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Crisp Floating Micro Telemetry Tag strictly outside midpoint edge-pill zone
    if ((courier.t > 0.12 && courier.t < 0.28) || (courier.t > 0.72 && courier.t < 0.88)) {
      const ty = head.y - 18;
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = roleColor;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(head.x - 24, ty - 7.5, 48, 13.5, 4);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '700 7.2px "JetBrains Mono", monospace';
      ctx.fillStyle = roleColor;
      ctx.fillText(courier.tag, head.x, ty + 2);
      ctx.restore();
    }
  }
}
