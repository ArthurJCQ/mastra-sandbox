import { DefaultExporter, SamplingStrategyType } from '@mastra/core/ai-tracing';
import { Mastra } from '@mastra/core/mastra';
import { VercelDeployer } from '@mastra/deployer-vercel';

import { weatherAgent } from './agents/weather-agent';
import { ENVIRONMENT } from './constants/environments';
import { langfuseExporter } from './infrastructure/exporter';
import { logger } from './infrastructure/logger';
import { storage } from './infrastructure/storage';
import { mcpServer } from './mcp/mcp-server';
import { weatherWorkflow } from './workflows/weather-workflow';

export const mastra = new Mastra({
  workflows: { weatherWorkflow },
  agents: { weatherAgent },
  mcpServers: { mcpServer },
  storage,
  observability: {
    configs: {
      local: {
        serviceName: 'mastra',
        exporters: [new DefaultExporter()],
      },
      langfuse: {
        serviceName: 'mastra',
        sampling: { type: SamplingStrategyType.ALWAYS },
        exporters: [langfuseExporter],
      },
    },
    configSelector: () => {
      return ENVIRONMENT === 'production' ? 'langfuse' : 'local';
    },
  },
  logger,
  deployer: new VercelDeployer(),
});
