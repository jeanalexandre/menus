import createClient from 'openapi-fetch';
import { sessionState } from '../auth/session';
import type { paths } from './generated/schema';

/** Typed client; its types come from the OpenAPI document (npm run api:generate). */
export const api = createClient<paths>({ baseUrl: '/' });

// A session that ended while the page was open: back to the login screen.
api.use({
  onResponse({ response, schemaPath }) {
    if (response.status === 401 && schemaPath !== '/api/auth/login') {
      sessionState.authenticated = false;
      if (location.pathname !== '/connexion') location.assign('/connexion');
    }
  },
});
