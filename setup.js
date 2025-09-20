/**
 * Setup Script - Initialize the lesson automation system
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import chalk from "chalk";
import ora from "ora";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Create necessary directories
 */
async function createDirectories() {
    const directories = [
        './pdfs',
        './output',
        './templates',
        './logs',
        './scripts'
    ];

    const spinner = ora('Creating project directories...').start();

    for (const dir of directories) {
        try {
            await fs.mkdir(dir, { recursive: true });
        } catch (error) {
            console.error(error);
        }
    }

    spinner.succeed('Directories created');
}

/**
 * Create sample files and documentation
 */
async function createSampleFiles() {
    const spinner = ora('Creating sample files...').start();

    // Create README
    const readme = `# Lesson Plan Automation System

An AI-powered system to automatically generate Pakistani school lesson plans from PDF textbooks.

## Features
- PDF text extraction with OCR support for Urdu
- Vector database for semantic search
- AI-powered lesson plan generation
- Export to Word documents
- Free API usage (Groq & Google Gemini)

## Setup

1. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

2. Configure environment:
   \`\`\`bash
   cp .env.template .env
   # Edit .env with your API keys
   \`\`\`

3. Add your PDF textbooks to the \`pdfs/\` folder

4. Run the pipeline:
   \`\`\`bash
   npm run ingest    # Process PDFs
   npm run generate  # Create lesson plans
   npm run export    # Export to Word
   \`\`\`

## API Keys (Free)

### Groq (Recommended)
- Get free API key: https://console.groq.com/keys
- 100 requests/day free tier
- Fast inference

### Google Gemini
- Get free API key: https://makersuite.google.com/app/apikey
- 15 requests/minute free tier
- Embedding support

### Qdrant Vector Database
- Get free cloud account: https://cloud.qdrant.io/
- 1GB free storage
- Vector similarity search

## File Structure

\`\`\`
lesson-automation/
├── pdfs/           # Add your PDF textbooks here
├── output/         # Generated lesson plans
├── templates/      # Word document templates  
├── scripts/        # Processing scripts
├── logs/          # Process logs
└── .env           # API configuration
\`\`\`

## Usage Examples

### Process a single chapter:
\`\`\`javascript
import { processFile } from './scripts/ingest.js';
await processFile('./pdfs/social-studies-grade8.pdf');
\`\`\`

### Generate lesson for specific topic:
\`\`\`javascript
const academicEntry = {
  subject: "معاشرتی علوم",
  chapter: "سبق نمبر 7: عالمی جنگیں", 
  topic: "پہلی جنگِ عظیم کی کچھ بڑی وجوہات",
  grade: "ہشتم",
  duration_minutes: 50
};
\`\`\`

## Troubleshooting

### Common Issues:
1. **OCR not working**: Install Tesseract with Urdu support
2. **Vector search fails**: Check Qdrant connection
3. **AI generation errors**: Verify API keys and rate limits

### Support:
- Check logs in \`./logs/\` folder
- Verify environment variables
- Test API connections
`;

    await fs.writeFile('./README.md', readme);

    // Create sample academic entry
    const sampleAcademic = {
        entries: [
            {
                subject: "معاشرتی علوم",
                chapter: "سبق نمبر 7: عالمی جنگیں",
                grade: "ہشتم",
                topic: "پہلی جنگِ عظیم کی کچھ بڑی وجوہات",
                duration_minutes: 50,
                term: "سوم",
                date: "",
                lesson_plan_number: 1
            },
            {
                subject: "معاشرتی علوم",
                chapter: "سبق نمبر 7: عالمی جنگیں",
                grade: "ہشتم",
                topic: "پہلی جنگِ عظیم کے کچھ واقعات",
                duration_minutes: 50,
                term: "سوم",
                date: "",
                lesson_plan_number: 2
            }
        ]
    };

    await fs.writeFile('./academic_calendar_sample.json', JSON.stringify(sampleAcademic, null, 2));

    // Create gitignore
    const gitignore = `
# Environment variables
.env

# Node modules
node_modules/

# Logs
logs/*.log
*.log

# Output files
output/*.json
output/*.docx
output/*.html

# API keys and secrets
*.key
*.secret

# OS files
.DS_Store
Thumbs.db

# IDE files
.vscode/
.idea/
*.swp
*.swo
`;

    await fs.writeFile('./.gitignore', gitignore);

    spinner.succeed('Sample files created');
}

/**
 * Test API connections
 */
async function testConnections() {
    const spinner = ora('Testing API connections...').start();

    try {
        // Test if environment file exists
        try {
            await fs.access('./.env');
            spinner.text = 'Environment file found...';
        } catch {
            spinner.warn('No .env file found - copy .env.template to .env and add your API keys');
            return;
        }

        // Import dotenv here to load variables
        const dotenv = (await import('dotenv')).default;
        dotenv.config();

        const tests = [];

        // Test Groq
        if (process.env.GROQ_API_KEY) {
            tests.push(async () => {
                const Groq = (await import('groq-sdk')).default;
                const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
                await groq.chat.completions.create({
                    messages: [{ role: 'user', content: 'Test' }],
                    model: 'llama3-8b-8192',
                    max_tokens: 5
                });
                return 'Groq ✓';
            });
        }

        // Test Gemini
        if (process.env.GEMINI_API_KEY) {
            tests.push(async () => {
                const { GoogleGenerativeAI } = await import('@google/generative-ai');
                const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
                await model.generateContent('Test');
                return 'Gemini ✓';
            });
        }

        // Test Qdrant
        if (process.env.QDRANT_URL) {
            tests.push(async () => {
                const { QdrantClient } = await import('@qdrant/js-client-rest');
                const client = new QdrantClient({
                    url: process.env.QDRANT_URL,
                    apiKey: process.env.QDRANT_API_KEY
                });
                await client.getCollections();
                return 'Qdrant ✓';
            });
        }

        if (tests.length === 0) {
            spinner.warn('No API keys found in .env file');
            return;
        }

        const results = await Promise.allSettled(tests.map(test => test()));
        const successes = results.filter(r => r.status === 'fulfilled').map(r => r.value);
        const failures = results.filter(r => r.status === 'rejected').length;

        if (successes.length > 0) {
            spinner.succeed(`API connections: ${successes.join(', ')}`);
        }
        if (failures > 0) {
            console.log(chalk.yellow(`${failures} API connection(s) failed - check your keys`));
        }

    } catch (error) {
        spinner.fail(`Connection test failed: ${error.message}`);
    }
}

/**
 * Main setup function
 */
async function main() {
    console.log(chalk.bold.blue("🚀 Lesson Automation System Setup"));
    console.log(chalk.gray("=".repeat(50)));

    try {
        await createDirectories();
        await createSampleFiles();
        await testConnections();

        console.log(chalk.bold.green("✅ Setup completed!"));
        console.log(chalk.blue("\n📋 Next Steps:"));
        console.log(chalk.cyan("1. Copy .env.template to .env and add your API keys"));
        console.log(chalk.cyan("2. Add PDF textbooks to ./pdfs/ folder"));
        console.log(chalk.cyan("3. Run: npm run ingest"));
        console.log(chalk.cyan("4. Run: npm run generate"));
        console.log(chalk.cyan("5. Run: npm run export"));

        console.log(chalk.blue("\n🔗 Get Free API Keys:"));
        console.log(chalk.gray("• Groq: https://console.groq.com/keys"));
        console.log(chalk.gray("• Gemini: https://makersuite.google.com/app/apikey"));
        console.log(chalk.gray("• Qdrant: https://cloud.qdrant.io/"));

    } catch (error) {
        console.error(chalk.red("❌ Setup failed:", error.message));
        process.exit(1);
    }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(console.error);
}

export default main;

main()