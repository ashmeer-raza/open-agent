import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from '../docs/openapi.js';

export function createDocsRouter(): Router {
  const router = Router();

  // GET /api/openapi.json
  router.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });

  // GET /api/docs
  router.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      customSiteTitle: 'QuietChat API Documentation',
      swaggerOptions: {
        persistAuthorization: true,
      },
    }),
  );

  return router;
}
