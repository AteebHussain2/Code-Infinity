#!/usr/bin/env node
/**
 * Debug script to check Qdrant collection and fix dimension issues
 */

import { QdrantClient } from "@qdrant/js-client-rest";
import { pipeline } from "@xenova/transformers";
import chalk from "chalk";
import ora from "ora";
import dotenv from "dotenv";

dotenv.config();

const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL,
  apiKey: process.env.QDRANT_API_KEY,
});

async function checkCollection() {
  console.log(chalk.blue("Checking Qdrant collection..."));
  
  try {
    const collectionInfo = await qdrant.getCollection(process.env.QDRANT_COLLECTION);
    console.log(chalk.green("Collection exists:"));
    console.log(JSON.stringify(collectionInfo, null, 2));
    
    return collectionInfo;
  } catch (error) {
    console.log(chalk.red("Collection check failed:", error.message));
    return null;
  }
}

async function testEmbedding() {
  console.log(chalk.blue("Testing embedding generation..."));
  const spinner = ora('Loading model...').start();
  
  try {
    const embeddingPipeline = await pipeline('feature-extraction', 'Xenova/distiluse-base-multilingual-cased-v2', {
      quantized: true,
    });
    
    spinner.succeed('Model loaded');
    
    const testText = "یہ ایک ٹیسٹ ہے This is a test";
    const result = await embeddingPipeline(testText, { pooling: 'mean', normalize: true });
    const embedding = Array.from(result.data);
    
    console.log(chalk.green(`Embedding dimension: ${embedding.length}`));
    console.log(chalk.gray(`Sample values: [${embedding.slice(0, 5).map(v => v.toFixed(4)).join(', ')}...]`));
    
    return embedding.length;
    
  } catch (error) {
    spinner.fail('Embedding test failed');
    console.error(chalk.red(error.message));
    return null;
  }
}

async function recreateCollection(vectorSize) {
  const collectionName = process.env.QDRANT_COLLECTION;
  console.log(chalk.yellow(`Recreating collection '${collectionName}' with vector size ${vectorSize}...`));
  
  try {
    // Delete existing collection
    await qdrant.deleteCollection(collectionName);
    console.log(chalk.yellow("Deleted existing collection"));
    
    // Create new collection with correct dimensions
    await qdrant.createCollection(collectionName, {
      vectors: {
        size: vectorSize,
        distance: "Cosine"
      }
    });
    
    console.log(chalk.green("Collection recreated successfully"));
    
    // Verify
    const newCollection = await qdrant.getCollection(collectionName);
    console.log(chalk.blue("New collection config:"));
    console.log(JSON.stringify(newCollection.config, null, 2));
    
  } catch (error) {
    console.error(chalk.red("Failed to recreate collection:", error.message));
  }
}

async function main() {
  console.log(chalk.bold.blue("Qdrant Debug Tool"));
  console.log(chalk.gray("=".repeat(30)));
  
  console.log(chalk.cyan("Environment:"));
  console.log(`URL: ${process.env.QDRANT_URL}`);
  console.log(`Collection: ${process.env.QDRANT_COLLECTION}`);
  console.log(`API Key: ${process.env.QDRANT_API_KEY ? 'Set' : 'Missing'}`);
  console.log();
  
  // Check current collection
  const collection = await checkCollection();
  
  // Test embedding
  const embeddingSize = await testEmbedding();
  
  if (collection && embeddingSize) {
    const currentVectorSize = collection.config?.params?.vectors?.size || collection.config?.params?.vector?.size;
    
    console.log(chalk.yellow(`Current collection vector size: ${currentVectorSize}`));
    console.log(chalk.yellow(`Actual embedding size: ${embeddingSize}`));
    
    if (currentVectorSize !== embeddingSize) {
      console.log(chalk.red("❌ Vector size mismatch detected!"));
      
      const readline = await import('readline');
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });
      
      rl.question('Do you want to recreate the collection? (y/N): ', async (answer) => {
        if (answer.toLowerCase() === 'y') {
          await recreateCollection(embeddingSize);
        } else {
          console.log(chalk.yellow("Collection not recreated. Please fix manually."));
        }
        rl.close();
      });
    } else {
      console.log(chalk.green("✅ Vector sizes match!"));
    }
  }
}

main().catch(console.error);