#!/usr/bin/env node
/**
 * Debug Qdrant connection issues
 */

import { QdrantClient } from "@qdrant/js-client-rest";
import chalk from "chalk";
import dotenv from "dotenv";

dotenv.config();

async function testConnection() {
  console.log(chalk.blue("Testing Qdrant Connection..."));
  console.log(`URL: ${process.env.QDRANT_URL}`);
  console.log(`Collection: ${process.env.QDRANT_COLLECTION}`);
  
  const qdrant = new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_API_KEY,
  });

  try {
    // Test basic connection
    console.log(chalk.yellow("\n1. Testing basic connection..."));
    const collections = await qdrant.getCollections();
    console.log(chalk.green("✓ Connection successful"));
    console.log(`Found ${collections.collections.length} collections`);
    
    // Test specific collection
    console.log(chalk.yellow("\n2. Testing collection access..."));
    const collection = await qdrant.getCollection(process.env.QDRANT_COLLECTION);
    console.log(chalk.green("✓ Collection accessible"));
    console.log(`Points count: ${collection.points_count}`);
    
    // Test search functionality
    console.log(chalk.yellow("\n3. Testing search functionality..."));
    
    if (collection.points_count > 0) {
      // Create a dummy vector for search (768 dimensions, all zeros)
      const dummyVector = new Array(768).fill(0.1);
      
      const searchResult = await qdrant.search(process.env.QDRANT_COLLECTION, {
        vector: dummyVector,
        limit: 3,
        with_payload: true
      });
      
      console.log(chalk.green("✓ Search successful"));
      console.log(`Found ${searchResult.length} results`);
      
      if (searchResult.length > 0) {
        console.log("Sample result:", {
          id: searchResult[0].id,
          score: searchResult[0].score,
          payload_keys: Object.keys(searchResult[0].payload || {})
        });
      }
    } else {
      console.log(chalk.yellow("⚠ No data in collection to search"));
    }
    
    console.log(chalk.bold.green("\n✅ All tests passed!"));
    
  } catch (error) {
    console.error(chalk.red("\n❌ Connection test failed:"));
    console.error(chalk.red(`Error: ${error.message}`));
    
    if (error.message.includes('fetch failed')) {
      console.log(chalk.yellow("\n🔍 Troubleshooting suggestions:"));
      console.log("• Check your internet connection");
      console.log("• Verify Qdrant URL is correct (should include https://)");
      console.log("• Check if your firewall is blocking the connection");
      console.log("• Try accessing the Qdrant dashboard in browser");
      console.log("• Verify your API key is still valid");
    }
    
    if (error.message.includes('401') || error.message.includes('403')) {
      console.log(chalk.yellow("\n🔑 Authentication issue:"));
      console.log("• Check your QDRANT_API_KEY is correct");
      console.log("• Verify the API key hasn't expired");
    }
  }
}

testConnection().catch(console.error);