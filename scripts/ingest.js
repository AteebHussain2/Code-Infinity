#!/usr/bin/env node
/**
 * PDF Ingestion Script - Extract, Chunk, Embed, and Store
 * Uses Transformers.js for local embeddings (pure JavaScript, no Python)
 * Supports: PDFs, Word docs, with OCR fallback for scanned Urdu content
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import Tesseract from "tesseract.js";
import { QdrantClient } from "@qdrant/js-client-rest";
import { pipeline } from "@xenova/transformers";
import chalk from "chalk";
import ora from "ora";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

// Configuration
const CONFIG = {
  pdfFolder: process.env.PDF_FOLDER || "./pdfs",
  chunkSize: 1500,
  chunkOverlap: 150,
  maxRetries: 3,
  batchSize: 10,
  embeddingModel: "Xenova/distiluse-base-multilingual-cased-v2",
};

// Initialize clients
const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL,
  apiKey: process.env.QDRANT_API_KEY,
});

// Global embedding pipeline (initialize once)
let embeddingPipeline = null;

/**
 * Initialize the embedding pipeline
 */
async function initializeEmbeddingModel() {
  if (embeddingPipeline) return embeddingPipeline;
  
  const spinner = ora('Loading embedding model (first time may take a few minutes)...').start();
  
  try {
    embeddingPipeline = await pipeline('feature-extraction', CONFIG.embeddingModel, {
      quantized: true, // Use quantized model for faster loading/smaller size
    });
    
    spinner.succeed('Embedding model loaded successfully');
    return embeddingPipeline;
  } catch (error) {
    spinner.fail('Failed to load embedding model');
    console.error(chalk.red('Model loading error:', error.message));
    console.log(chalk.yellow('\nTo fix this, ensure you have internet connection for initial model download'));
    throw error;
  }
}

/**
 * Generate embeddings using Transformers.js
 */
async function generateEmbedding(text) {
  if (!embeddingPipeline) {
    embeddingPipeline = await initializeEmbeddingModel();
  }
  
  try {
    const result = await embeddingPipeline(text, { pooling: 'mean', normalize: true });
    return Array.from(result.data);
  } catch (error) {
    console.error(chalk.red('Embedding generation failed:', error.message));
    throw error;
  }
}

/**
 * Generate embeddings in batch for efficiency
 */
async function generateEmbeddingsBatch(texts) {
  if (!embeddingPipeline) {
    embeddingPipeline = await initializeEmbeddingModel();
  }
  
  try {
    const embeddings = [];
    
    // Process in smaller batches to avoid memory issues
    for (let i = 0; i < texts.length; i += 5) {
      const batch = texts.slice(i, i + 5);
      
      for (const text of batch) {
        const result = await embeddingPipeline(text, { pooling: 'mean', normalize: true });
        embeddings.push(Array.from(result.data));
      }
    }
    
    return embeddings;
  } catch (error) {
    console.error(chalk.red('Batch embedding generation failed:', error.message));
    throw error;
  }
}

/**
 * Smart text chunking with overlap
 */
function chunkText(text, chunkSize = CONFIG.chunkSize, overlap = CONFIG.chunkOverlap) {
  if (!text || text.length < 100) return [];
  
  const chunks = [];
  
  // Split by sentences (Urdu and English)
  const sentences = text.split(/[۔!?।\n.!?]+/).filter(s => s.trim().length > 20);
  
  let currentChunk = "";
  let currentLength = 0;
  
  for (const sentence of sentences) {
    const sentenceLength = sentence.trim().length;
    
    // If adding this sentence exceeds chunk size and we have content
    if (currentLength + sentenceLength > chunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      
      // Create overlap by taking last few sentences
      const words = currentChunk.split(' ');
      const overlapWords = words.slice(-Math.floor(overlap / 10));
      currentChunk = overlapWords.join(' ') + ' ' + sentence.trim();
      currentLength = currentChunk.length;
    } else {
      currentChunk += (currentChunk ? ' ' : '') + sentence.trim();
      currentLength += sentenceLength;
    }
  }
  
  // Add final chunk if it has content
  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }
  
  // Filter chunks that are too short or too long
  return chunks.filter(chunk => chunk.length >= 100 && chunk.length <= chunkSize * 1.5);
}

/**
 * OCR fallback for scanned content
 */
async function performOCR(buffer, lang = "urd+eng") {
  const spinner = ora("Performing OCR on scanned content...").start();
  
  try {
    const { data: { text, confidence } } = await Tesseract.recognize(buffer, lang, {
      logger: m => {
        if (m.status === 'recognizing text') {
          spinner.text = `OCR Progress: ${Math.round(m.progress * 100)}%`;
        }
      }
    });
    
    spinner.succeed(`OCR completed (confidence: ${Math.round(confidence)}%)`);
    return text;
  } catch (error) {
    spinner.fail("OCR failed");
    throw error;
  }
}

/**
 * Process different file types
 */
async function processFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const fileName = path.basename(filePath);
  
  console.log(chalk.blue(`Processing: ${fileName}`));
  
  try {
    let content = "";
    let metadata = { 
      source: fileName, 
      type: ext,
      processed_at: new Date().toISOString()
    };
    
    // Extract content based on file type
    if (ext === '.pdf') {
      const buffer = await fs.readFile(filePath);
      const pdfData = await pdfParse(buffer);
      content = pdfData.text;
      metadata.pages = pdfData.numpages;
      
      // OCR fallback for scanned PDFs
      if (content.length < 500 && pdfData.numpages > 0) {
        console.log(chalk.yellow("Low text content detected, attempting OCR..."));
        try {
          const ocrText = await performOCR(buffer);
          if (ocrText.length > content.length) {
            content = ocrText;
            metadata.ocr_used = true;
          }
        } catch (ocrError) {
          console.log(chalk.red("OCR failed:", ocrError.message));
        }
      }
      
    } else if (ext === '.docx') {
      const buffer = await fs.readFile(filePath);
      const result = await mammoth.extractRawText({ buffer });
      content = result.value;
      
    } else if (ext === '.txt') {
      content = await fs.readFile(filePath, 'utf8');
    } else {
      console.log(chalk.yellow(`Unsupported file type: ${ext}`));
      return [];
    }
    
    // Validate content
    if (!content || content.trim().length < 100) {
      console.log(chalk.yellow(`Insufficient content extracted from ${fileName} (${content.length} chars)`));
      return [];
    }
    
    // Clean content
    content = content
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\s+/g, ' ')
      .trim();
    
    console.log(chalk.green(`Extracted ${content.length} characters from ${fileName}`));
    
    // Create chunks
    const chunks = chunkText(content);
    console.log(chalk.blue(`Created ${chunks.length} chunks`));
    
    if (chunks.length === 0) {
      console.log(chalk.yellow(`No valid chunks created from ${fileName}`));
      return [];
    }
    
    // Generate embeddings
    const vectors = [];
    const spinner = ora('Generating embeddings...').start();
    
    for (let i = 0; i < chunks.length; i += CONFIG.batchSize) {
      const batch = chunks.slice(i, i + CONFIG.batchSize);
      
      try {
        spinner.text = `Generating embeddings: ${i + 1}-${Math.min(i + batch.length, chunks.length)}/${chunks.length}`;
        
        const embeddings = await generateEmbeddingsBatch(batch);
        
        for (let j = 0; j < batch.length; j++) {
          // Use simple integer IDs (guaranteed to work with Qdrant)
          const vectorId = Date.now() + (i + j);
          
          vectors.push({
            id: vectorId,
            vector: embeddings[j],
            payload: {
              ...metadata,
              chunk_index: i + j,
              content: batch[j],
              content_length: batch[j].length,
              original_filename: fileName  // Keep original name in payload
            }
          });
        }
        
      } catch (error) {
        console.log(chalk.red(`Failed to embed batch starting at chunk ${i}:`, error.message));
      }
    }
    
    spinner.succeed(`Generated ${vectors.length} embeddings`);
    return vectors;
    
  } catch (error) {
    console.error(chalk.red(`Error processing ${fileName}:`, error.message));
    return [];
  }
}

/**
 * Initialize Qdrant collection
 */
async function initializeCollection() {
  const collectionName = process.env.QDRANT_COLLECTION || 'lesson_books';
  
  try {
    // Check if collection exists
    await qdrant.getCollection(collectionName);
    console.log(chalk.green(`Collection '${collectionName}' already exists`));
  } catch (error) {
    console.log(chalk.blue(`Creating collection '${collectionName}'...`));
    await qdrant.createCollection(collectionName, {
      vectors: {
        size: 512, // distiluse embedding dimension
        distance: "Cosine"
      }
    });
    console.log(chalk.green(`Collection '${collectionName}' created`));
  }
}

/**
 * Store vectors in Qdrant
 */
async function storeVectors(vectors) {
  if (vectors.length === 0) return;
  
  const collectionName = process.env.QDRANT_COLLECTION || 'lesson_books';
  const spinner = ora('Storing vectors in Qdrant...').start();
  
  try {
    // Validate first vector structure
    const firstVector = vectors[0];
    console.log(chalk.gray(`Sample vector - ID: ${firstVector.id}, Vector length: ${firstVector.vector.length}, Payload keys: ${Object.keys(firstVector.payload).join(', ')}`));
    
    // Store in batches
    for (let i = 0; i < vectors.length; i += CONFIG.batchSize) {
      const batch = vectors.slice(i, i + CONFIG.batchSize);
      
      try {
        await qdrant.upsert(collectionName, {
          wait: true,
          points: batch
        });
        
        spinner.text = `Stored ${Math.min(i + CONFIG.batchSize, vectors.length)}/${vectors.length} vectors`;
      } catch (batchError) {
        spinner.fail(`Failed at batch ${i}-${i + batch.length}`);
        console.error(chalk.red('Batch error details:'), batchError.message);
        console.error(chalk.gray('Sample point structure:'), JSON.stringify(batch[0], null, 2));
        throw batchError;
      }
    }
    
    spinner.succeed(`Stored ${vectors.length} vectors in Qdrant`);
  } catch (error) {
    spinner.fail("Failed to store vectors");
    console.error(chalk.red('Storage error details:'), error);
    throw error;
  }
}

/**
 * Main ingestion process
 */
async function main() {
  console.log(chalk.bold.blue("📚 PDF Ingestion Pipeline"));
  console.log(chalk.gray("Using Transformers.js for local embeddings"));
  console.log(chalk.gray("=".repeat(50)));
  
  try {
    // Initialize embedding model
    await initializeEmbeddingModel();
    
    // Initialize collection
    await initializeCollection();
    
    // Get all files
    const files = await fs.readdir(CONFIG.pdfFolder);
    const supportedFiles = files.filter(f => 
      ['.pdf', '.docx', '.txt'].includes(path.extname(f).toLowerCase())
    );
    
    if (supportedFiles.length === 0) {
      console.log(chalk.yellow("No supported files found in", CONFIG.pdfFolder));
      return;
    }
    
    console.log(chalk.blue(`Found ${supportedFiles.length} files to process`));
    
    // Process each file
    let totalVectors = 0;
    for (const file of supportedFiles) {
      const filePath = path.join(CONFIG.pdfFolder, file);
      const vectors = await processFile(filePath);
      
      if (vectors.length > 0) {
        await storeVectors(vectors);
        totalVectors += vectors.length;
      }
      
      console.log(chalk.gray("-".repeat(30)));
    }
    
    console.log(chalk.bold.green(`✅ Ingestion completed!`));
    console.log(chalk.green(`📊 Total vectors stored: ${totalVectors}`));
    
    // Save statistics
    const stats = {
      files_processed: supportedFiles.length,
      total_vectors: totalVectors,
      timestamp: new Date().toISOString()
    };
    
    await fs.mkdir('./logs', { recursive: true });
    await fs.writeFile('./logs/ingestion_stats.json', JSON.stringify(stats, null, 2));
    
  } catch (error) {
    console.error(chalk.red("❌ Ingestion failed:", error.message));
    process.exit(1);
  }
}

// Export functions
export { processFile, generateEmbedding };

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

main()