/**
 * Validation utility
 * Common validation functions for MCP servers
 */

/**
 * Validate email address
 */
export function validateEmail(email) {
  if (!email || typeof email !== 'string') {
    return false;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate phone number (E.164 format)
 */
export function validatePhone(phone) {
  if (!phone || typeof phone !== 'string') {
    return false;
  }

  // E.164 format: +[country code][number] (e.g., +15085551234)
  const phoneRegex = /^\+[1-9]\d{1,14}$/;
  return phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ''));
}

/**
 * Validate URL
 */
export function validateUrl(url) {
  if (!url || typeof url !== 'string') {
    return false;
  }

  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate cron expression
 */
export function validateCron(cronExpression) {
  if (!cronExpression || typeof cronExpression !== 'string') {
    return false;
  }

  // Basic cron format validation (5 or 6 parts)
  const parts = cronExpression.trim().split(/\s+/);
  return parts.length === 5 || parts.length === 6;
}

/**
 * Sanitize string input
 */
export function sanitizeString(str, maxLength = 1000) {
  if (typeof str !== 'string') {
    return '';
  }

  return str.trim().slice(0, maxLength);
}

/**
 * Validate metadata object
 */
export function validateMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object') {
    return false;
  }

  // Check for circular references
  try {
    JSON.stringify(metadata);
    return true;
  } catch {
    return false;
  }
}
