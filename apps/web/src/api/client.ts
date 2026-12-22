import createClient from 'openapi-fetch';
import type { paths } from './generated/schema';

/** Typed client; its types come from the OpenAPI document (npm run api:generate). */
export const api = createClient<paths>({ baseUrl: '/' });
