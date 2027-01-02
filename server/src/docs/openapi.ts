const bearerAuth = [{ bearerAuth: [] }];

const jsonBody = (schema: object, description = 'Request payload') => ({
  required: true,
  description,
  content: {
    'application/json': { schema },
  },
});

const objectSchema = (properties: Record<string, object>, required: string[] = []) => ({
  type: 'object',
  properties,
  ...(required.length ? { required } : {}),
  additionalProperties: false,
});

const stringSchema = { type: 'string' };
const booleanSchema = { type: 'boolean' };
const stringArraySchema = { type: 'array', items: stringSchema };

const successResponse = {
  type: 'object',
  properties: {
    success: { type: 'boolean', example: true },
    message: stringSchema,
    data: { type: 'object', additionalProperties: true },
  },
  required: ['success', 'message', 'data'],
};

const errorResponse = {
  type: 'object',
  properties: {
    success: { type: 'boolean', example: false },
    message: stringSchema,
    error: {
      type: 'object',
      properties: {
        code: stringSchema,
        details: { type: 'array', items: { type: 'object' } },
      },
      required: ['code', 'details'],
    },
  },
  required: ['success', 'message', 'error'],
};

const responses = {
  '200': {
    description: 'Successful response',
    content: { 'application/json': { schema: successResponse } },
  },
  '400': {
    description: 'Invalid request',
    content: { 'application/json': { schema: errorResponse } },
  },
  '401': {
    description: 'Authentication required or invalid credentials',
    content: { 'application/json': { schema: errorResponse } },
  },
  '404': {
    description: 'Resource not found',
    content: { 'application/json': { schema: errorResponse } },
  },
  '500': {
    description: 'Internal server error',
    content: { 'application/json': { schema: errorResponse } },
  },
};

const auth = (summary: string, requestBody?: object) => ({
  tags: ['Authentication'],
  summary,
  ...(requestBody ? { requestBody } : {}),
  responses,
});

const conversation = (summary: string, requestBody?: object, streaming = false) => ({
  tags: ['Conversations'],
  summary,
  security: bearerAuth,
  ...(requestBody ? { requestBody } : {}),
  responses: streaming
    ? {
        '200': {
          description: 'Server-Sent Events stream. Each event contains a JSON data payload.',
          content: {
            'text/event-stream': {
              schema: { type: 'string' },
              example:
                'event: token\ndata: {"text":"Hello"}\n\nevent: done\ndata: {"messageId":"...","text":"Hello","toolsUsed":[],"toolSteps":[]}\n\n',
            },
          },
        },
        '400': responses['400'],
        '401': responses['401'],
      }
    : responses,
});

export const openApiDocument = {
  openapi: '3.1.0',

  info: {
    title: 'QuietChat API',
    version: '1.0.0',
    description:
      'Interactive API documentation for QuietChat. Authenticate using a bearer access token to try protected endpoints.',
  },

  servers: [{ url: '/', description: 'Current server' }],

  tags: [
    { name: 'Health', description: 'API health checks' },
    { name: 'Authentication', description: 'Registration, login and account management' },
    { name: 'Conversations', description: 'Chat conversations and message operations' },
    { name: 'Prompts', description: 'Saved prompts' },
    { name: 'Tools', description: 'Available tools' },
    { name: 'Usage', description: 'Usage statistics' },
    { name: 'Import', description: 'Conversation import' },
  ],

  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste your access token obtained from the login or registration endpoint.',
      },
    },
    schemas: {
      SuccessResponse: successResponse,
      ErrorResponse: errorResponse,
      ServerSentEvent: {
        oneOf: [
          {
            type: 'object',
            description: 'A text token from the assistant.',
            properties: {
              text: { type: 'string' },
            },
            required: ['text'],
          },
          {
            type: 'object',
            description: 'A tool execution started or finished.',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              status: {
                type: 'string',
                enum: ['started', 'finished'],
              },
              input: { type: 'string' },
            },
            required: ['id', 'name', 'status'],
          },
          {
            type: 'object',
            description: 'The completed assistant response.',
            properties: {
              messageId: { type: 'string' },
              text: { type: 'string' },
              toolsUsed: {
                type: 'array',
                items: { type: 'string' },
              },
              toolSteps: {
                type: 'array',
                items: { type: 'object' },
              },
              usage: { type: 'object' },
              sources: {
                type: 'array',
                items: { type: 'object' },
              },
            },
            required: ['messageId', 'text', 'toolsUsed', 'toolSteps'],
          },
          {
            type: 'object',
            description: 'Conversation information.',
            properties: {
              conversationId: { type: 'string' },
              title: { type: 'string' },
            },
            required: ['conversationId', 'title'],
          },
          {
            type: 'object',
            description: 'Sources returned by the assistant.',
            properties: {
              sources: {
                type: 'array',
                items: { type: 'object' },
              },
            },
            required: ['sources'],
          },
          {
            type: 'object',
            description: 'Updated conversation title.',
            properties: {
              conversationId: { type: 'string' },
              title: { type: 'string' },
            },
            required: ['conversationId', 'title'],
          },
          {
            type: 'object',
            description: 'Suggested follow-up questions.',
            properties: {
              conversationId: { type: 'string' },
              messageId: { type: 'string' },
              suggestions: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['conversationId', 'messageId', 'suggestions'],
          },
          {
            type: 'object',
            description: 'An error during streaming.',
            properties: {
              message: { type: 'string' },
            },
            required: ['message'],
          },
        ],
      },
    },
  },

  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Check API and database health',
        security: [],
        responses: {
          '200': responses['200'],
          '503': {
            description: 'Database unavailable',
            content: { 'application/json': { schema: errorResponse } },
          },
        },
      },
    },

    '/api/auth/register': {
      post: auth(
        'Register a new account',
        jsonBody(
          objectSchema({ name: stringSchema, email: stringSchema, password: stringSchema }, [
            'name',
            'email',
            'password',
          ]),
        ),
      ),
    },
    '/api/auth/login': {
      post: auth(
        'Sign in to an account',
        jsonBody(objectSchema({ email: stringSchema, password: stringSchema }, ['email', 'password'])),
      ),
    },
    '/api/auth/google': {
      get: {
        ...auth('Start Google OAuth sign-in'),
        responses: { '302': { description: 'Redirect to Google' } },
      },
    },
    '/api/auth/google/callback': {
      get: {
        ...auth('Complete Google OAuth sign-in'),
        parameters: [
          { name: 'code', in: 'query', schema: stringSchema },
          { name: 'state', in: 'query', schema: stringSchema },
        ],
      },
    },
    '/api/auth/refresh': {
      post: auth('Refresh access token using the refresh cookie'),
    },
    '/api/auth/logout': {
      post: auth('Log out and clear the refresh cookie'),
    },
    '/api/auth/me': {
      get: { ...auth('Get current account'), security: bearerAuth },
      patch: {
        ...auth('Update current account', jsonBody(objectSchema({ name: stringSchema }))),
        security: bearerAuth,
      },
    },
    '/api/auth/change-password': {
      post: {
        ...auth(
          'Change account password',
          jsonBody(
            objectSchema({ currentPassword: stringSchema, newPassword: stringSchema }, [
              'currentPassword',
              'newPassword',
            ]),
          ),
        ),
        security: bearerAuth,
      },
    },
    '/api/auth/me/instructions': {
      get: { ...auth('Get user instructions'), security: bearerAuth },
      put: {
        ...auth(
          'Update user instructions',
          jsonBody(objectSchema({ about: stringSchema, style: stringSchema })),
        ),
        security: bearerAuth,
      },
    },
    '/api/auth/me/export': {
      get: { ...auth('Export current user data'), security: bearerAuth },
    },

    '/api/conversation': {
      get: {
        ...conversation('List conversations'),
        parameters: [{ name: 'archived', in: 'query', schema: booleanSchema }],
      },
      post: conversation(
        'Send a message and receive a streaming response',
        jsonBody(
          objectSchema(
            {
              content: stringSchema,
              conversationId: stringSchema,
              disabledTools: stringArraySchema,
              style: stringSchema,
            },
            ['content'],
          ),
        ),
        true,
      ),
    },
    '/api/conversation/search': {
      get: conversation('Search conversations'),
    },
    '/api/conversation/{conversationId}': {
      get: {
        ...conversation('Get a conversation'),
        parameters: [{ name: 'conversationId', in: 'path', required: true, schema: stringSchema }],
      },
      patch: {
        ...conversation('Rename a conversation', jsonBody(objectSchema({ title: stringSchema }))),
        parameters: [{ name: 'conversationId', in: 'path', required: true, schema: stringSchema }],
      },
    },
    '/api/conversation/{conversationId}/regenerate': {
      post: {
        ...conversation('Regenerate the last assistant response', undefined, true),
        parameters: [{ name: 'conversationId', in: 'path', required: true, schema: stringSchema }],
      },
    },
    '/api/conversation/{conversationId}/pin': {
      patch: {
        ...conversation('Pin or unpin a conversation', jsonBody(objectSchema({ pinned: booleanSchema }))),
        parameters: [{ name: 'conversationId', in: 'path', required: true, schema: stringSchema }],
      },
    },
    '/api/conversation/{conversationId}/tools': {
      patch: {
        ...conversation(
          'Update disabled tools',
          jsonBody(objectSchema({ disabledTools: stringArraySchema })),
        ),
        parameters: [{ name: 'conversationId', in: 'path', required: true, schema: stringSchema }],
      },
    },
    '/api/conversation/{conversationId}/archive': {
      patch: {
        ...conversation(
          'Archive or unarchive a conversation',
          jsonBody(objectSchema({ archived: booleanSchema })),
        ),
        parameters: [{ name: 'conversationId', in: 'path', required: true, schema: stringSchema }],
      },
    },
    '/api/conversation/{conversationId}/style': {
      patch: {
        ...conversation(
          'Update conversation response style',
          jsonBody(objectSchema({ style: stringSchema })),
        ),
        parameters: [{ name: 'conversationId', in: 'path', required: true, schema: stringSchema }],
      },
    },
    '/api/conversation/{conversationId}/messages': {
      get: {
        ...conversation('List conversation messages'),
        parameters: [{ name: 'conversationId', in: 'path', required: true, schema: stringSchema }],
      },
    },
    '/api/conversation/{conversationId}/messages/{messageId}/feedback': {
      patch: {
        ...conversation(
          'Rate a message',
          jsonBody(objectSchema({ rating: stringSchema, reason: stringSchema }, ['rating'])),
        ),
        parameters: [
          { name: 'conversationId', in: 'path', required: true, schema: stringSchema },
          { name: 'messageId', in: 'path', required: true, schema: stringSchema },
        ],
      },
    },
    '/api/conversation/{conversationId}/messages/{messageId}/translate': {
      post: {
        ...conversation(
          'Translate a message',
          jsonBody(objectSchema({ language: stringSchema }, ['language'])),
        ),
        parameters: [
          { name: 'conversationId', in: 'path', required: true, schema: stringSchema },
          { name: 'messageId', in: 'path', required: true, schema: stringSchema },
        ],
      },
    },
    '/api/conversation/{conversationId}/messages/{messageId}/branch': {
      post: {
        ...conversation('Branch a conversation from a message'),
        parameters: [
          { name: 'conversationId', in: 'path', required: true, schema: stringSchema },
          { name: 'messageId', in: 'path', required: true, schema: stringSchema },
        ],
      },
    },

    '/api/prompts': {
      get: { tags: ['Prompts'], summary: 'List saved prompts', security: bearerAuth, responses },
      post: {
        tags: ['Prompts'],
        summary: 'Create a saved prompt',
        security: bearerAuth,
        requestBody: jsonBody(objectSchema({ name: stringSchema, text: stringSchema }, ['name', 'text'])),
        responses,
      },
    },
    '/api/prompts/{promptId}': {
      patch: {
        tags: ['Prompts'],
        summary: 'Update a saved prompt',
        security: bearerAuth,
        parameters: [{ name: 'promptId', in: 'path', required: true, schema: stringSchema }],
        requestBody: jsonBody(objectSchema({ name: stringSchema, text: stringSchema })),
        responses,
      },
      delete: {
        tags: ['Prompts'],
        summary: 'Delete a saved prompt',
        security: bearerAuth,
        parameters: [{ name: 'promptId', in: 'path', required: true, schema: stringSchema }],
        responses,
      },
    },

    '/api/tools': {
      get: { tags: ['Tools'], summary: 'List available tools', security: bearerAuth, responses },
    },

    '/api/usage': {
      get: { tags: ['Usage'], summary: 'Get usage history', security: bearerAuth, responses },
    },
    '/api/usage/today': {
      get: { tags: ['Usage'], summary: 'Get today’s usage', security: bearerAuth, responses },
    },

    '/api/import/conversation': {
      post: {
        tags: ['Import'],
        summary: 'Import a conversation',
        security: bearerAuth,
        requestBody: jsonBody(
          objectSchema({}, []),
          'Conversation import payload (maximum request size: 1 MB).',
        ),
        responses,
      },
    },
  },
} as const;
