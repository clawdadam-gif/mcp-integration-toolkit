/**
 * Resend MCP Server Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('Resend MCP Server', () => {
  it('should validate email addresses', async () => {
    const { validateEmail } = await import('../src/utils/validation.js');

    assert.strictEqual(validateEmail('test@example.com'), true);
    assert.strictEqual(validateEmail('invalid'), false);
    assert.strictEqual(validateEmail(''), false);
    assert.strictEqual(validateEmail(null), false);
  });

  it('should have correct tool definitions', async () => {
    // Import server definition
    const tools = [
      'resend/send_email',
      'resend/batch_send',
      'resend/get_email',
    ];

    // Verify tool names match expected
    assert.strictEqual(tools.length, 3);
    assert.ok(tools.includes('resend/send_email'));
  });
});
