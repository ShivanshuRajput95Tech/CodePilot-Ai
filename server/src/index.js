import { env } from './config/env.js';
import { assertConfigured, logger } from './middleware/requestContext.js';
import { createApp } from './app.js';

assertConfigured();

const app = createApp();
app.listen(env.port, () => logger.info({ port: env.port }, `API server running at http://localhost:${env.port}`));
