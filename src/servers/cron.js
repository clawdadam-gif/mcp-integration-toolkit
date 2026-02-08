/**
 * Cron MCP Server
 * Provides cron scheduling capabilities via MCP
 */

import cron from 'node-cron';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

// Store scheduled jobs in memory (use Redis/database in production)
const scheduledJobs = new Map();

/**
 * Create and configure the Cron MCP server
 */
export async function createCronServer() {
  const server = new Server(
    {
      name: 'cron-mcp-server',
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
          name: 'cron/schedule',
          description: 'Schedule a cron job for recurring tasks',
          inputSchema: {
            type: 'object',
            properties: {
              cron_expression: {
                type: 'string',
                description: 'Cron expression (e.g., "0 9 * * *" for daily at 9am)',
              },
              webhook_url: {
                type: 'string',
                description: 'Webhook URL to call when job triggers',
              },
              secret: {
                type: 'string',
                description: 'Secret to authenticate webhook calls',
              },
              payload: {
                type: 'object',
                description: 'Payload to send with webhook',
              },
              job_name: {
                type: 'string',
                description: 'Optional job name for identification',
              },
            },
            required: ['cron_expression', 'webhook_url', 'secret'],
          },
        },
        {
          name: 'cron/schedule_once',
          description: 'Schedule a one-time task at a specific date/time',
          inputSchema: {
            type: 'object',
            properties: {
              scheduled_time: {
                type: 'string',
                format: 'date-time',
                description: 'ISO 8601 datetime for when to run',
              },
              webhook_url: {
                type: 'string',
                description: 'Webhook URL to call when job triggers',
              },
              secret: {
                type: 'string',
                description: 'Secret to authenticate webhook calls',
              },
              payload: {
                type: 'object',
                description: 'Payload to send with webhook',
              },
              job_name: {
                type: 'string',
                description: 'Optional job name for identification',
              },
            },
            required: ['scheduled_time', 'webhook_url', 'secret'],
          },
        },
        {
          name: 'cron/list',
          description: 'List all scheduled jobs',
          inputSchema: {
            type: 'object',
            properties: {
              filter: {
                type: 'string',
                description: 'Optional filter by status (active/paused/completed)',
              },
            },
          },
        },
        {
          name: 'cron/cancel',
          description: 'Cancel a scheduled job',
          inputSchema: {
            type: 'object',
            properties: {
              job_id: {
                type: 'string',
                description: 'Job ID to cancel',
              },
            },
            required: ['job_id'],
          },
        },
        {
          name: 'cron/pause',
          description: 'Pause a scheduled job',
          inputSchema: {
            type: 'object',
            properties: {
              job_id: {
                type: 'string',
                description: 'Job ID to pause',
              },
            },
            required: ['job_id'],
          },
        },
        {
          name: 'cron/resume',
          description: 'Resume a paused job',
          inputSchema: {
            type: 'object',
            properties: {
              job_id: {
                type: 'string',
                description: 'Job ID to resume',
              },
            },
            required: ['job_id'],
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
        case 'cron/schedule':
          return await scheduleJob(args);
        case 'cron/schedule_once':
          return await scheduleOnce(args);
        case 'cron/list':
          return await listJobs(args);
        case 'cron/cancel':
          return await cancelJob(args);
        case 'cron/pause':
          return await pauseJob(args);
        case 'cron/resume':
          return await resumeJob(args);
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      logger.error(`Error in Cron MCP tool ${name}:`, error);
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
 * Validate cron expression
 */
function validateCronExpression(expression) {
  // node-cron supports 6-part expressions (seconds optional)
  return cron.validate(expression);
}

/**
 * Execute webhook call
 */
async function executeWebhook(url, secret, payload) {
  const fetch = (await import('node-fetch')).default;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': secret,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Webhook returned ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    logger.error('Webhook execution failed:', error);
    throw error;
  }
}

/**
 * Schedule a recurring cron job
 */
async function scheduleJob(args) {
  const { cron_expression, webhook_url, secret, payload = {}, job_name } = args;

  // Validate cron expression
  if (!validateCronExpression(cron_expression)) {
    throw new Error(`Invalid cron expression: ${cron_expression}`);
  }

  // Validate webhook URL
  try {
    new URL(webhook_url);
  } catch {
    throw new Error(`Invalid webhook URL: ${webhook_url}`);
  }

  const job_id = uuidv4();
  const name = job_name || `cron_${job_id.substr(0, 8)}`;

  logger.info(`Scheduling cron job: ${name} (${cron_expression})`);

  // Create the scheduled task
  const task = cron.schedule(cron_expression, async () => {
    logger.info(`Executing cron job: ${name}`);
    try {
      const result = await executeWebhook(webhook_url, secret, {
        ...payload,
        job_id,
        job_name: name,
        triggered_at: new Date().toISOString(),
      });

      logger.info(`Cron job ${name} executed successfully`);

      // Update job stats
      const job = scheduledJobs.get(job_id);
      if (job) {
        job.execution_count++;
        job.last_execution = new Date().toISOString();
        job.last_result = result;
      }
    } catch (error) {
      logger.error(`Cron job ${name} failed:`, error);
      const job = scheduledJobs.get(job_id);
      if (job) {
        job.failure_count++;
        job.last_error = error.message;
      }
    }
  }, {
    scheduled: false, // Start paused, will be started after creation
  });

  // Store job metadata
  scheduledJobs.set(job_id, {
    id: job_id,
    name,
    cron_expression,
    webhook_url,
    payload,
    status: 'active',
    created_at: new Date().toISOString(),
    execution_count: 0,
    failure_count: 0,
    task,
  });

  // Start the job
  task.start();

  logger.info(`Cron job ${name} scheduled successfully: ${job_id}`);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          job_id,
          name,
          cron_expression,
          webhook_url,
          status: 'active',
          next_execution: task.getNextDate()?.toISOString(),
        }),
      },
    ],
  };
}

/**
 * Schedule a one-time job
 */
async function scheduleOnce(args) {
  const { scheduled_time, webhook_url, secret, payload = {}, job_name } = args;

  // Validate scheduled time
  const scheduledDate = new Date(scheduled_time);
  if (isNaN(scheduledDate.getTime())) {
    throw new Error(`Invalid scheduled_time: ${scheduled_time}`);
  }

  if (scheduledDate <= new Date()) {
    throw new Error('scheduled_time must be in the future');
  }

  // Validate webhook URL
  try {
    new URL(webhook_url);
  } catch {
    throw new Error(`Invalid webhook URL: ${webhook_url}`);
  }

  const job_id = uuidv4();
  const name = job_name || `onetime_${job_id.substr(0, 8)}`;
  const delay = scheduledDate - new Date();

  logger.info(`Scheduling one-time job: ${name} at ${scheduled_time}`);

  // Schedule the timeout
  const timeout = setTimeout(async () => {
    logger.info(`Executing one-time job: ${name}`);
    try {
      await executeWebhook(webhook_url, secret, {
        ...payload,
        job_id,
        job_name: name,
        triggered_at: new Date().toISOString(),
      });

      logger.info(`One-time job ${name} executed successfully`);

      // Mark as completed
      const job = scheduledJobs.get(job_id);
      if (job) {
        job.status = 'completed';
        job.completed_at = new Date().toISOString();
      }
    } catch (error) {
      logger.error(`One-time job ${name} failed:`, error);
      const job = scheduledJobs.get(job_id);
      if (job) {
        job.status = 'failed';
        job.error = error.message;
      }
    }
  }, delay);

  // Store job metadata
  scheduledJobs.set(job_id, {
    id: job_id,
    name,
    scheduled_time,
    webhook_url,
    payload,
    status: 'scheduled',
    created_at: new Date().toISOString(),
    timeout,
  });

  logger.info(`One-time job ${name} scheduled successfully: ${job_id}`);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          job_id,
          name,
          scheduled_time,
          webhook_url,
          status: 'scheduled',
        }),
      },
    ],
  };
}

/**
 * List all scheduled jobs
 */
async function listJobs(args = {}) {
  const { filter } = args;

  let jobs = Array.from(scheduledJobs.values()).map(job => ({
    id: job.id,
    name: job.name,
    status: job.status,
    created_at: job.created_at,
    execution_count: job.execution_count,
    failure_count: job.failure_count,
    ...(job.cron_expression && { cron_expression: job.cron_expression }),
    ...(job.scheduled_time && { scheduled_time: job.scheduled_time }),
  }));

  // Apply filter if provided
  if (filter) {
    jobs = jobs.filter(job => job.status === filter);
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          total: jobs.length,
          jobs,
        }),
      },
    ],
  };
}

/**
 * Cancel a scheduled job
 */
async function cancelJob(args) {
  const { job_id } = args;

  const job = scheduledJobs.get(job_id);
  if (!job) {
    throw new Error(`Job not found: ${job_id}`);
  }

  if (job.task) {
    job.task.stop();
    job.task.destroy();
  }
  if (job.timeout) {
    clearTimeout(job.timeout);
  }

  job.status = 'cancelled';
  job.cancelled_at = new Date().toISOString();

  logger.info(`Job cancelled: ${job.name} (${job_id})`);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          job_id,
          name: job.name,
          status: 'cancelled',
        }),
      },
    ],
  };
}

/**
 * Pause a scheduled job
 */
async function pauseJob(args) {
  const { job_id } = args;

  const job = scheduledJobs.get(job_id);
  if (!job) {
    throw new Error(`Job not found: ${job_id}`);
  }

  if (job.task) {
    job.task.stop();
  }

  job.status = 'paused';

  logger.info(`Job paused: ${job.name} (${job_id})`);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          job_id,
          name: job.name,
          status: 'paused',
        }),
      },
    ],
  };
}

/**
 * Resume a paused job
 */
async function resumeJob(args) {
  const { job_id } = args;

  const job = scheduledJobs.get(job_id);
  if (!job) {
    throw new Error(`Job not found: ${job_id}`);
  }

  if (job.task) {
    job.task.start();
  }

  job.status = 'active';

  logger.info(`Job resumed: ${job.name} (${job_id})`);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          job_id,
          name: job.name,
          status: 'active',
        }),
      },
    ],
  };
}
