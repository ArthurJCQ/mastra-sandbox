import { createStep } from '@mastra/core/workflows';
import { z } from 'zod';

import { forecastSchema } from '../schemas/forecast-schema';
import { forecastTool } from '../tools/forecast-tool';

export const fetchWeatherForecast = createStep({
  id: 'fetch-weather-forecast',
  description: 'Fetches weather forecast for a given city',
  inputSchema: z.object({
    city: z.string().describe('The city to get the weather for'),
  }),
  outputSchema: forecastSchema,
  execute: ({ inputData, runtimeContext, tracingContext, suspend }) => {
    return forecastTool.execute({
      context: {
        location: inputData.city,
      },
      runtimeContext,
      tracingContext,
      suspend,
    });
  },
});
