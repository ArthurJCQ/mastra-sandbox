import { LibSQLStore } from '@mastra/libsql';

import { DATABASE_URL, ENVIRONMENT } from '../constants/environments';

export const storage = new LibSQLStore({
  url: ENVIRONMENT === 'production' ? DATABASE_URL : ':memory:',
  authToken: ENVIRONMENT === 'production' ? process.env.DATABASE_AUTH_TOKEN : undefined,
});
