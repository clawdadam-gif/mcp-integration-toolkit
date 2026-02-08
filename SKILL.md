# MCP Integration Toolkit

AI agent skill that provides MCP (Model Context Protocol) servers for common outreach automation tools: Resend (email), ElevenLabs (voice calling), Cron scheduling, and Webhook handling.

---

## Overview

This skill creates MCP servers that allow ANY AI agent to:
- Send emails via Resend
- Make AI voice calls via ElevenLabs
- Schedule cron jobs for follow-ups
- Handle incoming webhooks
- Manage leads and campaigns

Built for the outreach automation system but usable by ANY agent that needs these capabilities.

---

## What This Skill Provides

### MCP Servers (for agents to call)

1. **Resend MCP Server** - Email sending & webhook handling
2. **ElevenLabs MCP Server** - Voice calling & webhooks
3. **Cron MCP Server** - Schedule follow-ups and batch tasks
4. **Outreach MCP Server** - Lead/campaign management

### MCP Clients (for Clawdbot to use)

- Unified client for calling these MCP servers
- Automatic reconnection, error handling
- Telemetry and logging

---

## Installation

```bash
# Clone this skill
cd ~/.clawdbot/skills/
git clone https://github.com/YOUR_ORG/mcp-integration-toolkit.git

# Install dependencies
cd mcp-integration-toolkit
npm install

# Configure environment
cp .env.example .env
# Edit .env with your API keys

# Start MCP servers
npm start
```

---

## Environment Variables

Create `.env` file:

```bash
# Resend (Email)
RESEND_API_KEY=re_xxxxxxxxxxxxx
SENDER_EMAIL=jondipilato@dipilatoautomations.com
SENDER_NAME="Jon Dipilato"
RESEND_WEBHOOK_SECRET=your_random_secret_here

# ElevenLabs (Voice)
ELEVENLABS_API_KEY=your_elevenlabs_key
ELEVENLABS_AGENT_ID=your_agent_id
ELEVENLABS_PHONE_NUMBER_ID=your_twilio_number_id
ELEVENLABS_WEBHOOK_SECRET=your_random_secret_here

# Cron Security
CRON_SECRET=your_random_secret_here

# MCP Server Configuration
MCP_PORT=3000
MCP_TRANSPORT=http  # or stdio for local agents
MCP_LOG_LEVEL=info
```

---

## MCP Server API

### Resend MCP Server

**Send Email:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "resend/send_email",
    "arguments": {
      "to": "prospect@example.com",
      "subject": "Meeting Request",
      "html": "<p>Hi, let's schedule a call...</p>",
      "from_name": "Jon Dipilato",
      "from_email": "jondipilato@dipilatoautomations.com"
    }
  }
}
```

**Batch Send:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "resend/batch_send",
    "arguments": {
      "recipients": [
        {"email": "lead1@example.com", "subject": "...", "html": "..."},
        {"email": "lead2@example.com", "subject": "...", "html": "..."}
      ]
    }
  }
}
```

---

### ElevenLabs MCP Server

**Make Call:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "elevenlabs/make_call",
    "arguments": {
      "phone_number": "+15085551234",
      "agent_id": "your_agent_id",
      "metadata": {
        "lead_id": "lead_123",
        "campaign": "outbound_feb"
      }
    }
  }
}
```

**Batch Schedule Calls:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "elevenlabs/batch_schedule",
    "arguments": {
      "calls": [
        {"phone": "+15085551234", "time": "2026-02-07T09:00:00Z"},
        {"phone": "+15085551235", "time": "2026-02-07T09:15:00Z"}
      ]
    }
  }
}
```

---

### Cron MCP Server

**Schedule Follow-up:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "cron/schedule",
    "arguments": {
      "cron_expression": "0 9 * * *",
      "webhook_url": "https://your-app.com/api/cron",
      "secret": "your_secret",
      "payload": {
        "action": "process_followups",
        "campaign_id": "campaign_123"
      }
    }
  }
}
```

**List Scheduled Jobs:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "cron/list",
    "arguments": {}
  }
}
```

---

### Outreach MCP Server

**Create Lead:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "outreach/create_lead",
    "arguments": {
      "email": "prospect@example.com",
      "phone": "+15085551234",
      "name": "Jane Doe",
      "company": "Acme Corp",
      "campaign_id": "campaign_123",
      "source": "linkedin"
    }
  }
}
```

**Update Status:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "outreach/update_status",
    "arguments": {
      "lead_id": "lead_123",
      "status": "replied",
      "notes": "Interested in demo"
    }
  }
}
```

**Search Leads:**
```json
{
  "method": "tools/call",
  "params": {
    "name": "outreach/search_leads",
    "arguments": {
      "filters": {
        "status": "new",
        "campaign": "outbound_feb"
      }
    }
  }
}
```

---

## Usage in Other Agents

### For Clawdbot Agents

Add to your agent's skill config:

```yaml
skills:
  - mcp-integration-toolkit

mcp_servers:
  - name: resend
    transport: http
    url: http://localhost:3000/mcp/resend
    
  - name: elevenlabs
    transport: http
    url: http://localhost:3000/mcp/elevenlabs
    
  - name: cron
    transport: http
    url: http://localhost:3000/mcp/cron
    
  - name: outreach
    transport: http
    url: http://localhost:3000/mcp/outreach
```

Then in your agent code:

```javascript
// Send email via MCP
const result = await mcp.call('resend/send_email', {
  to: 'prospect@example.com',
  subject: 'Hello',
  html: '<p>Hi there!</p>'
});

// Make call via MCP
const call = await mcp.call('elevenlabs/make_call', {
  phone_number: '+15085551234',
  agent_id: process.env.ELEVENLABS_AGENT_ID
});

// Schedule follow-up via MCP
await mcp.call('cron/schedule', {
  cron_expression: '0 9 * * *',
  webhook_url: 'https://myapp.com/api/cron',
  payload: { action: 'followup', lead_id: 'lead_123' }
});
```

### For Non-Clawdbot Agents

Use the standard MCP client:

```python
from mcp_client import Client

client = Client("http://localhost:3000/mcp/resend")

result = client.call_tool("resend/send_email", {
    "to": "prospect@example.com",
    "subject": "Hello",
    "html": "<p>Hi there!</p>"
})
```

---

## Webhook Handling

This skill includes webhook endpoints that relay events back to agents via MCP:

### Resend Webhooks

```bash
POST /webhooks/resend
Content-Type: application/json
X-Webhook-Secret: your_secret

{
  "type": "email.delivered",
  "data": {
    "email_id": "xxx",
    "to": "prospect@example.com",
    "timestamp": "2026-02-06T10:00:00Z"
  }
}
```

### ElevenLabs Webhooks

```bash
POST /webhooks/elevenlabs
Content-Type: application/json
X-Webhook-Secret: your_secret

{
  "type": "call.completed",
  "data": {
    "call_id": "xxx",
    "phone_number": "+15085551234",
    "duration": 120,
    "transcript": "...",
    "outcome": "interested"
  }
}
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Your AI Agent                        │
└──────────────────────┬──────────────────────────────────┘
                       │
                       │ MCP Protocol
                       │
┌──────────────────────▼──────────────────────────────────┐
│              MCP Integration Toolkit                     │
│  ┌─────────────┬──────────────┬──────────┬───────────┐  │
│  │   Resend    │ ElevenLabs   │   Cron   │ Outreach  │  │
│  │   MCP Srv   │    MCP Srv   │ MCP Srv  │  MCP Srv  │  │
│  └──────┬──────┴──────┬───────┴─────┬────┴─────┬─────┘  │
└─────────┼─────────────┼──────────────┼─────────┼────────┘
          │             │              │         │
          ▼             ▼              ▼         ▼
    ┌─────────┐  ┌──────────┐  ┌─────────┐ ┌─────────┐
    │ Resend  │  │ElevenLabs│  │  Cron   │ │Your DB  │
    │   API   │  │   API    │  │ Service │ │Leads/   │
    └─────────┘  └──────────┘  └─────────┘ │Campaigns│
                                            └─────────┘
```

---

## Testing

```bash
# Test all MCP servers
npm test

# Run integration tests
npm run test:integration

# Test specific service
npm run test:resend
npm run test:elevenlabs
npm run test:cron

# Verify MCP connectivity
npm run verify
```

---

## Monitoring & Debugging

### MCP Server Health Check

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
  },
  "uptime": 3600
}
```

### Logs

```bash
# View MCP server logs
npm run logs

# Follow logs in real-time
npm run logs:follow

# Filter by service
npm run logs:resend
npm run logs:elevenlabs
```

---

## Security

- All API keys stored in environment variables (never in code)
- Webhook secrets required for all incoming webhooks
- CORS configured for specific origins
- Rate limiting on all MCP endpoints
- Request/response logging (with PII redaction)

---

## Performance

- Async processing for batch operations
- Connection pooling for API calls
- Automatic retry with exponential backoff
- Timeout protection (30s default)

---

## Roadmap

- [ ] Add more MCP servers (Stripe, Slack, HubSpot)
- [ ] MCP observability dashboard
- [ ] Multi-tenancy support
- [ ] MCP-to-REST bridge for legacy systems
- [ ] Agent authentication/authorization

---

## Contributing

This is an open-source skill. Contributions welcome!

1. Fork the repo
2. Create feature branch
3. Add tests for new features
4. Submit PR

---

## License

MIT - Free to use in commercial and personal projects

---

## Support

- GitHub Issues: https://github.com/YOUR_ORG/mcp-integration-toolkit/issues
- Discord: https://discord.gg/clawd
- Docs: https://docs.clawd.bot/skills/mcp-integration-toolkit

---

**Built for the AI agent ecosystem. Make agents more powerful together.** 🦞
