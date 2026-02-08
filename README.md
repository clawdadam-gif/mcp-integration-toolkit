# MCP Integration Toolkit

Complete MCP (Model Context Protocol) server implementation for Resend email, ElevenLabs voice calling, Cron scheduling, and Outreach lead management.

---

## What This Does

Makes common outreach automation tools available to ANY AI agent via the standard MCP protocol:

- **Send emails** via Resend
- **Make AI voice calls** via ElevenLabs
- **Schedule follow-ups** via cron jobs
- **Manage leads/campaigns** via local database

All agents (Clawdbot, Claude, ChatGPT, custom) can use these tools via MCP.

---

## Quick Start

```bash
# Install
npm install

# Configure
cp .env.example .env
# Edit .env with your API keys

# Start MCP servers
npm start

# Verify connectivity
npm run verify
```

---

## MCP Servers

### Resend MCP Server

Email sending capabilities:

```javascript
{
  "name": "resend/send_email",
  "arguments": {
    "to": "prospect@example.com",
    "subject": "Hello",
    "html": "<p>Hi there!</p>"
  }
}
```

**Tools:**
- `resend/send_email` - Send single email
- `resend/batch_send` - Send batch emails
- `resend/get_email` - Get email status

---

### ElevenLabs MCP Server

AI voice calling:

```javascript
{
  "name": "elevenlabs/make_call",
  "arguments": {
    "phone_number": "+15085551234",
    "agent_id": "your_agent_id"
  }
}
```

**Tools:**
- `elevenlabs/make_call` - Initiate call
- `elevenlabs/batch_schedule` - Schedule batch calls
- `elevenlabs/get_call` - Get call details
- `elevenlabs/list_agents` - List voice agents

---

### Cron MCP Server

Schedule recurring tasks:

```javascript
{
  "name": "cron/schedule",
  "arguments": {
    "cron_expression": "0 9 * * *",
    "webhook_url": "https://your-app.com/api/cron",
    "secret": "your_secret",
    "payload": { "action": "followup" }
  }
}
```

**Tools:**
- `cron/schedule` - Schedule recurring job
- `cron/schedule_once` - Schedule one-time task
- `cron/list` - List scheduled jobs
- `cron/cancel` - Cancel job
- `cron/pause` - Pause job
- `cron/resume` - Resume job

---

### Outreach MCP Server

Lead and campaign management:

```javascript
{
  "name": "outreach/create_lead",
  "arguments": {
    "email": "prospect@example.com",
    "phone": "+15085551234",
    "name": "Jane Doe",
    "company": "Acme Corp",
    "campaign_id": "campaign_123"
  }
}
```

**Tools:**
- `outreach/create_lead` - Create lead
- `outreach/update_lead` - Update lead/status
- `outreach/get_lead` - Get lead details
- `outreach/search_leads` - Search with filters
- `outreach/create_campaign` - Create campaign
- `outreach/get_campaign` - Get campaign + stats
- `outreach/list_campaigns` - List all campaigns
- `outreach/add_outreach_log` - Add activity log
- `outreach/get_outreach_logs` - Get logs

---

## Environment Variables

```bash
# Resend (Email)
RESEND_API_KEY=your_resend_key
SENDER_EMAIL=your@email.com
SENDER_NAME="Your Name"
RESEND_WEBHOOK_SECRET=random_secret

# ElevenLabs (Voice)
ELEVENLABS_API_KEY=your_elevenlabs_key
ELEVENLABS_AGENT_ID=your_agent_id
ELEVENLABS_PHONE_NUMBER_ID=your_phone_id
ELEVENLABS_WEBHOOK_SECRET=random_secret

# Cron Security
CRON_SECRET=random_secret

# MCP Server
MCP_PORT=3000
MCP_TRANSPORT=http
MCP_LOG_LEVEL=info
```

Get API keys:
- **Resend:** https://resend.com/api-keys
- **ElevenLabs:** https://elevenlabs.io

---

## Testing

```bash
# Run all tests
npm test

# Test specific server
npm run test:resend
npm run test:elevenlabs
npm run test:cron

# Integration tests
npm run test:integration
```

---

## Project Structure

```
mcp-integration-toolkit/
├── src/
│   ├── index.js              # Main entry point
│   ├── servers/
│   │   ├── resend.js         # Resend MCP server
│   │   ├── elevenlabs.js     # ElevenLabs MCP server
│   │   ├── cron.js           # Cron MCP server
│   │   └── outreach.js       # Outreach MCP server
│   └── utils/
│       ├── logger.js         # Winston logging
│       ├── config.js         # Environment validation
│       └── validation.js     # Input validation
├── tests/
│   ├── resend.test.js
│   ├── elevenlabs.test.js
│   └── cron.test.js
├── data/
│   └── outreach/             # Local JSON storage
├── logs/                     # Server logs
└── package.json
```

---

## Usage Examples

### In Clawdbot Agent

```javascript
// In your agent skill
import { mcp } from '@clawdbot/sdk';

// Send email
await mcp.call('resend/send_email', {
  to: 'prospect@example.com',
  subject: 'Meeting Request',
  html: '<p>Hi, let\'s schedule a call...</p>'
});

// Make voice call
await mcp.call('elevenlabs/make_call', {
  phone_number: '+15085551234',
  agent_id: process.env.ELEVENLABS_AGENT_ID
});

// Schedule follow-up
await mcp.call('cron/schedule', {
  cron_expression: '0 9 * * *',
  webhook_url: 'https://myapp.com/api/cron',
  secret: process.env.CRON_SECRET,
  payload: { action: 'followup', lead_id: 'lead_123' }
});
```

### In Claude/ChatGPT

Add to your agent config:

```yaml
mcp_servers:
  - name: resend
    transport: http
    url: http://localhost:3000/mcp/resend

  - name: elevenlabs
    transport: http
    url: http://localhost:3000/mcp/elevenlabs
```

---

## Webhook Handling

The toolkit includes webhook endpoints for real-time updates:

### Resend Webhooks

```bash
POST /webhooks/resend
X-Webhook-Secret: your_secret

{
  "type": "email.delivered",
  "data": {
    "email_id": "xxx",
    "to": "prospect@example.com"
  }
}
```

### ElevenLabs Webhooks

```bash
POST /webhooks/elevenlabs
X-Webhook-Secret: your_secret

{
  "type": "call.completed",
  "data": {
    "call_id": "xxx",
    "phone_number": "+15085551234",
    "transcript": "...",
    "outcome": "interested"
  }
}
```

---

## Monitoring

### Health Check

```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "status": "healthy",
  "servers": {
    "resend": "connected",
    "elevenlabs": "connected",
    "cron": "connected",
    "outreach": "connected"
  }
}
```

### Logs

```bash
# View logs
npm run logs

# Follow logs in real-time
npm run logs:follow
```

---

## Security

- All API keys stored in environment variables
- Webhook secrets required for all webhooks
- Input validation on all endpoints
- PII redaction in logs
- Rate limiting configurable

---

## Performance

- Async processing for batch operations
- Connection pooling for API calls
- Automatic retry with exponential backoff
- Timeout protection (30s default)
- Memory-efficient streaming

---

## Roadmap

- [ ] Add Stripe MCP server
- [ ] Add Slack MCP server
- [ ] Add HubSpot MCP server
- [ ] MCP observability dashboard
- [ ] Multi-tenancy support
- [ ] Redis integration for production
- [ ] PostgreSQL option for data storage

---

## Contributing

Contributions welcome! Please:

1. Fork the repo
2. Create feature branch
3. Add tests
4. Submit PR

---

## License

MIT - Free for commercial and personal use

---

## Support

- **GitHub:** https://github.com/YOUR_ORG/mcp-integration-toolkit
- **Discord:** https://discord.gg/clawd
- **Docs:** https://docs.clawd.bot/skills/mcp-integration-toolkit

---

**Built for the AI agent ecosystem. Make agents more powerful together.** 🦞
