#!/usr/bin/env node
/**
 * Main Orchestrator - Complete lesson automation pipeline
 * Coordinates PDF ingestion, lesson generation, and document export
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import chalk from "chalk";
import ora from "ora";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config();

/**
 * Process academic calendar and generate multiple lesson plans
 */
async function processAcademicCalendar(calendarPath) {
  console.log(chalk.blue(`Processing academic calendar: ${calendarPath}`));
  
  try {
    const calendarData = await fs.readFile(calendarPath, 'utf8');
    const calendar = JSON.parse(calendarData);
    
    if (!calendar.entries || !Array.isArray(calendar.entries)) {
      throw new Error("Invalid calendar format - expected 'entries' array");
    }
    
    console.log(chalk.green(`Found ${calendar.entries.length} lesson entries to process`));
    
    // Import generation function
    const { generateLessonPlan, searchRelevantContent, saveLessonPlan } = await import('./scripts/generate.js');
    
    const results = [];
    
    for (let i = 0; i < calendar.entries.length; i++) {
      const entry = calendar.entries[i];
      console.log(chalk.blue(`\nProcessing lesson ${i + 1}/${calendar.entries.length}: ${entry.topic}`));
      
      try {
        // Search for relevant content
        const searchQuery = `${entry.topic} ${entry.chapter}`;
        const relevantContent = await searchRelevantContent(searchQuery);
        
        if (relevantContent.length === 0) {
          console.log(chalk.yellow(`No relevant content found for: ${entry.topic}`));
          continue;
        }
        
        // Generate lesson plan
        const lessonPlan = await generateLessonPlan(entry, relevantContent);
        
        // Save lesson plan
        const savedPath = await saveLessonPlan(lessonPlan, entry);
        
        results.push({
          entry,
          success: true,
          outputPath: savedPath
        });
        
        console.log(chalk.green(`✓ Generated: ${entry.topic}`));
        
        // Rate limiting delay
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        console.error(chalk.red(`✗ Failed to generate lesson for: ${entry.topic}`));
        console.error(chalk.gray(`  Error: ${error.message}`));
        
        results.push({
          entry,
          success: false,
          error: error.message
        });
      }
    }
    
    // Summary
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    
    console.log(chalk.bold.blue(`\nProcessing Summary:`));
    console.log(chalk.green(`✓ Successful: ${successful}`));
    if (failed > 0) {
      console.log(chalk.red(`✗ Failed: ${failed}`));
    }
    
    return results;
    
  } catch (error) {
    console.error(chalk.red(`Failed to process academic calendar: ${error.message}`));
    throw error;
  }
}

/**
 * Run complete pipeline
 */
async function runCompletePipeline() {
  console.log(chalk.bold.blue("🔄 Running Complete Lesson Automation Pipeline"));
  console.log(chalk.gray("=".repeat(60)));
  
  const steps = [
    {
      name: "PDF Ingestion",
      command: "ingest",
      description: "Extract and index content from PDF textbooks"
    },
    {
      name: "Lesson Generation", 
      command: "generate",
      description: "Generate lesson plans from academic calendar"
    },
    {
      name: "Document Export",
      command: "export", 
      description: "Export lesson plans to Word documents"
    }
  ];
  
  try {
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      console.log(chalk.bold.cyan(`\nStep ${i + 1}/3: ${step.name}`));
      console.log(chalk.gray(step.description));
      console.log(chalk.gray("-".repeat(40)));
      
      // Dynamic import to avoid loading all modules at startup
      let module;
      switch (step.command) {
        case 'ingest':
          module = await import('./scripts/ingest.js');
          await module.main();
          break;
        case 'generate':
          // Check if academic calendar exists
          const calendarPath = './academic_calendar_sample.json';
          try {
            await fs.access(calendarPath);
            const results = await processAcademicCalendar(calendarPath);
            console.log(chalk.green(`Generated ${results.filter(r => r.success).length} lesson plans`));
          } catch {
            console.log(chalk.yellow("No academic calendar found, generating single sample lesson..."));
            module = await import('./scripts/generate.js');
            await module.main();
          }
          break;
        case 'export':
          module = await import('./scripts/exportDocx.js');
          await module.main();
          break;
      }
      
      console.log(chalk.green(`✓ ${step.name} completed`));
    }
    
    console.log(chalk.bold.green("\n🎉 Pipeline completed successfully!"));
    console.log(chalk.blue("Check the ./output folder for your lesson plans"));
    
  } catch (error) {
    console.error(chalk.red(`\n❌ Pipeline failed: ${error.message}`));
    console.error(chalk.gray("Check the logs and verify your API keys"));
    process.exit(1);
  }
}

/**
 * Interactive CLI menu
 */
async function showMenu() {
  console.log(chalk.bold.blue("📚 Lesson Plan Automation System"));
  console.log(chalk.gray("=".repeat(40)));
  console.log(chalk.cyan("1. Run complete pipeline"));
  console.log(chalk.cyan("2. Ingest PDFs only"));
  console.log(chalk.cyan("3. Generate lessons only"));
  console.log(chalk.cyan("4. Export to Word only"));
  console.log(chalk.cyan("5. Process academic calendar"));
  console.log(chalk.cyan("6. Setup/Test connections"));
  console.log(chalk.cyan("0. Exit"));
  console.log(chalk.gray("-".repeat(40)));
  
  // For now, auto-run complete pipeline
  // In a real implementation, you'd use readline for user input
  console.log(chalk.yellow("Auto-running complete pipeline..."));
  await runCompletePipeline();
}

/**
 * Setup and verification
 */
async function verifySetup() {
  const requiredFiles = [
    '.env',
    'pdfs',
    'output',
    'scripts/ingest.js',
    'scripts/generate.js',
    'scripts/exportDocx.js'
  ];
  
  const missing = [];
  
  for (const file of requiredFiles) {
    try {
      await fs.access(file);
    } catch {
      missing.push(file);
    }
  }
  
  if (missing.length > 0) {
    console.log(chalk.red("Missing required files/directories:"));
    missing.forEach(file => console.log(chalk.red(`  - ${file}`)));
    console.log(chalk.yellow("\nRun setup first: npm run setup"));
    return false;
  }
  
  return true;
}

/**
 * Main entry point
 */
async function main() {
  try {
    // Verify setup
    const setupOk = await verifySetup();
    if (!setupOk) {
      process.exit(1);
    }
    
    // Check for command line arguments
    const command = process.argv[2];
    
    switch (command) {
      case 'pipeline':
        await runCompletePipeline();
        break;
      case 'calendar':
        const calendarPath = process.argv[3] || './academic_calendar_sample.json';
        await processAcademicCalendar(calendarPath);
        break;
      case 'menu':
        await showMenu();
        break;
      default:
        await showMenu();
    }
    
  } catch (error) {
    console.error(chalk.red("System error:", error.message));
    console.error(chalk.gray(error.stack));
    process.exit(1);
  }
}

// Export functions for use in other modules
export { 
  processAcademicCalendar, 
  runCompletePipeline,
  verifySetup 
};

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

main()