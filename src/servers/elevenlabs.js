/**
 * ElevenLabs MCP Server
 * Provides AI voice calling capabilities via MCP
 */

import { ElevenLabs } from 'elevenlabs';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../utils/logger.js';
import { validatePhone } from '../utils/validation.js';

const elevenlabs = new ElevenLabs({
  apiKey: process.env.ELEVENLABS_API_KEY,
});

/**
 * Create and configure the ElevenLabs MCP server
 */
export async function createElevenLabsServer() {
  const server = new Server(
    {
      name: 'elevenlabs-mcp-server',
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
          name: 'elevenlabs/make_call',
          description: 'Initiate an AI voice call via ElevenLabs',
          inputSchema: {
            type: 'object',
            properties: {
              phone_number: {
                type: 'string',
                description: 'Phone number to call (E.164 format, e.g., +15085551234)',
              },
              agent_id: {
                type: 'string',
                description: 'ElevenLabs agent ID to use for the call',
              },
              metadata: {
                type: 'object',
                description: 'Optional metadata to attach to the call',
              },
            },
            required: ['phone_number', 'agent_id'],
          },
        },
        {
          name: 'elevenlabs/batch_schedule',
          description: 'Schedule multiple calls for specific times',
          inputSchema: {
            type: 'object',
            properties: {
              calls: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    phone_number: { type: 'string' },
                    agent_id: { type: 'string' },
                    scheduled_time: { type: 'string', format: 'date-time' },
                    metadata: { type: 'object' },
                  },
                  required: ['phone_number', 'agent_id', 'scheduled_time'],
                },
              },
            },
            required: ['calls'],
          },
        },
        {
          name: 'elevenlabs/get_call',
          description: 'Get call details by call ID',
          inputSchema: {
            type: 'object',
            properties: {
              call_id: {
                type: 'string',
                description: 'ElevenLabs call ID',
              },
            },
            required: ['call_id'],
          },
        },
        {
          name: 'elevenlabs/list_agents',
          description: 'List available voice agents',
          inputSchema: {
            type: 'object',
            properties: {},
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
        case 'elevenlabs/make_call':
          return await makeCall(args);
        case 'elevenlabs/batch_schedule':
          return await batchSchedule(args);
        case 'elevenlabs/get_call':
          return await getCall(args);
        case 'elevenlabs/list_agents':
          return await listAgents();
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      logger.error(`Error in ElevenLabs MCP tool ${name}:`, error);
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
 * Make a single call
 */
async function makeCall(args) {
  const { phone_number, agent_id, metadata } = args;

  // Validate phone number
  if (!validatePhone(phone_number)) {
    throw new Error(`Invalid phone number: ${phone_number}. Use E.164 format (e.g., +15085551234)`);
  }

  logger.info(`Initiating call to ${phone_number} with agent ${agent_id}`);

  try {
    const result = await elevenlabs.conversationalAi.calls.create({
      agentId: agent_id,
      phoneNumberId: process.env.ELEVENLABS_PHONE_NUMBER_ID,
      phoneNumber: {
        phone_number,
      },
      metadata: metadata || {},
    });

    logger.info(`Call initiated successfully: ${result.id}`);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            call_id: result.id,
            phone_number,
            agent_id,
            status: result.status,
            timestamp: new Date().toISOString(),
          }),
        },
      ],
    };
  } catch (error) {
    logger.error('Failed to make call:', error);
    throw error;
  }
}

/**
 * Schedule batch calls
 */
async function batchSchedule(args) {
  const { calls } = args;

  if (!Array.isArray(calls) || calls.length === 0) {
    throw new Error('calls must be a non-empty array');
  }

  if (calls.length > 50) {
    throw new Error('Batch size limited to 50 calls');
  }

  logger.info(`Scheduling batch of ${calls.length} calls`);

  const results = [];
  const errors = [];

  // Store scheduled calls (in production, use a database)
  const scheduledCalls = calls.map(call => ({
    ...call,
    id: `scheduled_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    status: 'scheduled',
  }));

  for (const call of scheduledCalls) {
    try {
      // Validate
      if (!validatePhone(call.phone_number)) {
        throw new Error(`Invalid phone number: ${call.phone_number}`);
      }

      // Calculate delay until scheduled time
      const scheduledTime = new Date(call.scheduled_time);
      const now = new Date();
      const delay = scheduledTime - now;

      if (delay < 0) {
        throw new Error('Scheduled time is in the past');
      }

      // Schedule the call (using setTimeout for demo, use proper job queue in production)
      setTimeout(async () => {
        try {
          await makeCall({
            phone_number: call.phone_number,
            agent_id: call.agent_id,
            metadata: call.metadata,
          });
        } catch (error) {
          logger.error(`Failed to execute scheduled call to ${call.phone_number}:`, error);
        }
      }, delay);

      results.push({
        id: call.id,
        phone_number: call.phone_number,
        scheduled_time: call.scheduled_time,
        status: 'scheduled',
      });

    } catch (error) {
      errors.push({
        phone_number: call.phone_number,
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
          total: calls.length,
          scheduled: results.length,
          failed: errors.length,
          results,
          errors,
        }),
      },
    ],
  };
}

/**
 * Get call details
 */
async function getCall(args) {
  const { call_id } = args;

  if (!call_id) {
    throw new Error('call_id is required');
  }

  logger.info(`Fetching call: ${call_id}`);

  try {
    const call = await elevenlabs.conversationalAi.calls.get(call_id);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            call: {
              id: call.id,
              phone_number: call.phoneNumber,
              status: call.status,
              duration: call.duration,
              transcript: call.transcript,
              summary: call.summary,
              outcome: call.outcome,
              metadata: call.metadata,
            },
          }),
        },
      ],
    };
  } catch (error) {
    logger.error('Failed to get call:', error);
    throw error;
  }
}

/**
 * List available agents
 */
async function listAgents() {
  logger.info('Listing available agents');

  try {
    const agents = await elevenlabs.conversationalAi.agents.list();

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            agents: agents.map(agent => ({
              id: agent.id,
              name: agent.name,
              description: agent.description,
              language: agent.language,
              voice_id: agent.voiceId,
            })),
          }),
        },
      ],
    };
  } catch (error) {
    logger.error('Failed to list agents:', error);
    throw error;
  }
}
