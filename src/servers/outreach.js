/**
 * Outreach MCP Server
 * Provides lead and campaign management via MCP
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';
import { validateEmail, validatePhone } from '../utils/validation.js';
import fs from 'fs/promises';
import path from 'path';

// Data storage path (use proper database in production)
const DATA_DIR = process.env.OUTREACH_DATA_DIR || path.join(process.cwd(), 'data', 'outreach');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const CAMPAIGNS_FILE = path.join(DATA_DIR, 'campaigns.json');
const LOGS_FILE = path.join(DATA_DIR, 'outreachLogs.json');

/**
 * Ensure data directory exists
 */
async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch (error) {
    logger.error('Failed to create data directory:', error);
  }
}

/**
 * Read JSON file
 */
async function readJsonFile(filepath) {
  try {
    const data = await fs.readFile(filepath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

/**
 * Write JSON file
 */
async function writeJsonFile(filepath, data) {
  await fs.writeFile(filepath, JSON.stringify(data, null, 2));
}

/**
 * Create and configure the Outreach MCP server
 */
export async function createOutreachServer() {
  const server = new Server(
    {
      name: 'outreach-mcp-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  await ensureDataDir();

  /**
   * List available tools
   */
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'outreach/create_lead',
          description: 'Create a new lead in the system',
          inputSchema: {
            type: 'object',
            properties: {
              email: {
                type: 'string',
                description: 'Lead email address',
              },
              phone: {
                type: 'string',
                description: 'Lead phone number',
              },
              name: {
                type: 'string',
                description: 'Lead full name',
              },
              company: {
                type: 'string',
                description: 'Lead company name',
              },
              campaign_id: {
                type: 'string',
                description: 'Campaign to assign lead to',
              },
              source: {
                type: 'string',
                description: 'Lead source (linkedin, website, referral, etc.)',
              },
              metadata: {
                type: 'object',
                description: 'Additional metadata',
              },
            },
            required: ['email'],
          },
        },
        {
          name: 'outreach/update_lead',
          description: 'Update an existing lead',
          inputSchema: {
            type: 'object',
            properties: {
              lead_id: {
                type: 'string',
                description: 'Lead ID to update',
              },
              status: {
                type: 'string',
                enum: ['new', 'contacted', 'replied', 'interested', 'won', 'lost'],
                description: 'Lead status',
              },
              notes: {
                type: 'string',
                description: 'Add notes to lead',
              },
              deal_value: {
                type: 'number',
                description: 'Deal value (for won deals)',
              },
              metadata: {
                type: 'object',
                description: 'Update metadata',
              },
            },
            required: ['lead_id'],
          },
        },
        {
          name: 'outreach/get_lead',
          description: 'Get lead details by ID',
          inputSchema: {
            type: 'object',
            properties: {
              lead_id: {
                type: 'string',
                description: 'Lead ID',
              },
            },
            required: ['lead_id'],
          },
        },
        {
          name: 'outreach/search_leads',
          description: 'Search leads with filters',
          inputSchema: {
            type: 'object',
            properties: {
              filters: {
                type: 'object',
                properties: {
                  status: { type: 'string' },
                  campaign: { type: 'string' },
                  source: { type: 'string' },
                  company: { type: 'string' },
                },
              },
              limit: {
                type: 'number',
                description: 'Max results to return',
              },
            },
          },
        },
        {
          name: 'outreach/create_campaign',
          description: 'Create a new outreach campaign',
          inputSchema: {
            type: 'object',
            properties: {
              name: {
                type: 'string',
                description: 'Campaign name',
              },
              description: {
                type: 'string',
                description: 'Campaign description',
              },
              type: {
                type: 'string',
                enum: ['email', 'voice', 'mixed'],
                description: 'Campaign type',
              },
            },
            required: ['name', 'type'],
          },
        },
        {
          name: 'outreach/get_campaign',
          description: 'Get campaign details and stats',
          inputSchema: {
            type: 'object',
            properties: {
              campaign_id: {
                type: 'string',
                description: 'Campaign ID',
              },
            },
            required: ['campaign_id'],
          },
        },
        {
          name: 'outreach/list_campaigns',
          description: 'List all campaigns',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'outreach/add_outreach_log',
          description: 'Add an outreach activity log',
          inputSchema: {
            type: 'object',
            properties: {
              lead_id: {
                type: 'string',
                description: 'Lead ID',
              },
              type: {
                type: 'string',
                enum: ['email_sent', 'call_started', 'call_completed', 'email_replied'],
                description: 'Activity type',
              },
              details: {
                type: 'object',
                description: 'Activity details',
              },
            },
            required: ['lead_id', 'type'],
          },
        },
        {
          name: 'outreach/get_outreach_logs',
          description: 'Get outreach logs for a lead or campaign',
          inputSchema: {
            type: 'object',
            properties: {
              lead_id: {
                type: 'string',
                description: 'Filter by lead ID',
              },
              campaign_id: {
                type: 'string',
                description: 'Filter by campaign ID',
              },
              limit: {
                type: 'number',
                description: 'Max results',
              },
            },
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
        case 'outreach/create_lead':
          return await createLead(args);
        case 'outreach/update_lead':
          return await updateLead(args);
        case 'outreach/get_lead':
          return await getLead(args);
        case 'outreach/search_leads':
          return await searchLeads(args);
        case 'outreach/create_campaign':
          return await createCampaign(args);
        case 'outreach/get_campaign':
          return await getCampaign(args);
        case 'outreach/list_campaigns':
          return await listCampaigns();
        case 'outreach/add_outreach_log':
          return await addOutreachLog(args);
        case 'outreach/get_outreach_logs':
          return await getOutreachLogs(args);
        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      logger.error(`Error in Outreach MCP tool ${name}:`, error);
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
 * Create a new lead
 */
async function createLead(args) {
  const { email, phone, name, company, campaign_id, source, metadata = {} } = args;

  // Validate email
  if (!validateEmail(email)) {
    throw new Error(`Invalid email: ${email}`);
  }

  if (phone && !validatePhone(phone)) {
    throw new Error(`Invalid phone number: ${phone}`);
  }

  logger.info(`Creating lead: ${email}`);

  const leads = await readJsonFile(LEADS_FILE);

  // Check if lead already exists
  const existing = leads.find(l => l.email === email);
  if (existing) {
    throw new Error(`Lead already exists: ${email}`);
  }

  const lead = {
    id: `lead_${uuidv4()}`,
    email,
    phone: phone || null,
    name: name || null,
    company: company || null,
    campaign_id: campaign_id || null,
    source: source || 'manual',
    status: 'new',
    metadata,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  leads.push(lead);
  await writeJsonFile(LEADS_FILE, leads);

  // Log lead creation
  await addOutreachLog({
    lead_id: lead.id,
    type: 'lead_created',
    details: { source },
  });

  logger.info(`Lead created: ${lead.id}`);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          lead,
        }),
      },
    ],
  };
}

/**
 * Update an existing lead
 */
async function updateLead(args) {
  const { lead_id, status, notes, deal_value, metadata } = args;

  const leads = await readJsonFile(LEADS_FILE);
  const leadIndex = leads.findIndex(l => l.id === lead_id);

  if (leadIndex === -1) {
    throw new Error(`Lead not found: ${lead_id}`);
  }

  const lead = leads[leadIndex];

  // Update fields
  if (status) {
    lead.status = status;
  }
  if (notes) {
    lead.notes = lead.notes ? `${lead.notes}\n\n${notes}` : notes;
  }
  if (deal_value !== undefined) {
    lead.deal_value = deal_value;
  }
  if (metadata) {
    lead.metadata = { ...lead.metadata, ...metadata };
  }
  lead.updated_at = new Date().toISOString();

  leads[leadIndex] = lead;
  await writeJsonFile(LEADS_FILE, leads);

  // Log status change
  if (status) {
    await addOutreachLog({
      lead_id,
      type: 'status_changed',
      details: { old_status: lead.status, new_status: status },
    });
  }

  logger.info(`Lead updated: ${lead_id}`);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          lead,
        }),
      },
    ],
  };
}

/**
 * Get lead by ID
 */
async function getLead(args) {
  const { lead_id } = args;

  const leads = await readJsonFile(LEADS_FILE);
  const lead = leads.find(l => l.id === lead_id);

  if (!lead) {
    throw new Error(`Lead not found: ${lead_id}`);
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          lead,
        }),
      },
    ],
  };
}

/**
 * Search leads with filters
 */
async function searchLeads(args = {}) {
  const { filters = {}, limit = 50 } = args;

  let leads = await readJsonFile(LEADS_FILE);

  // Apply filters
  if (filters.status) {
    leads = leads.filter(l => l.status === filters.status);
  }
  if (filters.campaign) {
    leads = leads.filter(l => l.campaign_id === filters.campaign);
  }
  if (filters.source) {
    leads = leads.filter(l => l.source === filters.source);
  }
  if (filters.company) {
    leads = leads.filter(l => l.company?.toLowerCase().includes(filters.company.toLowerCase()));
  }

  // Limit results
  leads = leads.slice(0, limit);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          total: leads.length,
          leads,
        }),
      },
    ],
  };
}

/**
 * Create a campaign
 */
async function createCampaign(args) {
  const { name, description, type } = args;

  logger.info(`Creating campaign: ${name}`);

  const campaigns = await readJsonFile(CAMPAIGNS_FILE);

  const campaign = {
    id: `campaign_${uuidv4()}`,
    name,
    description: description || null,
    type,
    status: 'active',
    created_at: new Date().toISOString(),
  };

  campaigns.push(campaign);
  await writeJsonFile(CAMPAIGNS_FILE, campaigns);

  logger.info(`Campaign created: ${campaign.id}`);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          campaign,
        }),
      },
    ],
  };
}

/**
 * Get campaign with stats
 */
async function getCampaign(args) {
  const { campaign_id } = args;

  const campaigns = await readJsonFile(CAMPAIGNS_FILE);
  const campaign = campaigns.find(c => c.id === campaign_id);

  if (!campaign) {
    throw new Error(`Campaign not found: ${campaign_id}`);
  }

  // Get campaign stats
  const leads = await readJsonFile(LEADS_FILE);
  const campaignLeads = leads.filter(l => l.campaign_id === campaign_id);

  const stats = {
    total_leads: campaignLeads.length,
    new: campaignLeads.filter(l => l.status === 'new').length,
    contacted: campaignLeads.filter(l => l.status === 'contacted').length,
    replied: campaignLeads.filter(l => l.status === 'replied').length,
    interested: campaignLeads.filter(l => l.status === 'interested').length,
    won: campaignLeads.filter(l => l.status === 'won').length,
    lost: campaignLeads.filter(l => l.status === 'lost').length,
    total_value: campaignLeads.filter(l => l.deal_value).reduce((sum, l) => sum + l.deal_value, 0),
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          campaign,
          stats,
        }),
      },
    ],
  };
}

/**
 * List all campaigns
 */
async function listCampaigns() {
  const campaigns = await readJsonFile(CAMPAIGNS_FILE);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          total: campaigns.length,
          campaigns,
        }),
      },
    ],
  };
}

/**
 * Add outreach log
 */
async function addOutreachLog(args) {
  const { lead_id, type, details = {} } = args;

  const logs = await readJsonFile(LOGS_FILE);

  const log = {
    id: `log_${uuidv4()}`,
    lead_id,
    type,
    details,
    created_at: new Date().toISOString(),
  };

  logs.unshift(log); // Add to beginning
  await writeJsonFile(LOGS_FILE, logs);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          log,
        }),
      },
    ],
  };
}

/**
 * Get outreach logs
 */
async function getOutreachLogs(args = {}) {
  const { lead_id, campaign_id, limit = 50 } = args;

  let logs = await readJsonFile(LOGS_FILE);

  // Apply filters
  if (lead_id) {
    logs = logs.filter(l => l.lead_id === lead_id);
  }
  if (campaign_id) {
    // Get all lead IDs for this campaign
    const leads = await readJsonFile(LEADS_FILE);
    const campaignLeadIds = leads
      .filter(l => l.campaign_id === campaign_id)
      .map(l => l.id);
    logs = logs.filter(l => campaignLeadIds.includes(l.lead_id));
  }

  // Limit results
  logs = logs.slice(0, limit);

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          success: true,
          total: logs.length,
          logs,
        }),
      },
    ],
  };
}
