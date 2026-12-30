import { Router } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiDocument } from '../docs/openapi.js';

/**
 * `/openapi.json` and the interactive `/docs`.
 *
 * Mounted in production too - unlike nutrilens, where these are dev-only. A
 * public API documentation site is an explicit requirement here, and there is
 * nothing to hide: the read endpoints are public and the spec documents only
 * the SHAPE of the ingest body, never a token.
 */
const openApiDocument = buildOpenApiDocument();

export const docsRouter = Router();

docsRouter.get('/openapi.json', (_req, res) => {
  res.json(openApiDocument);
});

// The global helmet() in main.ts sets a CSP with no 'unsafe-inline', which
// blocks Swagger UI's own bundled inline styles and its initialiser script -
// the page renders blank with only a console CSP violation to show for it.
// Re-applying helmet here overwrites the header for this path alone, leaving
// every other route's CSP untouched.
docsRouter.use(
  '/docs',
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
      },
    },
  }),
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    // Swagger UI's own colours fall under 4.5:1 for the method labels, version badges and links.
    customCss: `
      .swagger-ui .opblock .opblock-summary-method, .swagger-ui .info .title small.version-stamp,
      .swagger-ui .info .title small { color: #fff; text-shadow: none; }
      .swagger-ui .opblock.opblock-get .opblock-summary-method { background: #1b5fa8; }
      .swagger-ui .opblock.opblock-post .opblock-summary-method { background: #1d7a50; }
      .swagger-ui .opblock.opblock-put .opblock-summary-method { background: #8a5a00; }
      .swagger-ui .opblock.opblock-patch .opblock-summary-method { background: #0f6f63; }
      .swagger-ui .opblock.opblock-delete .opblock-summary-method { background: #b52626; }
      .swagger-ui .info .title small { background: #595f66; }
      .swagger-ui .info .title small.version-stamp { background: #1d7a50; }
      .swagger-ui .info a, .swagger-ui .info .renderedMarkdown a { color: #1b5fa8; }
    `,
  }),
);
