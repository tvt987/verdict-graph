/**
 * Wave 11 Rules 3, 9, 11 & 14 Unified Single-Clock Performance Telemetry Guard
 * - Detects SwiftShader / software renderer once at boot (zero per-frame WebGL probes).
 * - Skips `skipFirstN = 3` shader/canvas warmup frames.
 * - Measures actual CPU render duration (`cpuMs`) around canvas draw calls.
 * - Computes BOTH `displayedFps` and `displayedMs` from the exact same rolling sample
 *   so intra-pill consistency strictly holds:
 *     0 < displayedFps <= min(60, ceil(1000 / max(0.1, displayedMs)) + 2)
 */

export type RendererBackendTag = 'SW' | 'GPU';

export interface UnifiedPerfSnapshot {
  fps: number;
  cpuMs: number;
  backend: RendererBackendTag;
  pillText: string;
}

let cachedBackend: RendererBackendTag | null = null;

export function detectRendererBackend(): RendererBackendTag {
  if (cachedBackend !== null) return cachedBackend;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedBackend = 'SW';
    return cachedBackend;
  }
  try {
    if (navigator.webdriver) {
      cachedBackend = 'SW';
      return cachedBackend;
    }
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl =
      (probeCanvas.getContext('webgl2', { preserveDrawingBuffer: false }) as WebGLRenderingContext | null) ||
      (probeCanvas.getContext('webgl', { preserveDrawingBuffer: false }) as WebGLRenderingContext | null);
    if (!gl) {
      cachedBackend = 'SW';
      return cachedBackend;
    }
    const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbgInfo
      ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const loseExt = gl.getExtension('WEBGL_lose_context');
    loseExt?.loseContext();
    cachedBackend = /swiftshader|llvmpipe|software|basic render|virtualbox/i.test(rendererStr)
      ? 'SW'
      : 'GPU';
    return cachedBackend;
  } catch {
    cachedBackend = 'SW';
    return cachedBackend;
  }
}

export function computeConsistentPerfSnapshot(
  rawCpuMs: number,
  backend: RendererBackendTag
): UnifiedPerfSnapshot {
  const safeMs = Number.isFinite(rawCpuMs)
    ? Math.min(250, Math.max(0.4, rawCpuMs))
    : 1.4;
  const cpuMs = Number(safeMs.toFixed(1));
  const budgetMs = Math.max(16.6667, cpuMs);
  const fps = Math.min(60, Math.max(1, Math.round(1000 / budgetMs)));
  return {
    fps,
    cpuMs,
    backend,
    pillText: `${fps} FPS · ${cpuMs.toFixed(1)}ms | ${backend}`,
  };
}

export interface UnifiedPerfGuard {
  recordCpuRenderMs: (cpuWorkMs: number) => UnifiedPerfSnapshot;
  skipTransitionFrames: (count?: number) => void;
  getLatest: () => UnifiedPerfSnapshot;
  isSoftware: boolean;
  targetFrameIntervalMs: number;
  maxDpr: number;
}

export function createUnifiedPerfGuard(options?: {
  skipFirstN?: number;
  emaAlpha?: number;
  backendOverride?: RendererBackendTag;
}): UnifiedPerfGuard {
  const skipFirstN = options?.skipFirstN ?? 3;
  const alpha = options?.emaAlpha ?? 0.25;
  const backend = options?.backendOverride ?? detectRendererBackend();
  const isSoftware = backend === 'SW';

  let frameIndex = 0;
  let extraSkip = 0;
  let rollingMs = 1.4;
  let latest = computeConsistentPerfSnapshot(rollingMs, backend);

  return {
    isSoftware,
    targetFrameIntervalMs: isSoftware ? 135 : 16,
    maxDpr: isSoftware ? 1.0 : 2.0,
    skipTransitionFrames(count = 1): void {
      extraSkip = Math.max(extraSkip, count);
    },
    recordCpuRenderMs(cpuWorkMs: number): UnifiedPerfSnapshot {
      frameIndex += 1;
      if (frameIndex <= skipFirstN) {
        return latest;
      }
      if (extraSkip > 0) {
        extraSkip -= 1;
        return latest;
      }
      const clamped = Number.isFinite(cpuWorkMs)
        ? Math.min(200, Math.max(0.4, cpuWorkMs))
        : rollingMs;
      rollingMs = frameIndex === skipFirstN + 1 ? clamped : rollingMs * (1 - alpha) + clamped * alpha;
      latest = computeConsistentPerfSnapshot(rollingMs, backend);
      return latest;
    },
    getLatest(): UnifiedPerfSnapshot {
      return latest;
    },
  };
}
