import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openApiDocument } from './openapi.js';

const routeFiles = [
  { file: '../routes/auth.routes.ts', prefix: '/api/auth' },
  { file: '../routes/chat.routes.ts', prefix: '/api/conversation' },
  { file: '../routes/prompt.routes.ts', prefix: '/api/prompts' },
  { file: '../routes/tool.routes.ts', prefix: '/api/tools' },
  { file: '../routes/usage.routes.ts', prefix: '/api/usage' },
  { file: '../routes/import.routes.ts', prefix: '/api/import' },
];

const methods = ['get', 'post', 'put', 'patch', 'delete'];

function normalizePath(path: string): string {
  return path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}

function getExpressRoutes(): Set<string> {
  const routes = new Set<string>();

  for (const routeFile of routeFiles) {
    const source = readFileSync(new URL(routeFile.file, import.meta.url), 'utf8');

    const routePattern = /router\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g;

    for (const match of source.matchAll(routePattern)) {
      const method = match[1];
      const routePath = match[2];

      routes.add(`${method} ${normalizePath(`${routeFile.prefix}${routePath === '/' ? '' : routePath}`)}`);
    }
  }

  const appSource = readFileSync(new URL('../app.ts', import.meta.url), 'utf8');

  if (/app\.get\(\s*['"]\/api\/health['"]/.test(appSource)) {
    routes.add('get /api/health');
  }

  return routes;
}

function getDocumentedRoutes(): Set<string> {
  const routes = new Set<string>();

  for (const [path, operations] of Object.entries(openApiDocument.paths)) {
    for (const method of methods) {
      if (method in operations) {
        routes.add(`${method} ${path}`);
      }
    }
  }

  return routes;
}

describe('OpenAPI documentation', () => {
  it('documents every Express API route', () => {
    const expressRoutes = getExpressRoutes();
    const documentedRoutes = getDocumentedRoutes();

    const missing = [...expressRoutes].filter((route) => !documentedRoutes.has(route));

    const undocumented = [...documentedRoutes].filter((route) => !expressRoutes.has(route));

    expect(missing, `Express routes missing from OpenAPI:\n${missing.join('\n')}`).toEqual([]);

    expect(undocumented, `OpenAPI routes not found in Express:\n${undocumented.join('\n')}`).toEqual([]);
  });

  it('uses OpenAPI 3.1', () => {
    expect(openApiDocument.openapi).toBe('3.1.0');
  });

  it('defines bearer authentication', () => {
    expect(openApiDocument.components.securitySchemes.bearerAuth).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
  });

  it('documents both streaming endpoints', () => {
    expect(openApiDocument.paths['/api/conversation']?.post).toBeDefined();

    expect(openApiDocument.paths['/api/conversation/{conversationId}/regenerate']?.post).toBeDefined();
  });
});
