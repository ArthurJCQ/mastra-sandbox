import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

import { getForecast } from '../lib/weather-service';

export const forecastTool = createTool({
  id: 'get-forecast',
  description: 'Get weather forecast (min/max temperature, precipitation chance, and condition) for a location',
  inputSchema: z.object({
    location: z.string().describe('City name'),
  }),
  outputSchema: z.object({
    date: z.string().describe('ISO timestamp of the forecast retrieval'),
    maxTemp: z.number().describe('Maximum forecasted temperature (°C)'),
    minTemp: z.number().describe('Minimum forecasted temperature (°C)'),
    condition: z.string().describe('Weather condition description'),
    precipitationChance: z.number().describe('Maximum precipitation probability (%)'),
    location: z.string().describe('Resolved location name'),
  }),
  execute: ({ context }) => {
    return getForecast(context.location);
  },
});
