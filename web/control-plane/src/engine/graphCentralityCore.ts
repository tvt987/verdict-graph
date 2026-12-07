/**
 * Lean T=0 Graph Centrality & Multi-Hop Taint Core
 * Split out of graphForensicsEngine.ts so ExecutionGraph only loads PageRank +
 * Multi-Hop Taint at T=0, keeping Kahn DAG / CP-02 RFC 6902 / Tarjan SCC /
 * Benford's Law strictly inside the lazy `workbench-deep` chunk.
 *
 * 1:1 parity locked against backend/verdict_api/forensics_engine.py via golden_vectors.json.
 */

export function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = val * factor;
  const floorVal = Math.floor(scaled);
  const diff = scaled - floorVal;
  if (Math.abs(diff - 0.5) <= 1e-9) {
    const even = floorVal % 2 === 0 ? floorVal : floorVal + 1;
    return Number((even / factor).toFixed(decimals));
  }
  return Number((Math.round(scaled) / factor).toFixed(decimals));
}

export interface DirectedWeightedEdge {
  source: string;
  target: string;
  weight?: number;
}

export interface PageRankResult {
  scores: Record<string, number>;
  top_node: string;
  top_score: number;
  iterations: number;
  converged: boolean;
}

export function computePageRankCentrality(
  nodes: string[],
  edges: DirectedWeightedEdge[],
  damping = 0.85,
  maxIterations = 200,
  tolerance = 1e-9
): PageRankResult {
  const uniqueNodes: string[] = [];
  const seen = new Set<string>();
  for (const nid of nodes) {
    if (!seen.has(nid)) {
      seen.add(nid);
      uniqueNodes.push(nid);
    }
  }

  const nCount = uniqueNodes.length;
  if (nCount === 0) {
    return { scores: {}, top_node: '', top_score: 0, iterations: 0, converged: true };
  }

  const outEdges: Record<string, Array<{ target: string; weight: number }>> = {};
  const outWeight: Record<string, number> = {};
  for (const u of uniqueNodes) {
    outEdges[u] = [];
    outWeight[u] = 0;
  }

  for (const e of edges) {
    const w = e.weight ?? 1.0;
    if (seen.has(e.source) && seen.has(e.target) && w > 0) {
      outEdges[e.source].push({ target: e.target, weight: w });
      outWeight[e.source] += w;
    }
  }

  let rank: Record<string, number> = {};
  for (const u of uniqueNodes) {
    rank[u] = 1.0 / nCount;
  }

  let converged = false;
  let iterations = 0;

  for (let it = 1; it <= maxIterations; it += 1) {
    iterations = it;
    let danglingMass = 0;
    for (const u of uniqueNodes) {
      if (outWeight[u] === 0) {
        danglingMass += rank[u];
      }
    }

    const baseVal = (1.0 - damping) / nCount + damping * (danglingMass / nCount);
    const nextRank: Record<string, number> = {};
    for (const u of uniqueNodes) {
      nextRank[u] = baseVal;
    }

    for (const u of uniqueNodes) {
      const ow = outWeight[u];
      if (ow > 0) {
        const ru = rank[u];
        for (const edge of outEdges[u]) {
          nextRank[edge.target] += damping * ru * (edge.weight / ow);
        }
      }
    }

    let l1Diff = 0;
    for (const u of uniqueNodes) {
      l1Diff += Math.abs(nextRank[u] - rank[u]);
    }
    rank = nextRank;
    if (l1Diff <= tolerance) {
      converged = true;
      break;
    }
  }

  const scores: Record<string, number> = {};
  for (const u of uniqueNodes) {
    scores[u] = roundTo(rank[u], 6);
  }

  let topNode = uniqueNodes[0];
  for (const u of uniqueNodes) {
    if (rank[u] > rank[topNode] || (rank[u] === rank[topNode] && u < topNode)) {
      topNode = u;
    }
  }

  return {
    scores,
    top_node: topNode,
    top_score: roundTo(rank[topNode], 6),
    iterations,
    converged,
  };
}

export interface TaintEdgeSpec {
  source: string;
  target: string;
  transmission?: number;
}

export interface TaintPropagationResult {
  taint_scores: Record<string, number>;
  quarantined_nodes: string[];
  compromised_nodes: string[];
  compromised_count: number;
  max_downstream_taint: number;
}

export function propagateMultiHopTaint(
  nodes: string[],
  edges: TaintEdgeSpec[],
  initialTaints: Record<string, number>,
  quarantineNodes: string[] = [],
  decay = 0.85,
  maxHops = 6
): TaintPropagationResult {
  const uniqueNodes: string[] = [];
  const seen = new Set<string>();
  for (const nid of nodes) {
    if (!seen.has(nid)) {
      seen.add(nid);
      uniqueNodes.push(nid);
    }
  }

  const qSet = new Set(quarantineNodes.filter((q) => seen.has(q)));
  const seedSet = new Set(
    Object.entries(initialTaints)
      .filter(([k, v]) => seen.has(k) && v > 0)
      .map(([k]) => k)
  );

  let taint: Record<string, number> = {};
  for (const u of uniqueNodes) {
    const raw = initialTaints[u] ?? 0;
    taint[u] = Math.max(0, Math.min(1, raw));
  }

  const validEdges = edges.filter(
    (e) => seen.has(e.source) && seen.has(e.target) && (e.transmission ?? 1.0) > 0
  );

  for (let hop = 0; hop < maxHops; hop += 1) {
    const nextTaint: Record<string, number> = { ...taint };
    let changed = false;
    for (const e of validEdges) {
      if (qSet.has(e.source)) continue;
      const trans = Math.max(0, Math.min(1, e.transmission ?? 1.0));
      const candidate = taint[e.source] * trans * decay;
      if (candidate > nextTaint[e.target] + 1e-12) {
        nextTaint[e.target] = Math.min(1.0, candidate);
        changed = true;
      }
    }
    taint = nextTaint;
    if (!changed) break;
  }

  const scores: Record<string, number> = {};
  for (const u of uniqueNodes) {
    scores[u] = roundTo(taint[u], 6);
  }

  const compromised = uniqueNodes
    .filter((u) => !qSet.has(u) && scores[u] >= 0.1)
    .sort();

  const downstreamScores = uniqueNodes
    .filter((u) => !qSet.has(u) && !seedSet.has(u))
    .map((u) => scores[u]);
  const maxDownstream = downstreamScores.length > 0 ? Math.max(...downstreamScores) : 0;

  return {
    taint_scores: scores,
    quarantined_nodes: Array.from(qSet).sort(),
    compromised_nodes: compromised,
    compromised_count: compromised.length,
    max_downstream_taint: roundTo(maxDownstream, 6),
  };
}
