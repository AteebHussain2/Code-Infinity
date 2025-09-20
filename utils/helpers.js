/**
 * Utility Functions for Lesson Plan Automation
 */

import fs from "fs/promises";
import path from "path";
import chalk from "chalk";

/**
 * Validate academic calendar entry
 */
export function validateAcademicEntry(entry) {
  const required = ['subject', 'chapter', 'grade', 'topic', 'duration_minutes'];
  const missing = required.filter(field => !entry[field]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required fields: ${missing.join(', ')}`);
  }
  
  if (typeof entry.duration_minutes !== 'number' || entry.duration_minutes <= 0) {
    throw new Error('Duration must be a positive number');
  }
  
  return true;
}

/**
 * Clean and normalize Urdu text
 */
export function cleanUrduText(text) {
  if (!text) return '';
  
  return text
    // Remove extra whitespace
    .replace(/\s+/g, ' ')
    // Fix Urdu punctuation
    .replace(/؟\s+/g, '؟ ')
    .replace(/۔\s+/g, '۔ ')
    // Remove HTML entities
    .replace(/&[^;]+;/g, '')
    // Clean up line breaks
    .replace(/\n\s*\n/g, '\n')
    .trim();
}

/**
 * Extract page numbers from text
 */
export function extractPageNumbers(text) {
  const patterns = [
    /صفحہ\s*(\d+)/g,
    /صفحہ\s*نمبر\s*(\d+)/g,
    /page\s*(\d+)/gi,
    /ص\s*(\d+)/g
  ];
  
  const pages = new Set();
  
  for (const pattern of patterns) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      pages.add(parseInt(match[1]));
    }
  }
  
  return Array.from(pages).sort((a, b) => a - b);
}

/**
 * Format time allocation for lesson plans
 */
export function formatTimeAllocation(totalMinutes) {
  const allocations = {
    introduction: Math.ceil(totalMinutes * 0.1), // 10%
    teaching: Math.ceil(totalMinutes * 0.6),     // 60%  
    revision: Math.ceil(totalMinutes * 0.08),    // 8%
    evaluation: Math.ceil(totalMinutes * 0.16),  // 16%
    homework: Math.ceil(totalMinutes * 0.06)     // 6%
  };
  
  // Adjust to ensure total equals input
  const total = Object.values(allocations).reduce((a, b) => a + b, 0);
  const diff = totalMinutes - total;
  allocations.teaching += diff; // Add/subtract difference to main teaching time
  
  return allocations;
}

/**
 * Generate lesson plan filename
 */
export function generateLessonFilename(entry, extension = 'json') {
  const grade = entry.grade.replace(/[^\w]/g, '');
  const subject = entry.subject.replace(/[^\w]/g, '');
  const lessonNum = entry.lesson_plan_number || 1;
  
  return `lesson_${grade}_${subject}_${lessonNum}.${extension}`;
}

/**
 * Log operation with timestamp
 */
export async function logOperation(operation, data, status = 'success') {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    operation,
    status,
    data
  };
  
  try {
    await fs.mkdir('./logs', { recursive: true });
    const logFile = './logs/operations.log';
    const logLine = JSON.stringify(logEntry) + '\n';
    await fs.appendFile(logFile, logLine);
  } catch (error) {
    console.warn('Failed to write log:', error.message);
  }
}

/**
 * Check file exists and is readable
 */
export async function checkFileExists(filePath) {
  try {
    await fs.access(filePath, fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Ensure directory exists
 */
export async function ensureDirectory(dirPath) {
  try {
    await fs.mkdir(dirPath, { recursive: true });
    return true;
  } catch (error) {
    console.error(`Failed to create directory ${dirPath}:`, error.message);
    return false;
  }
}

/**
 * Get file size in MB
 */
export async function getFileSizeInMB(filePath) {
  try {
    const stats = await fs.stat(filePath);
    return (stats.size / (1024 * 1024)).toFixed(2);
  } catch {
    return 0;
  }
}

/**
 * Progress tracker utility
 */
export class ProgressTracker {
  constructor(total, description = 'Processing') {
    this.total = total;
    this.current = 0;
    this.description = description;
    this.startTime = Date.now();
  }
  
  increment(message = '') {
    this.current++;
    const percentage = Math.round((this.current / this.total) * 100);
    const elapsed = Date.now() - this.startTime;
    const eta = elapsed * (this.total / this.current - 1);
    
    const etaText = eta > 0 ? ` (ETA: ${Math.round(eta / 1000)}s)` : '';
    console.log(chalk.blue(`${this.description}: ${this.current}/${this.total} (${percentage}%)${etaText} ${message}`));
  }
  
  complete() {
    const elapsed = (Date.now() - this.startTime) / 1000;
    console.log(chalk.green(`${this.description} completed in ${elapsed.toFixed(1)}s`));
  }
}

/**
 * Rate limiter for API calls
 */
export class RateLimiter {
  constructor(maxRequests, windowMs) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.requests = [];
  }
  
  async waitIfNeeded() {
    const now = Date.now();
    
    // Remove old requests outside the window
    this.requests = this.requests.filter(time => now - time < this.windowMs);
    
    // If at limit, wait
    if (this.requests.length >= this.maxRequests) {
      const oldestRequest = Math.min(...this.requests);
      const waitTime = this.windowMs - (now - oldestRequest);
      
      if (waitTime > 0) {
        console.log(chalk.yellow(`Rate limit reached, waiting ${Math.ceil(waitTime / 1000)}s...`));
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
    
    this.requests.push(now);
  }
}

/**
 * Retry utility with exponential backoff
 */
export async function retry(fn, maxRetries = 3, baseDelay = 1000) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxRetries) {
        throw error;
      }
      
      const delay = baseDelay * Math.pow(2, attempt - 1);
      console.log(chalk.yellow(`Attempt ${attempt} failed, retrying in ${delay}ms...`));
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

/**
 * Format lesson plan for display
 */
export function displayLessonPlan(lessonPlan) {
  console.log(chalk.bold.blue(`\n📚 ${lessonPlan.subject} - ${lessonPlan.topic}`));
  console.log(chalk.gray('='.repeat(60)));
  console.log(chalk.cyan(`Grade: ${lessonPlan.grade}`));
  console.log(chalk.cyan(`Duration: ${lessonPlan.duration_minutes} minutes`));
  console.log(chalk.cyan(`Term: ${lessonPlan.term}`));
  
  if (lessonPlan.objectives && lessonPlan.objectives.length > 0) {
    console.log(chalk.green(`\nObjectives (${lessonPlan.objectives.length}):`));
    lessonPlan.objectives.forEach((obj, i) => {
      console.log(chalk.gray(`  ${i + 1}. ${obj.substring(0, 80)}...`));
    });
  }
  
  if (lessonPlan.page_references) {
    console.log(chalk.blue(`\nPage References: ${lessonPlan.page_references}`));
  }
  
  console.log(chalk.gray('-'.repeat(40)));
}

/**
 * System health check
 */
export async function performHealthCheck() {
  const checks = [];
  
  // Check directories
  const dirs = ['./pdfs', './output', './logs', './scripts'];
  for (const dir of dirs) {
    const exists = await checkFileExists(dir);
    checks.push({
      name: `Directory: ${dir}`,
      status: exists ? 'OK' : 'MISSING',
      critical: true
    });
  }
  
  // Check environment variables
  const envVars = ['GROQ_API_KEY', 'GEMINI_API_KEY', 'QDRANT_URL'];
  for (const envVar of envVars) {
    checks.push({
      name: `Environment: ${envVar}`,
      status: process.env[envVar] ? 'OK' : 'MISSING',
      critical: envVar === 'QDRANT_URL'
    });
  }
  
  // Display results
  console.log(chalk.bold.blue('System Health Check'));
  console.log(chalk.gray('='.repeat(30)));
  
  let criticalIssues = 0;
  
  for (const check of checks) {
    const icon = check.status === 'OK' ? '✓' : '✗';
    const color = check.status === 'OK' ? chalk.green : chalk.red;
    const critical = check.critical && check.status !== 'OK' ? ' (CRITICAL)' : '';
    
    console.log(color(`${icon} ${check.name}: ${check.status}${critical}`));
    
    if (check.critical && check.status !== 'OK') {
      criticalIssues++;
    }
  }
  
  if (criticalIssues > 0) {
    console.log(chalk.red(`\n${criticalIssues} critical issue(s) found. Please fix before proceeding.`));
    return false;
  } else {
    console.log(chalk.green('\n✓ System health check passed'));
    return true;
  }
}