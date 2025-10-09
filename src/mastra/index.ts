import { DefaultExporter, SamplingStrategyType } from '@mastra/core/ai-tracing';
import { Mastra } from '@mastra/core/mastra';
import { VercelDeployer } from '@mastra/deployer-vercel';

import { elevenBlogAgent } from './agents/eleven-blog-agent';
import { ENVIRONMENT } from './constants/environments';
import { langfuseExporter } from './infrastructure/exporter';
import { logger } from './infrastructure/logger';
import { storage } from './infrastructure/storage';
import { mcpServer } from './mcp/mcp-server';
import { embedElevenBlogWorkflow } from './workflows/embed-eleven-blog-workflow';

export const mastra = new Mastra({
  workflows: { embedElevenBlogWorkflow },
  agents: { elevenBlogAgent },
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
