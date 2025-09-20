#!/usr/bin/env node
/**
 * Lesson Plan Generator - From Academic Calendar to Complete Lesson Plan
 * Uses RAG to retrieve relevant content and AI to generate structured lesson plans
 * Uses local Transformers.js for embeddings (consistent with ingestion)
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { QdrantClient } from "@qdrant/js-client-rest";
import { pipeline } from "@xenova/transformers";
import Groq from "groq-sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import chalk from "chalk";
import ora from "ora";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

// Initialize clients
const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL,
  apiKey: process.env.QDRANT_API_KEY,
});

const groq = process.env.GROQ_API_KEY ? new Groq({
  apiKey: process.env.GROQ_API_KEY,
}) : null;

const genAI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;

// Global embedding pipeline (same as ingest.js)
let embeddingPipeline = null;

/**
 * Initialize the embedding pipeline (same model as ingest)
 */
async function initializeEmbeddingModel() {
  if (embeddingPipeline) return embeddingPipeline;

  const spinner = ora('Loading embedding model...').start();

  try {
    embeddingPipeline = await pipeline('feature-extraction', 'Xenova/distiluse-base-multilingual-cased-v2', {
      quantized: true,
    });

    spinner.succeed('Embedding model loaded');
    return embeddingPipeline;
  } catch (error) {
    spinner.fail('Failed to load embedding model');
    throw error;
  }
}

/**
 * Generate embeddings for search queries (using local model)
 */
async function generateQueryEmbedding(text) {
  if (!embeddingPipeline) {
    embeddingPipeline = await initializeEmbeddingModel();
  }

  try {
    const result = await embeddingPipeline(text, { pooling: 'mean', normalize: true });
    return Array.from(result.data);
  } catch (error) {
    console.error(chalk.red('Query embedding generation failed:', error.message));
    throw error;
  }
}

/**
 * Search relevant content from vector database
 */
async function searchRelevantContent(query, topK = 8) {
  const spinner = ora('Searching relevant content...').start();

  try {
    const queryVector = await generateQueryEmbedding(query);
    const collectionName = process.env.QDRANT_COLLECTION;

    const searchResult = await qdrant.search(collectionName, {
      vector: queryVector,
      limit: topK,
      with_payload: true,
      score_threshold: 0.3
    });

    spinner.succeed(`Found ${searchResult.length} relevant chunks`);

    return searchResult.map(item => ({
      content: item.payload.content,
      source: item.payload.source,
      score: item.score,
      chunk_index: item.payload.chunk_index
    }));

  } catch (error) {
    spinner.fail('Search failed');
    throw error;
  }
}

/**
 * Generate lesson plan using AI
 */
async function generateLessonPlan(academicEntry, relevantContent) {
  const spinner = ora('Generating lesson plan...').start();

  try {
    // Build context from retrieved content
    const contextChunks = relevantContent.map((item, index) =>
      `حوالہ ${index + 1} (${item.source}): ${item.content}`
    ).join('\n\n');

    const prompt = buildLessonPlanPrompt(academicEntry, contextChunks);

    let response;
    if (process.env.AI_PROVIDER === "groq" && groq) {
      response = await groq.chat.completions.create({
        messages: [
          {
            role: "system",
            content: "آپ ایک تجربہ کار اردو استاد ہیں جو پاکستانی نصابی کتابوں کی بنیاد پر منظم سبق منصوبے تیار کرتے ہیں۔"
          },
          {
            role: "user",
            content: prompt
          }
        ],
        model: "llama3-8b-8192",
        temperature: 0.3,
        max_tokens: 2000,
      });

      response = response.choices[0].message.content;
    } else if (genAI) {
      const model = genAI.getGenerativeModel({
        model: "gemini-1.5-flash",
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 2000,
        }
      });

      const result = await model.generateContent([
        "آپ ایک تجربہ کار اردو استاد ہیں جو پاکستانی نصابی کتابوں کی بنیاد پر منظم سبق منصوبے تیار کرتے ہیں۔",
        prompt
      ]);

      response = result.response.text();
    } else {
      throw new Error("No AI provider available");
    }

    spinner.succeed('Lesson plan generated');

    // Parse JSON response
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Could not extract JSON from response");
    }

    return JSON.parse(jsonMatch[0]);

  } catch (error) {
    spinner.fail('Generation failed');
    throw error;
  }
}

/**
 * Build the lesson plan generation prompt based on your sample format
 */
function buildLessonPlanPrompt(academicEntry, contextChunks) {
  return `
آپ کو ایک سبق منصوبہ تیار کرنا ہے۔ یہ بالکل اسی فارمیٹ میں ہونا چاہیے جو پاکستانی اسکولوں میں استعمال ہوتا ہے۔

**سبق کی تفصیلات:**
مضمون: ${academicEntry.subject}
باب/سبق: ${academicEntry.chapter}
جماعت: ${academicEntry.grade}
عنوان: ${academicEntry.topic}
دورانیہ: ${academicEntry.duration_minutes} منٹ
ٹرم: ${academicEntry.term}
سبقی منصوبہ نمبر: ${academicEntry.lesson_plan_number}

**نصابی مواد:**
${contextChunks}

**اہم ہدایات:** 
1. **تدریسی مقاصد**: صرف ایک مقصد لکھیں جو ٹھیک اسی topic سے match کرے
   - مثال: اگر topic "پہلی جنگِ عظیم کی کچھ بڑی وجوہات" ہے تو objective ہوگا: "پہلی جنگِ عظیم کی کچھ بڑی وجوہات بیان کر سکیں"

2. **تفویض کار**: مشق کے سوال نمبرز شامل کریں جیسے "مشق سوال نمبر (i) تا (ii)"

3. **JSON فارمیٹ میں جواب دیں**

JSON Schema:
{
  "subject": "${academicEntry.subject}",
  "chapter": "${academicEntry.chapter}",
  "grade": "${academicEntry.grade}", 
  "topic": "${academicEntry.topic}",
  "duration_minutes": ${academicEntry.duration_minutes},
  "term": "${academicEntry.term}",
  "date": "",
  "lesson_plan_number": ${academicEntry.lesson_plan_number},
  "objectives": ["${academicEntry.topic} بیان کر سکیں"],
  "teaching_aids": ["درسی کتاب (صفحہ نمبر: 90 تا 92)", "بورڈ اور مارکر", "عالمی نقشہ", "فوجی اتحادوں کی تصویریں"],
  "introduction": {
    "greeting": "جماعت کے کمرے میں مسکراتے ہوئے داخل ہو کر السّلام علیکم کہیں۔ بچوں سے سلام کا جواب لیں اور ان کی خیریت دریافت کریں",
    "questions": ["آپ پہلی جنگِ عظیم کے بارے میں کیا جانتے ہیں؟", "آپ کے خیال میں جنگیں کیوں شروع ہوتی ہیں؟", "اگر دو ملکوں کے درمیان دشمنی بڑھ جائے تو کیا مسائل پیدا ہوسکتے ہیں؟"],
    "topic_introduction": "آج ہم پہلی عالمی جنگ کے اسباب کے بارے میں پڑھیں گے اور جانیں گے کہ اس وقت دنیا میں ایسے حالات کیوں پیدا ہوئے جنہوں نے ایک بڑی جنگ کو جنم دیا"
  },
  "teaching_methodology": {
    "main_points": ["بورڈ پر عنوان لکھیں", "پہلی جنگ عظیم ۱۹۱۴ میں شروع ہوئی اور ۱۹۱۸ تک جاری رہی", "اس جنگ کے کئی بڑے اسباب تھے", "١ نوآبادیاتی رقابت", "٢ ہتھیاروں کی دوڑ", "٣ اتحادوں کا نظام", "٤ قوم پرستی", "٥ آسٹریا کے ولی عہد کا قتل"],
    "activities": ["طلبہ کو گروپوں میں تقسیم کریں", "ہر گروپ کو ایک سبب دیا جائے", "گروپ اپنا سبب بورڈ پر لکھے اور وضاحت کرے", "عالمی نقشہ دکھا کر اتحادوں کے ممالک نمایاں کریں", "کتاب کے صفحہ نمبر پچانوے تا چھیانوے پر سے ایک طالب علم بلند آواز میں پڑھ کر سنائے"]
  },
  "revision": "استاد آج کے سبق کا خلاصہ بیان کریں",
  "evaluation_questions": ["پہلی جنگ عظیم کب شروع ہوئی؟", "نوآبادیاتی رقابت کیا تھی؟", "اتحادوں کے نظام میں کون کون سے گروہ تھے؟", "جنگ کا فوری سبب کیا تھا؟"],
  "homework": ["مشق سوال نمبر (i) تا (ii)"]
}

اب JSON فارمیٹ میں مکمل سبق منصوبہ تیار کریں:`;
}

/**
 * Extract page references from content
 */
function extractPageReferences(content) {
  const pageMatches = content.match(/صفحہ\s*\d+/g) || [];
  const uniquePages = [...new Set(pageMatches)];
  return uniquePages.join(', ') || 'صفحہ 95-96';
}

/**
 * Save lesson plan to file
 */
async function saveLessonPlan(lessonPlan, academicEntry) {
  const outputDir = process.env.OUTPUT_FOLDER || './output';
  await fs.mkdir(outputDir, { recursive: true });

  const fileName = `lesson_${academicEntry.grade}_${academicEntry.subject}_${academicEntry.lesson_plan_number}.json`;
  const filePath = path.join(outputDir, fileName);

  await fs.writeFile(filePath, JSON.stringify(lessonPlan, null, 2), 'utf8');
  console.log(chalk.green(`Lesson plan saved: ${fileName}`));

  return filePath;
}

/**
 * Sample academic calendar entry (fallback only)
 */
const SAMPLE_ACADEMIC_ENTRY = {
  subject: "معاشرتی علوم",
  chapter: "عالمی جنگیں",
  grade: "ہشتم",
  topic: "پہلی جنگِ عظیم کی کچھ بڑی وجوہات",
  duration_minutes: 50,
  term: "سوم",
  date: "",
  lesson_plan_number: 1
};

/**
 * Main generation process - handles both single lesson and academic calendar
 */
async function main() {
  console.log(chalk.bold.blue("📚 Starting Lesson Plan Generation"));
  console.log(chalk.gray("=".repeat(50)));

  try {
    // Load academic calendar entries
    const calendarPath = './academic_calendar_sample.json';
    let academicEntries = [];

    try {
      const calendarData = await fs.readFile(calendarPath, 'utf8');
      const calendar = JSON.parse(calendarData);
      academicEntries = calendar.entries || [];
      console.log(chalk.blue(`📚 Found ${academicEntries.length} lessons in academic calendar`));
    } catch (error) {
      console.log(chalk.yellow("⚠️  No academic calendar found, using sample entry"));
      academicEntries = [SAMPLE_ACADEMIC_ENTRY];
    }

    if (academicEntries.length === 0) {
      console.log(chalk.red("❌ No lessons found to process"));
      return;
    }

    const results = [];

    // Process each academic entry
    for (let i = 0; i < academicEntries.length; i++) {
      const academicEntry = academicEntries[i];

      console.log(chalk.blue(`\n🔄 Processing lesson ${i + 1}/${academicEntries.length}:`));
      console.log(chalk.cyan(`📖 Topic: ${academicEntry.topic}`));
      console.log(chalk.gray("─".repeat(60)));

      try {
        // Search for relevant content
        const searchQuery = `${academicEntry.topic} ${academicEntry.chapter}`;
        const relevantContent = await searchRelevantContent(searchQuery);

        if (relevantContent.length === 0) {
          console.log(chalk.yellow("⚠️  No relevant content found for this topic"));
          results.push({ lesson: i + 1, success: false, error: "No relevant content found" });
          continue;
        }

        // Generate lesson plan
        const lessonPlan = await generateLessonPlan(academicEntry, relevantContent);

        // Save lesson plan
        const savedPath = await saveLessonPlan(lessonPlan, academicEntry);

        console.log(chalk.green(`✅ Generated: ${academicEntry.topic}`));
        console.log(chalk.gray(`📄 Saved to: ${savedPath}`));

        results.push({
          lesson: i + 1,
          success: true,
          topic: academicEntry.topic,
          file: savedPath
        });

        // Add delay between API calls to respect rate limits
        if (i < academicEntries.length - 1) {
          console.log(chalk.gray("⏳ Waiting 3 seconds before next lesson..."));
          await new Promise(resolve => setTimeout(resolve, 3000));
        }

      } catch (error) {
        console.error(chalk.red(`❌ Failed: ${academicEntry.topic}`));
        console.error(chalk.red(`Error: ${error.message}`));

        results.push({
          lesson: i + 1,
          success: false,
          topic: academicEntry.topic,
          error: error.message
        });
      }
    }

    // Final summary
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    console.log(chalk.bold.blue("\n📊 Generation Summary:"));
    console.log(chalk.green(`✅ Successful: ${successful}`));
    if (failed > 0) {
      console.log(chalk.red(`❌ Failed: ${failed}`));
    }

    // List all generated files
    const successfulResults = results.filter(r => r.success);
    if (successfulResults.length > 0) {
      console.log(chalk.blue("\n📄 Generated Lesson Plans:"));
      successfulResults.forEach(result => {
        console.log(chalk.cyan(`${result.lesson}. ${result.topic.substring(0, 60)}...`));
        console.log(chalk.gray(`   File: ${result.file}`));
      });
    }

    // List failed lessons
    const failedResults = results.filter(r => !r.success);
    if (failedResults.length > 0) {
      console.log(chalk.red("\n❌ Failed Lessons:"));
      failedResults.forEach(result => {
        console.log(chalk.red(`${result.lesson}. ${result.topic}: ${result.error}`));
      });
    }

    console.log(chalk.bold.green(`\n🎉 Processing completed! ${successful}/${academicEntries.length} lessons generated.`));

  } catch (error) {
    console.error(chalk.red("❌ Generation failed:", error.message));
    console.error(chalk.gray(error.stack));
    process.exit(1);
  }
}

// Function to process academic calendar file
export async function processAcademicCalendar(calendarPath) {
  // This function can be enhanced to read academic calendar files
  // and generate multiple lesson plans
  console.log("Processing academic calendar:", calendarPath);
  // Implementation depends on your academic calendar format
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

main()