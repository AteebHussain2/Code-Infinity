# Lesson Plan Automation System

An AI-powered system to automatically generate Pakistani school lesson plans from PDF textbooks.

## Features
- PDF text extraction with OCR support for Urdu
- Vector database for semantic search
- AI-powered lesson plan generation
- Export to Word documents
- Free API usage (Groq & Google Gemini)

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment:
   ```bash
   cp .env.template .env
   # Edit .env with your API keys
   ```

3. Add your PDF textbooks to the `pdfs/` folder

4. Run the pipeline:
   ```bash
   npm run ingest    # Process PDFs
   npm run generate  # Create lesson plans
   npm run export    # Export to Word
   ```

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

```
lesson-automation/
├── pdfs/           # Add your PDF textbooks here
├── output/         # Generated lesson plans
├── templates/      # Word document templates  
├── scripts/        # Processing scripts
├── logs/          # Process logs
└── .env           # API configuration
```

## Usage Examples

### Process a single chapter:
```javascript
import { processFile } from './scripts/ingest.js';
await processFile('./pdfs/social-studies-grade8.pdf');
```

### Generate lesson for specific topic:
```javascript
const academicEntry = {
  subject: "معاشرتی علوم",
  chapter: "سبق نمبر 7: عالمی جنگیں", 
  topic: "پہلی جنگِ عظیم کی کچھ بڑی وجوہات",
  grade: "ہشتم",
  duration_minutes: 50
};
```

## Troubleshooting

### Common Issues:
1. **OCR not working**: Install Tesseract with Urdu support
2. **Vector search fails**: Check Qdrant connection
3. **AI generation errors**: Verify API keys and rate limits

### Support:
- Check logs in `./logs/` folder
- Verify environment variables
- Test API connections
