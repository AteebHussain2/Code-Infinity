# Lesson Plan Automation System - Installation Guide

A complete AI-powered system to generate Pakistani school lesson plans from PDF textbooks using free APIs.

## Quick Start (5 Minutes)

```bash
# 1. Create project
mkdir lesson-automation && cd lesson-automation

# 2. Copy all files from artifacts

# 3. Install dependencies
npm install

# 4. Setup project
npm run setup

# 5. Configure APIs (get free keys)
cp .env.template .env
# Edit .env with your API keys

# 6. Add your PDF textbooks to ./pdfs/

# 7. Run complete pipeline
npm start
```

## Detailed Installation

### Prerequisites

- Node.js 18+ (Download: https://nodejs.org/)
- Text editor (VS Code recommended)
- Internet connection for API calls

### Step 1: Get Free API Keys

#### Groq API (Recommended - Fast & Free)
1. Visit: https://console.groq.com/keys
2. Sign up with email
3. Create new API key
4. Copy key (starts with `gsk_`)

#### Google Gemini API (Alternative)
1. Visit: https://makersuite.google.com/app/apikey
2. Sign in with Google account
3. Create API key
4. Copy key (starts with `AI`)

#### Qdrant Vector Database (Free Cloud)
1. Visit: https://cloud.qdrant.io/
2. Sign up for free account
3. Create cluster (1GB free)
4. Get URL and API key from dashboard

### Step 2: Project Setup

```bash
# Create project directory
mkdir lesson-automation
cd lesson-automation

# Initialize npm project
npm init -y

# Install dependencies
npm install groq-sdk @google/generative-ai @qdrant/js-client-rest pdfjs-dist tesseract.js docxtemplater pizzip chalk ora dotenv mammoth papaparse fs-extra p-limit axios

# Create project structure
mkdir -p pdfs output templates logs scripts utils
```

### Step 3: Configuration

Create `.env` file:
```bash
# API Provider (groq or gemini)
AI_PROVIDER=groq

# Groq API Key (free tier: 100 requests/day)
GROQ_API_KEY=gsk_your_groq_key_here

# Google Gemini API Key (free tier: 15 requests/minute) 
GEMINI_API_KEY=your_gemini_key_here

# Qdrant Vector Database
QDRANT_URL=https://your-cluster.qdrant.tech:6333
QDRANT_API_KEY=your_qdrant_key_here
QDRANT_COLLECTION=lesson_books

# File paths
PDF_FOLDER=./pdfs
OUTPUT_FOLDER=./output
TEMPLATES_FOLDER=./templates
```

### Step 4: Add Your Content

1. **PDF Textbooks**: Place your PDF files in `./pdfs/`
   - Social Studies Grade 8.pdf
   - Mathematics Grade 8.pdf
   - etc.

2. **Academic Calendar**: Edit `academic_calendar_sample.json`
   ```json
   {
     "entries": [
       {
         "subject": "معاشرتی علوم",
         "chapter": "سبق نمبر 7: عالمی جنگیں",
         "grade": "ہشتم", 
         "topic": "پہلی جنگِ عظیم کی کچھ بڑی وجوہات",
         "duration_minutes": 50,
         "term": "سوم",
         "lesson_plan_number": 1
       }
     ]
   }
   ```

### Step 5: Run the System

```bash
# Complete pipeline (all steps)
npm start

# Or run individual steps:
npm run ingest    # Process PDFs
npm run generate  # Create lesson plans  
npm run export    # Export to Word
```

## Package.json Scripts

Add these scripts to your `package.json`:

```json
{
  "scripts": {
    "start": "node index.js",
    "setup": "node setup.js",
    "ingest": "node ./scripts/ingest.js",
    "generate": "node ./scripts/generate.js", 
    "export": "node ./scripts/exportDocx.js",
    "health": "node -e \"import('./utils/helpers.js').then(h=>h.performHealthCheck())\""
  }
}
```

## Troubleshooting

### Common Issues

**1. API Rate Limits**
- Groq: 100 requests/day
- Gemini: 15 requests/minute  
- Solution: Add delays, use both APIs

**2. PDF Processing Fails**
- Check if PDFs are text-searchable
- For scanned PDFs, install Tesseract with Urdu support
- Verify file permissions

**3. Vector Search Returns No Results**
- Ensure PDFs were ingested successfully
- Check Qdrant connection and collection exists
- Verify search query matches content language

**4. Lesson Plan Generation Errors**
- Check AI provider API keys
- Verify sufficient API quota
- Review prompt format and context length

**5. Export to Word Issues**
- HTML export works in all cases
- Open HTML in Word and save as DOCX
- Check output directory permissions

### Health Check

```bash
npm run health
```

This checks:
- Required directories exist
- API keys configured
- Network connectivity
- File permissions

### Log Files

Check `./logs/` folder for detailed error logs:
- `operations.log` - All operations
- `ingestion_stats.json` - PDF processing results
- `error.log` - Error details

## Advanced Configuration

### OCR for Scanned PDFs

If your PDFs are scanned images, install Tesseract with Urdu support:

**Windows:**
1. Download: https://github.com/UB-Mannheim/tesseract/wiki
2. Add to PATH
3. Install Urdu traineddata from: https://github.com/tesseract-ocr/tessdata

**macOS:**
```bash
brew install tesseract
brew install tesseract-lang
```

**Linux (Ubuntu):**
```bash
sudo apt install tesseract-ocr tesseract-ocr-urd
```

### Custom Templates

Create Word templates in `./templates/` with placeholders:
- `{subject}` - Subject name
- `{topic}` - Lesson topic
- `{objectives}` - Learning objectives
- `{duration_minutes}` - Lesson duration

### Multiple Languages

The system supports:
- Urdu (primary)
- English (secondary) 
- Mixed content

Configure OCR language in `ingest.js`:
```javascript
const ocrResult = await Tesseract.recognize(buffer, "urd+eng");
```

## Production Deployment

### Environment Variables
```bash
NODE_ENV=production
LOG_LEVEL=info
MAX_CONCURRENT_REQUESTS=3
RATE_LIMIT_DELAY=2000
```

### PM2 Process Manager
```bash
npm install -g pm2
pm2 start index.js --name lesson-automation
pm2 startup
pm2 save
```

### Docker Deployment
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## API Costs & Limits

### Groq (Free Tier)
- **Limit**: 100 requests/day
- **Cost**: Free
- **Models**: llama3-8b-8192
- **Speed**: Very fast

### Google Gemini (Free Tier) 
- **Limit**: 15 requests/minute
- **Cost**: Free up to quota
- **Models**: gemini-pro, embedding-001
- **Speed**: Medium

### Qdrant (Free Cloud)
- **Storage**: 1GB free
- **Requests**: Unlimited
- **Cost**: Free tier available

## Support

For issues:
1. Check logs in `./logs/` folder
2. Run health check: `npm run health`
3. Verify API keys and quotas
4. Check network connectivity

The system is designed to be robust and handle common issues automatically with retries and fallbacks.