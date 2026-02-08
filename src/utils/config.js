/**
 * Configuration utility
 * Environment variable validation and loading
 */

/**
 * Verify required environment variables
 */
export function verifyEnvironment() {
  const required = [
    'RESEND_API_KEY',
    'SENDER_EMAIL',
    'ELEVENLABS_API_KEY',
    'ELEVENLABS_AGENT_ID',
    'ELEVENLABS_PHONE_NUMBER_ID',
    'CRON_SECRET',
  ];

  const optional = [
    'SENDER_NAME',
    'RESEND_WEBHOOK_SECRET',
    'ELEVENLABS_WEBHOOK_SECRET',
    'MCP_PORT',
    'MCP_TRANSPORT',
    'MCP_LOG_LEVEL',
    'OUTREACH_DATA_DIR',
  ];

  const missing = [];
  const present = [];

  // Check required variables
  for (const key of required) {
    if (!process.env[key]) {
      missing.push(key);
    } else {
      present.push(key);
    }
  }

  // Check optional variables (just log what's available)
  for (const key of optional) {
    if (process.env[key]) {
      present.push(key);
    }
  }

  return {
    valid: missing.length === 0,
    missing,
    present,
    required,
    optional,
  };
}

/**
 * Get configuration object
 */
export function getConfig() {
  return {
    resend: {
      apiKey: process.env.RESEND_API_KEY,
      senderEmail: process.env.SENDER_EMAIL,
      senderName: process.env.SENDER_NAME,
      webhookSecret: process.env.RESEND_WEBHOOK_SECRET,
    },
    elevenlabs: {
      apiKey: process.env.ELEVENLABS_API_KEY,
      agentId: process.env.ELEVENLABS_AGENT_ID,
      phoneNumberId: process.env.ELEVENLABS_PHONE_NUMBER_ID,
      webhookSecret: process.env.ELEVENLABS_WEBHOOK_SECRET,
    },
    cron: {
      secret: process.env.CRON_SECRET,
    },
    server: {
      port: parseInt(process.env.MCP_PORT || '3000'),
      transport: process.env.MCP_TRANSPORT || 'http',
      logLevel: process.env.MCP_LOG_LEVEL || 'info',
    },
    outreach: {
      dataDir: process.env.OUTREACH_DATA_DIR,
    },
  };
}
