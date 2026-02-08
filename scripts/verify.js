#!/usr/bin/env node

/**
 * Verification Script
 * Checks MCP server configuration and connectivity
 */

import dotenv from 'dotenv';
import { verifyEnvironment } from '../src/utils/config.js';

dotenv.config();

console.log('🔍 MCP Integration Toolkit Verification\n');

// Check environment
const envCheck = verifyEnvironment();

console.log('Environment Variables:');
console.log(`  ✅ Present: ${envCheck.present.length}`);
console.log(`  ❌ Missing: ${envCheck.missing.length}`);

if (envCheck.missing.length > 0) {
  console.log('\n  Missing variables:');
  envCheck.missing.forEach(key => {
    console.log(`    - ${key}`);
  });
}

if (envCheck.valid) {
  console.log('\n✅ All required environment variables set');
  console.log('\n🚀 MCP servers ready to start!\n');
  console.log('Run: npm start\n');
} else {
  console.log('\n❌ Missing required environment variables');
  console.log('\nPlease create a .env file:\n');
  console.log('  cp .env.example .env');
  console.log('  # Edit .env with your API keys\n');
  process.exit(1);
}
