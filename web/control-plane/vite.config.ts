import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DEEP_WORKBENCH_PATTERNS = [
  '/src/components/DeepWorkbench',
  '/src/components/GraphForensicsLab',
  '/src/components/PromptFirewallLab',
  '/src/components/RedTeamSandbox',
  '/src/components/ModelRoutingArena',
  '/src/components/FinOpsSimulatorPanel',
  '/src/components/TimeTravelPanel',
  '/src/components/WireInspector',
  '/src/components/DagWaterfallReplay',
  '/src/components/WorkflowDagBuilder',
  '/src/components/NodeInspectorModal',
  '/src/components/CommandPalette',
  '/src/components/EnterpriseLicenseModal',
  '/src/components/HitlBanner',
  '/src/components/VerdictOutputPanel',
  '/src/components/BreakpointInspectorBar',
  '/src/components/DualForkRacePanel',
  '/src/engine/modelRoutingEngine',
  '/src/engine/promptFirewallEngine',
  '/src/engine/finopsSimulator',
  '/src/engine/auditExport',
  '/src/engine/enterpriseQuote',
  '/src/engines/workflowBuilder',
];

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter((dep) => !dep.includes('workbench-deep') && !dep.includes('project-docs'));
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const n = id.split('\\').join('/');
          if (n.includes('/node_modules/')) {
            return 'react-vendor';
          }
          if (n.includes('/src/components/ProjectDocsDrawer') || n.includes('/docs/')) {
            return 'project-docs';
          }
          for (const pat of DEEP_WORKBENCH_PATTERNS) {
            if (n.includes(pat)) {
              return 'workbench-deep';
            }
          }
          if (
            n.includes('/src/components/ExecutionGraph') ||
            n.includes('/src/components/ScenarioDock') ||
            n.includes('/src/stage/')
          ) {
            return 'graph-stage';
          }
          if (
            n.includes('/src/engine/') ||
            n.includes('/src/engines/') ||
            n.includes('/src/i18n/')
          ) {
            return 'engines-core';
          }
          return undefined;
        },
      },
    },
  },
});
