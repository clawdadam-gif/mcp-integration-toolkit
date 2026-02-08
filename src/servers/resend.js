/**
 * Resend MCP Server
 * Provides email sending capabilities via MCP
 */

import { Resend } from 'resend';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../utils/logger.js';
import { validateEmail } from '../utils/validation.js';

const resend = new Resend(process.env.RESEND_API_KEY);

/**
 * Create and configure the Resend MCP server
 */
export async function createResendServer() {
  const server = new Server(
    {
      name: 'resend-mcp-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  /**
   * List available tools
   */
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'resend/send_email',
          description: 'Send a single email via Resend',
          inputSchema: {
            type: 'object',
            properties: {
              to: {
                type: 'string',
                description: 'Recipient email address',
              },
              subject: {
                type: 'string',
                description: 'Email subject line',
              },
              html: {
                type: 'string',
                description: 'HTML email body',
              },
              from_email: {
                type: 'string',
                description: 'Sender email (optional, uses default if not provided)',
              },
              from_name: {
                type: 'string',
                description: 'Sender display name (optional)',
              },
            },
            required: ['to', 'subject', 'html'],
          },
        },
        {
          name: 'resend/batch_send',
          description: 'Send multiple emails in a batch',
          inputSchema: {
            type: 'object',
            properties: {
              recipients: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    to: { type: 'string' },
                    subject: { type: 'string' },
                    html: { type: 'string' },
                    from_email: { type: 'string' },
                    from_name: { type: 'string' },
                  },
                  required: ['to', 'subject', 'html'],
                },
              },
            },
            required: ['recipients'],
          },
        },
        {
          name: 'resend/get_email',
          description: 'Get email details by ID',
          inputSchema: {
            type: 'object',
            properties: {
              email_id: {
                type: 'string',
                description: 'Resend email ID',
              },
            },
            required: ['email_id'],
          },
        },
      ],
    };
  });

  /**
   * Handle tool calls
   */
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        case 'resend/send_email':
          return await sendEmail(args);
        case 'resend/batch_send':
          return await batchSend(args);
        case 'resend/get_email':
          return await getEmail(args);
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      logger.error(`Error in Resend MCP tool ${name}:`, error);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: error.message,
            }),
          },
        ],
      };
    }
  });

  // Start the server
  const transport = new StdioServerTransport();
  await server.connect(transport);

  return server;
}

/**
 * Send a single email
 */
async function sendEmail(args) {
  const { to, subject, html, from_email, from_name } = args;

  // Validate
  if (!validateEmail(to)) {
    throw new Error(`Invalid recipient email: ${to}`);
  }

  const from = from_email || process.env.SENDER_EMAIL;
  const fromName = from_name || process.env.SENDER_NAME;

  logger.info(`Sending email to ${to}`);

  try {
    const result = await resend.emails.send({
      from: fromName ? `${fromName} <${from}>` : from,
      to: [to],
      subject,
      html,
    });

    logger.info(`Email sent successfully: ${result.id}`);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            email_id: result.id,
            to,
            subject,
            timestamp: new Date().toISOString(),
          }),
        },
      ],
    };
  } catch (error) {
    logger.error('Failed to send email:', error);
    throw error;
  }
}

/**
 * Send batch emails
 */
async function batchSend(args) {
  const { recipients } = args;

  if (!Array.isArray(recipients) || recipients.length === 0) {
    throw new Error('recipients must be a non-empty array');
  }

  if (recipients.length > 100) {
    throw new Error('Batch size limited to 100 emails');
  }

  logger.info(`Sending batch of ${recipients.length} emails`);

  const results = [];
  const errors = [];

  for (const recipient of recipients) {
    try {
      const result = await sendEmail(recipient);
      const data = JSON.parse(result.content[0].text);
      results.push(data);
    } catch (error) {
      errors.push({
        to: recipient.to,
        error: error.message,
      });
    }
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          total: recipients.length,
          sent: results.length,
          failed: errors.length,
          results,
          errors,
        }),
      },
    ],
  };
}

/**
 * Get email details
 */
async function getEmail(args) {
  const { email_id } = args;

  if (!email_id) {
    throw new Error('email_id is required');
  }

  logger.info(`Fetching email: ${email_id}`);

  try {
    const email = await resend.emails.get(email_id);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            email,
          }),
        },
      ],
    };
  } catch (error) {
    logger.error('Failed to get email:', error);
    throw error;
  }
}
