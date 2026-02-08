# Installation Guide

Complete setup instructions for the MCP Integration Toolkit.

---

## Prerequisites

- **Node.js:** 18.0.0 or higher
- **npm:** 9.0.0 or higher
- **Resend account:** https://resend.com (free tier available)
- **ElevenLabs account:** https://elevenlabs.io (free tier available)

---

## Step 1: Clone and Install

```bash
# Navigate to Clawdbot skills directory
cd ~/.clawdbot/skills/

# Clone the repository
git clone https://github.com/YOUR_ORG/mcp-integration-toolkit.git

# Navigate into the project
cd mcp-integration-toolkit

# Install dependencies
npm install
```

---

## Step 2: Get API Keys

### Resend (Email)

1. Go to https://resend.com/api-keys
2. Create a new API key
3. Copy the key (starts with `re_`)

### ElevenLabs (Voice)

1. Go to https://elevenlabs.io
2. Sign up / Log in
3. Go to Settings → API Keys
4. Copy your API key

### Configure ElevenLabs Agent

1. Go to https://elevenlabs.io/app/conversational-ai/agents
2. Create a new conversational agent (or use existing)
3. Copy the Agent ID
4. Connect your Twilio phone number
5. Copy the Phone Number ID

---

## Step 3: Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit with your API keys
nano .env  # or use your preferred editor
```

Add your values:

```bash
# Resend
RESEND_API_KEY=re_xxxxxxxxxxxxx
SENDER_EMAIL=jondipilato@dipilatoautomations.com
SENDER_NAME=Jon Dipilato
RESEND_WEBHOOK_SECRET=generate_random_string_here

# ElevenLabs
ELEVENLABS_API_KEY=xxxxxxxxxxxx
ELEVENLABS_AGENT_ID=xxxxxxxxxxxx
ELEVENLABS_PHONE_NUMBER_ID=xxxxxxxxxxxx
ELEVENLABS_WEBHOOK_SECRET=generate_random_string_here

# Cron
CRON_SECRET=generate_random_string_here
```

**Generate secure secrets:**

```bash
# On Linux/Mac
openssl rand -hex 32

# Or use Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Step 4: Verify Configuration

```bash
npm run verify
```

Expected output:
```
🔍 MCP Integration Toolkit Verification

Environment Variables:
  ✅ Present: 12
  ❌ Missing: 0

✅ All required environment variables set

🚀 MCP servers ready to start!

Run: npm start
```

---

## Step 5: Start MCP Servers

```bash
# Start servers
npm start

# Or in development mode (auto-restart on changes)
npm run dev
```

Expected output:
```
Starting MCP Integration Toolkit...
Transport: http
Port: 3000
Starting Resend MCP Server...
✓ Resend MCP Server started
Starting ElevenLabs MCP Server...
✓ ElevenLabs MCP Server started
Starting Cron MCP Server...
✓ Cron MCP Server started
Starting Outreach MCP Server...
✓ Outreach MCP Server started
All MCP servers started successfully!
MCP servers ready for connections on port 3000
```

---

## Step 6: Test MCP Servers

```bash
# Run tests
npm test
```

---

## Step 7: Use in Your Agent

### For Clawdbot Agents

Add to your agent's `SKILL.md`:

```yaml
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
// Send email
const result = await mcp.call('resend/send_email', {
  to: 'prospect@example.com',
  subject: 'Hello',
  html: '<p>Hi there!</p>'
});

// Make call
await mcp.call('elevenlabs/make_call', {
  phone_number: '+15085551234',
  agent_id: process.env.ELEVENLABS_AGENT_ID
});
```

---

## Troubleshooting

### Port Already in Use

If port 3000 is busy:

```bash
# Use a different port
MCP_PORT=3001 npm start
```

### API Key Not Working

Verify keys are correct:

```bash
# Test Resend key
curl -X POST https://api.resend.com/emails \
  -H "Authorization: Bearer YOUR_RESEND_KEY" \
  -H "Content-Type: application/json" \
  -d '{"from":"test@example.com","to":"test@example.com","subject":"Test","html":"<p>Test</p>"}'

# Test ElevenLabs key
curl https://api.elevenlabs.io/v1/user \
  -H "xi-api-key: YOUR_ELEVENLABS_KEY"
```

### Logs Not Appearing

Check log directory:

```bash
ls -la logs/
cat logs/mcp-server.log
```

---

## Production Deployment

For production use:

1. **Use process manager:** PM2, systemd, etc.
2. **Use Redis:** For job queue instead of in-memory
3. **Use PostgreSQL:** Instead of JSON file storage
4. **Set up monitoring:** Health checks, alerts
5. **Configure CORS:** Restrict to specific domains
6. **Use reverse proxy:** Nginx, Traefik, etc.

Example PM2 config:

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'mcp-toolkit',
    script: 'src/index.js',
    instances: 1,
    exec_mode: 'fork',
    env: {
      NODE_ENV: 'production',
      MCP_PORT: 3000,
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
  }]
};
```

Start with PM2:

```bash
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

## Next Steps

- Read the [README.md](./README.md) for usage examples
- Check [SKILL.md](./SKILL.md) for detailed documentation
- Run tests: `npm test`
- Explore the example agents in the `examples/` directory

---

**Need help?** Join the Discord: https://discord.gg/clawd
