import { createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

import { fetchWeatherForecast } from '../steps/fetch-weather-forecast';
import { planActivities } from '../steps/plan-activities';

export const weatherWorkflow = createWorkflow({
  id: 'weather-workflow',
  inputSchema: z.object({
    city: z.string().describe('The city to get the weather for'),
  }),
  outputSchema: z.object({
    activities: z.string(),
  }),
})
  .then(fetchWeatherForecast)
  .then(planActivities)
  .commit();
