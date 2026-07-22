import { handle } from '@hono/node-server/vercel';
import { app } from '../src/app.js';

export const config = { maxDuration: 60, api: { bodyParser: false } };
export default handle(app);
