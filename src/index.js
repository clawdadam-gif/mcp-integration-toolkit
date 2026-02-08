#!/usr/bin/env node

/**
 * MCP Integration Toolkit
 * Main entry point that starts all MCP servers
 */

import dotenv from 'dotenv';
import { createResendServer } from './servers/resend.js';
import { createElevenLabsServer } from './servers/elevenlabs.js';
import { createCronServer } from './servers/cron.js';
import { createOutreachServer } from './servers/outreach.js';
import { logger } from './utils/logger.js';
import { verifyEnvironment } from './utils/config.js';

// Load environment variables
dotenv.config();

// Verify required environment variables
const envCheck = verifyEnvironment();
if (!envCheck.valid) {
  logger.error('Missing required environment variables:');
  envCheck.missing.forEach(key => {
    logger.error(`  - ${key}`);
  });
  process.exit(1);
}

// Configuration
const PORT = process.env.MCP_PORT || 3000;
const TRANSPORT = process.env.MCP_TRANSPORT || 'http';

/**
 * Start all MCP servers
 */
async function startServers() {
  logger.info('Starting MCP Integration Toolkit...');
  logger.info(`Transport: ${TRANSPORT}`);
  logger.info(`Port: ${PORT}`);

  const servers = [];

  try {
    // Start Resend MCP Server
    logger.info('Starting Resend MCP Server...');
    const resendServer = await createResendServer();
    servers.push({ name: 'resend', server: resendServer });
    logger.info('✓ Resend MCP Server started');

    // Start ElevenLabs MCP Server
    logger.info('Starting ElevenLabs MCP Server...');
    const elevenlabsServer = await createElevenLabsServer();
    servers.push({ name: 'elevenlabs', server: elevenlabsServer });
    logger.info('✓ ElevenLabs MCP Server started');

    // Start Cron MCP Server
    logger.info('Starting Cron MCP Server...');
    const cronServer = await createCronServer();
    servers.push({ name: 'cron', server: cronServer });
    logger.info('✓ Cron MCP Server started');

    // Start Outreach MCP Server
    logger.info('Starting Outreach MCP Server...');
    const outreachServer = await createOutreachServer();
    servers.push({ name: 'outreach', server: outreachServer });
    logger.info('✓ Outreach MCP Server started');

    logger.info('All MCP servers started successfully!');
    logger.info(`MCP servers ready for connections on port ${PORT}`);

    // Graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('Shutting down MCP servers...');
      for (const { name, server } of servers) {
        try {
          await server.close();
          logger.info(`✓ ${name} server stopped`);
        } catch (error) {
          logger.error(`Error stopping ${name} server:`, error);
        }
      }
      process.exit(0);
    });

  } catch (error) {
    logger.error('Failed to start MCP servers:', error);
    process.exit(1);
  }
}

// Start the servers
startServers();
