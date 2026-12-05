import React from 'react';
import {
  DEBUGGER_NODE_H,
  DEBUGGER_NODE_W,
  DEBUGGER_VIEWBOX,
  FAULT_CATALOG,
  sampleBezierPoint,
  type DebuggerEdge,
  type DebuggerNode,
  type DebuggerNodeId,
  type DynamicEdgeGeometry,
  type FaultKind,
  type ProtocolPacket,
} from '../engines/interactiveGraphDebuggerEngine';
import type { StageVisualMode } from './verdictCanvasRenderer';

export interface StudioSvgPalette {
  indigo: string;
  emerald: string;
  amber: string;
  crimson: string;
  slate: string;
  wireIdle: string;
  cardFill: string;
  cardStroke: string;
  portFill: string;
  packetCore: string;
  pillBg: string;
  badgeBg: Record<DebuggerNode['status'], string>;
}

interface GraphOverlaySvgProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  isLight: boolean;
  palette: StudioSvgPalette;
  pan: { x: number; y: number };
  zoom: number;
  isDragging: boolean;
  draggingNodeId: DebuggerNodeId | null;
  hoveredEdgeId: string | null;
  selectedNodeId: DebuggerNodeId | null;
  pausedNodeId: DebuggerNodeId | null;
  armedFaultKind: FaultKind;
  firewallStrict: boolean;
  visualMode: StageVisualMode;
  nodeOrder: DebuggerNodeId[];
  nodes: Record<DebuggerNodeId, DebuggerNode>;
  edgeGeometries: Array<{ edge: DebuggerEdge; geometry: DynamicEdgeGeometry }>;
  geomByEdgeId: Record<string, DynamicEdgeGeometry>;
  packets: ProtocolPacket[];
  pagerankScores: Record<string, number>;
  onHoverEdge: (edgeId: string | null) => void;
  onInjectEdge: (edgeId: string) => void;
  onCanvasPointerDown: (e: React.PointerEvent<SVGSVGElement>) => void;
  onSvgPointerMove: (e: React.PointerEvent<SVGSVGElement>) => void;
  onSvgPointerUp: (e: React.PointerEvent<SVGSVGElement>) => void;
  onNodePointerDown: (e: React.PointerEvent<SVGGElement>, node: DebuggerNode) => void;
  onToggleBp: (e: React.MouseEvent, node: DebuggerNode) => void;
}

function edgeToneColor(tone: DebuggerEdge['tone'], p: StudioSvgPalette): string {
  if (tone === 'emerald') return p.emerald;
  if (tone === 'amber') return p.amber;
  if (tone === 'crimson') return p.crimson;
  return p.indigo;
}

export const GraphOverlaySvg: React.FC<GraphOverlaySvgProps> = (props) => {
  const {
    svgRef,
    isLight,
    palette,
    pan,
    zoom,
    isDragging,
    draggingNodeId,
    hoveredEdgeId,
    selectedNodeId,
    pausedNodeId,
    armedFaultKind,
    firewallStrict,
    visualMode,
    nodeOrder,
    nodes,
    edgeGeometries,
    geomByEdgeId,
    packets,
    pagerankScores,
    onHoverEdge,
    onInjectEdge,
    onCanvasPointerDown,
    onSvgPointerMove,
    onSvgPointerUp,
    onNodePointerDown,
    onToggleBp,
  } = props;

  const armedSpec = FAULT_CATALOG[armedFaultKind];

  return (
    <svg
      ref={svgRef}
      data-testid="execution-graph-svg"
      viewBox={`-10 -8 ${DEBUGGER_VIEWBOX.width + 20} ${DEBUGGER_VIEWBOX.height + 16}`}
      className={`absolute inset-0 h-full w-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      onPointerDown={onCanvasPointerDown}
      onPointerMove={onSvgPointerMove}
      onPointerUp={onSvgPointerUp}
      onPointerCancel={onSvgPointerUp}
    >
      <defs>
        {([
          ['indigo', palette.indigo],
          ['emerald', palette.emerald],
          ['amber', palette.amber],
          ['crimson', palette.crimson],
        ] as const).map(([name, fill]) => (
          <marker
            key={name}
            id={`v6-arrow-${name}`}
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={fill} />
          </marker>
        ))}
      </defs>

      <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
        {edgeGeometries.map(({ edge, geometry }) => {
          const isHovered = hoveredEdgeId === edge.id;
          const hasAttack = packets.some((p) => p.edgeId === edge.id && p.kind === 'attack');
          const hasWarn = packets.some(
            (p) =>
              p.edgeId === edge.id &&
              (p.kind === 'timeout' || p.kind === 'hallucination' || p.kind === 'critic_cycle')
          );
          const hoverColor = armedSpec.tone === 'crimson' ? palette.crimson : palette.amber;
          const strokeColor = hasAttack
            ? palette.crimson
            : hasWarn
              ? palette.amber
              : isHovered
                ? hoverColor
                : edgeToneColor(edge.tone, palette);
          const markerName = hasAttack
            ? 'crimson'
            : hasWarn
              ? 'amber'
              : isHovered
                ? armedSpec.tone
                : edge.tone;

          return (
            <g
              key={edge.id}
              data-edge-id={edge.id}
              data-edge-trigger="true"
              className="cursor-pointer"
              onMouseEnter={() => onHoverEdge(edge.id)}
              onMouseLeave={() => onHoverEdge(null)}
              onClick={() => onInjectEdge(edge.id)}
            >
              <path d={geometry.d} fill="none" stroke="transparent" strokeWidth={18} />
              <path
                d={geometry.d}
                fill="none"
                stroke={strokeColor}
                strokeWidth={hasAttack || isHovered ? 2.4 : 1.7}
                strokeDasharray={edge.cyclic ? '6 4' : undefined}
                markerEnd={`url(#v6-arrow-${markerName})`}
                opacity={0.92}
              />
              <circle cx={geometry.startPort.x} cy={geometry.startPort.y} r={3.6} fill={palette.portFill} stroke={strokeColor} strokeWidth={1.6} />
              <circle cx={geometry.endPort.x} cy={geometry.endPort.y} r={3.6} fill={palette.portFill} stroke={strokeColor} strokeWidth={1.6} />
            </g>
          );
        })}

        {packets.map((pkt) => {
          const geom = geomByEdgeId[pkt.edgeId];
          if (!geom) return null;
          const head = sampleBezierPoint(geom.curve, pkt.progress);
          const pktColor =
            pkt.kind === 'attack'
              ? palette.crimson
              : pkt.kind === 'timeout' || pkt.kind === 'hallucination' || pkt.kind === 'critic_cycle'
                ? palette.amber
                : pkt.kind === 'deflection'
                  ? palette.emerald
                  : palette.indigo;
          const badge =
            pkt.kind === 'attack'
              ? 'INJ-EXFIL-001'
              : pkt.kind === 'timeout'
                ? 'HTTP 429'
                : pkt.kind === 'hallucination'
                  ? 'UNGROUNDED'
                  : pkt.kind === 'critic_cycle'
                    ? 'RE-GROUND'
                    : pkt.kind === 'deflection'
                      ? 'SANITIZED'
                      : null;

          const showBadge = Boolean(badge) && (pkt.progress < 0.30 || pkt.progress > 0.70);

          return (
            <g key={pkt.id} data-testid={`packet-${pkt.kind}`} className="pointer-events-none">
              <circle cx={head.x} cy={head.y} r={4.2} fill={palette.packetCore} stroke={pktColor} strokeWidth={2.3} />
              {showBadge && (
                <g transform={`translate(${head.x}, ${head.y - 19})`}>
                  <rect x={-40} y={-8} width={80} height={15} rx={4} fill={pktColor} />
                  <text y={2.4} textAnchor="middle" fontSize="7.6" fontFamily="JetBrains Mono, monospace" fontWeight={700} fill="#FFFFFF">
                    {badge}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {edgeGeometries.map(({ edge, geometry }) => {
          const isHovered = hoveredEdgeId === edge.id;
          const hasAttack = packets.some((p) => p.edgeId === edge.id && p.kind === 'attack');
          const hasWarn = packets.some(
            (p) =>
              p.edgeId === edge.id &&
              (p.kind === 'timeout' || p.kind === 'hallucination' || p.kind === 'critic_cycle')
          );
          const hoverColor = armedSpec.tone === 'crimson' ? palette.crimson : palette.amber;
          const strokeColor = hasAttack
            ? palette.crimson
            : hasWarn
              ? palette.amber
              : isHovered
                ? hoverColor
                : edgeToneColor(edge.tone, palette);
          const pillText = isHovered ? 'INJECT' : edge.label;
          const pillW = Math.max(76, Math.round(pillText.length * 5.6 + 26));
          return (
            <g
              key={`pill-${edge.id}`}
              data-testid={`edge-inject-${edge.id}`}
              data-edge-trigger="true"
              transform={`translate(${geometry.labelX}, ${geometry.labelY})`}
              className="cursor-pointer"
              onMouseEnter={() => onHoverEdge(edge.id)}
              onMouseLeave={() => onHoverEdge(null)}
              onClick={() => onInjectEdge(edge.id)}
            >
              <rect
                x={-pillW / 2}
                y={-10}
                width={pillW}
                height={20}
                rx={10}
                fill={isHovered ? hoverColor : hasAttack ? palette.crimson : palette.pillBg}
                stroke={isHovered || hasAttack || hasWarn ? strokeColor : 'var(--vg-border)'}
                strokeWidth={isHovered || hasAttack ? 1.4 : 1}
              />
              <path
                d="M 1.2 -4.6 L -2.8 0.4 L 0.1 0.4 L -1.2 4.6 L 2.8 -0.4 L -0.1 -0.4 Z"
                transform={`translate(${-pillW / 2 + 11}, 0)`}
                fill={isHovered || hasAttack ? '#FFFFFF' : hasWarn ? palette.amber : strokeColor}
              />
              <text
                x={5}
                y={3.1}
                textAnchor="middle"
                fontSize="8.4"
                fontFamily="JetBrains Mono, monospace"
                fontWeight={700}
                fill={isHovered || hasAttack ? '#FFFFFF' : hasWarn ? palette.amber : isLight ? '#334155' : '#CBD5E1'}
              >
                {pillText}
              </text>
            </g>
          );
        })}

        {nodeOrder.map((nodeId) => {
          const node = nodes[nodeId];
          const isDraggingThis = draggingNodeId === node.id;
          const isSelected = selectedNodeId === node.id;
          const isPausedHere = pausedNodeId === node.id;
          const isShielding =
            node.id === 'owasp_firewall' && (node.shieldPulseTicks > 0 || visualMode === 'shockwave_intercept');
          const prVal = pagerankScores[node.id] ?? 0.14;

          const accentHex = isPausedHere
            ? palette.crimson
            : isShielding
              ? palette.emerald
              : node.status === 'degraded'
                ? palette.crimson
                : node.status === 'rerouted'
                  ? palette.amber
                  : node.id === 'owasp_firewall'
                    ? firewallStrict
                      ? palette.emerald
                      : palette.crimson
                    : node.id === 'critic_verifier'
                      ? palette.emerald
                      : palette.indigo;

          const statusLabel = isPausedHere
            ? 'PAUSED'
            : isShielding
              ? 'BLOCKED'
              : node.status === 'degraded'
                ? 'BREACH'
                : node.status === 'rerouted'
                  ? 'REROUTED'
                  : `PR ${prVal.toFixed(2)}`;

          return (
            <g
              key={node.id}
              data-debugger-node="true"
              data-testid={`debugger-node-${node.id}`}
              transform={`translate(${node.x}, ${node.y})`}
              onPointerDown={(e) => onNodePointerDown(e, node)}
              className={isDraggingThis ? 'cursor-grabbing' : 'cursor-grab'}
            >
              {isShielding && (
                <g transform={`translate(${DEBUGGER_NODE_W / 2}, -10)`}>
                  <rect x={-82} y={-7} width={164} height={14} rx={7} fill={palette.emerald} />
                  <text y={2.5} textAnchor="middle" fontSize="7.6" fontFamily="JetBrains Mono, monospace" fontWeight={700} fill="#FFFFFF">
                    BLOCKED · OWASP LLM01 · 0B
                  </text>
                </g>
              )}
              <rect
                width={DEBUGGER_NODE_W}
                height={DEBUGGER_NODE_H}
                rx={10}
                fill={palette.cardFill}
                stroke={isDraggingThis || isSelected || isPausedHere || isShielding ? accentHex : palette.cardStroke}
                strokeWidth={isDraggingThis || isPausedHere || isShielding ? 2.2 : isSelected ? 1.9 : 1.25}
              />
              <rect x={1} y={1} width={DEBUGGER_NODE_W - 2} height={3.6} rx={2} fill={accentHex} />
              <text x={12} y={22} fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight={700} fill={accentHex}>
                {node.index}
              </text>
              <rect x={30} y={10.5} width={66} height={16} rx={4} fill="var(--vg-surface)" stroke="var(--vg-border)" strokeWidth={0.9} />
              <text x={63} y={21.5} textAnchor="middle" fontSize="8.1" fontFamily="JetBrains Mono, monospace" fontWeight={700} fill="var(--vg-text-muted)">
                {node.protocol}
              </text>
              <g
                data-bp-button="true"
                data-testid={`node-bp-${node.id}`}
                transform={`translate(${DEBUGGER_NODE_W - 50}, 10.5)`}
                onClick={(e) => onToggleBp(e, node)}
                className="cursor-pointer"
              >
                <rect
                  width={39}
                  height={16}
                  rx={8}
                  fill={node.hasBreakpoint ? palette.crimson : isLight ? '#F8FAFC' : '#182032'}
                  stroke={node.hasBreakpoint ? palette.crimson : 'rgba(225, 29, 72, 0.36)'}
                  strokeWidth={1}
                />
                <circle cx={10} cy={8} r={3.1} fill={node.hasBreakpoint ? '#FFFFFF' : 'none'} stroke={node.hasBreakpoint ? '#FFFFFF' : palette.crimson} strokeWidth={1.3} />
                <text x={25.5} y={11} textAnchor="middle" fontSize="8.2" fontFamily="JetBrains Mono, monospace" fontWeight={700} fill={node.hasBreakpoint ? '#FFFFFF' : palette.crimson}>
                  BP
                </text>
              </g>
              <text x={12} y={44} fontSize="12.2" fontFamily="Space Grotesk, Inter, sans-serif" fontWeight={700} fill="var(--vg-text)">
                {node.title}
              </text>
              <text x={12} y={58} fontSize="9" fontFamily="Inter, sans-serif" fill="var(--vg-text-muted)">
                {node.subtitle}
              </text>
              <rect x={12} y={66} width={DEBUGGER_NODE_W - 24} height={16.5} rx={4} fill={palette.badgeBg[node.status]} />
              <text x={18} y={77.2} fontSize="8.2" fontFamily="JetBrains Mono, monospace" fontWeight={600} fill="var(--vg-text)">
                {node.modelLabel}
              </text>
              <text x={DEBUGGER_NODE_W - 18} y={77.2} textAnchor="end" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight={700} fill={accentHex}>
                {statusLabel}
              </text>
              <line x1={12} y1={88.5} x2={DEBUGGER_NODE_W - 12} y2={88.5} stroke="var(--vg-border)" strokeWidth={0.85} />
              <text x={12} y={101} fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight={700} fill={accentHex}>
                {node.latencyMs}ms
              </text>
              <text x={DEBUGGER_NODE_W / 2} y={101} textAnchor="middle" fontSize="8.8" fontFamily="JetBrains Mono, monospace" fill="var(--vg-text-muted)">
                {node.tokens.toLocaleString()} tok
              </text>
              <text x={DEBUGGER_NODE_W - 12} y={101} textAnchor="end" fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight={700} fill={palette.indigo}>
                ${node.costUsd.toFixed(4)}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
};
