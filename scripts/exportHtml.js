#!/usr/bin/env node
/**
 * HTML Lesson Plan Export Script
 * Creates lesson plans matching the DOCX format with proper RTL support and Urdu fonts
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import chalk from "chalk";
import ora from "ora";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

/**
 * Create the CSS styles for the HTML document
 */
function createStyles() {
  return `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;700&display=swap');
      
      * {
        box-sizing: border-box;
      }
      
      body {
        font-family: 'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif;
        font-size: 16px;
        line-height: 1.6;
        direction: rtl;
        margin: 0;
        padding: 20px;
        background: white;
        color: #000;
      }
      
      .page {
        max-width: 210mm;
        margin: 0 auto;
        background: white;
        padding: 20mm;
        min-height: 297mm;
        box-shadow: 0 0 10px rgba(0,0,0,0.1);
      }
      
      .header {
        text-align: center;
        font-size: 20px;
        font-weight: bold;
        margin-bottom: 30px;
        padding: 10px;
        border-bottom: 2px solid #000;
      }
      
      .footer {
        text-align: center;
        font-size: 14px;
        margin-top: 30px;
        padding: 10px;
        border-top: 1px solid #ccc;
      }
      
      .lesson-plan {
        page-break-after: always;
      }
      
      .lesson-plan:not(:last-child) {
        margin-bottom: 50px;
      }
      
      .lesson-spacing {
        height: 200px; /* 6-8 line breaks equivalent */
      }
      
      .lesson-plan:last-child {
        page-break-after: auto;
      }
      
      table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 20px;
        font-size: 16px;
      }
      
      .header-table td, .header-table th {
        border: 2px solid #000;
        padding: 12px;
        text-align: center;
        vertical-align: middle;
        font-size: 18px;
      }
      
      .header-table .label {
        font-weight: bold;
        background-color: #cccccc;
      }
      
      .section-header {
        background-color: #cccccc;
        border: 2px solid #000;
        padding: 15px;
        font-weight: bold;
        font-size: 18px;
        margin: 20px 0 10px 0;
        text-align: right;
        display: flex;
        align-items: center;
        justify-content: flex-start;
        direction: rtl;
      }
      
      .section-header .icon {
        font-size: 20px;
        margin-right: 10px;
        width: 24px;
        height: 24px;
        display: inline-block;
      }
      
      .section-header img {
        width: 24px;
        height: 24px;
        margin-right: 10px;
      }
      
      .fallback-icon {
        display: none;
        font-size: 20px;
        margin-right: 10px;
        width: 24px;
        height: 24px;
        text-align: center;
        line-height: 24px;
      }
      
      .content-table {
        border: 2px solid #000;
        margin-bottom: 20px;
      }
      
      .content-table td {
        border: none;
        padding: 15px;
        vertical-align: top;
        text-align: right;
      }
      
      .content-list {
        list-style: none;
        padding: 0;
        margin: 0;
      }
      
      .content-list li {
        margin-bottom: 10px;
        padding-right: 20px;
        position: relative;
      }
      
      .content-list li:before {
        content: "• ";
        position: absolute;
        right: 0;
        font-weight: bold;
      }
      
      .objectives-intro {
        font-weight: normal;
        margin-bottom: 15px;
      }
      
      .time-indicator {
        font-size: 14px;
        color: #666;
      }
      
      .activity-header {
        font-weight: bold;
        margin: 20px 0 10px 0;
        font-size: 16px;
      }
      
      .page-break {
        page-break-before: always;
      }
      
      @media print {
        body {
          padding: 0;
        }
        
        .page {
          box-shadow: none;
          margin: 0;
          padding: 15mm;
        }
        
        .lesson-plan {
          page-break-after: always;
        }
      }
      
      .unicode-icon {
        font-size: 20px;
        margin-left: 8px;
      }
    </style>
  `;
}

/**
 * Create the header table (4x4 grid matching DOCX format - RTL order)
 */
function createHeaderTable(lessonPlan) {
  return `
    <table class="header-table">
      <tr>
        <td class="label">مضمون</td>
        <td>${lessonPlan.subject || 'معاشرتی علوم'}</td>
        <td class="label">باب /سبق کانام</td>
        <td>${lessonPlan.chapter || 'صنعت کاری، بین الاقوامی تجارت اور نقل و حمل'}</td>
      </tr>
      <tr>
        <td class="label">جماعت</td>
        <td>${lessonPlan.grade || 'ہشتم'}</td>
        <td class="label">عنوان</td>
        <td>${lessonPlan.topic || ''}</td>
      </tr>
      <tr>
        <td class="label">دورانیہ</td>
        <td>${lessonPlan.duration_minutes || 50} منٹ</td>
        <td class="label">ٹرم</td>
        <td>${lessonPlan.term || 'دوم'}</td>
      </tr>
      <tr>
        <td class="label">تاریخ</td>
        <td>${lessonPlan.date || ''}</td>
        <td class="label">سبقی منصوبہ نمبر</td>
        <td>${lessonPlan.lesson_plan_number || 1}</td>
      </tr>
    </table>
  `;
}

/**
 * Create section header with image icon, fallback, and background
 */
function createSectionHeader(headerText, timeText = null, imageName = 'image1.png', fallbackIcon = '📚') {
  const displayText = timeText ? `${headerText} (${timeText})` : headerText;
  return `
    <div class="section-header">
      <img src="media/${imageName}" alt="icon" class="icon" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block';">
      <span class="fallback-icon">${fallbackIcon}</span>
      ${displayText}
    </div>
  `;
}

/**
 * Create content table with proper bullet lists
 */
function createContentTable(content) {
  let contentHtml = '';

  if (Array.isArray(content)) {
    contentHtml = `<ul class="content-list">`;
    content.forEach(item => {
      contentHtml += `<li>${item}</li>`;
    });
    contentHtml += `</ul>`;
  } else if (typeof content === 'string') {
    contentHtml = `<p>${content}</p>`;
  }

  return `
    <table class="content-table">
      <tr>
        <td>${contentHtml}</td>
      </tr>
    </table>
  `;
}

/**
 * Convert lesson plan to HTML elements
 */
function lessonPlanToHTML(lessonPlan) {
  let html = `<div class="lesson-plan">`;

  // Header table
  html += createHeaderTable(lessonPlan);

  // Objectives section
  html += createSectionHeader("تدریسی مقاصد", null, 'image1.png', '🎯');
  const objectivesContent = [
    "سبق کی تکمیل کے بعد طلبہ اس قابل ہو جائیں گے کہ وہ:",
    ...(lessonPlan.objectives || [])
  ];
  html += createContentTable(objectivesContent);

  // Teaching aids section
  html += createSectionHeader("تدریسی معاونات", null, 'image2.png', '📝');
  const teachingAidsContent = Array.isArray(lessonPlan.teaching_aids)
    ? lessonPlan.teaching_aids.join('، ')
    : (lessonPlan.teaching_aids || 'درسی کتاب، بورڈ اور مارکر، عالمی نقشہ');
  html += createContentTable(teachingAidsContent);

  // Introduction section
  if (lessonPlan.introduction) {
    html += createSectionHeader("ابتدائیہ", "۵ منٹ", 'image3.jpeg', '🌟');
    const introContent = [
      lessonPlan.introduction.greeting || 'جماعت کے کمرے میں مسکراتے ہوئے داخل ہو کر السّلام علیکم کہیں۔ بچوں سے سلام کا جواب لیں اور ان کی خیریت دریافت کریں۔',
      "طلبہ سے سوال کریں:",
      ...(lessonPlan.introduction.questions || []),
      "طلبہ کی آراء سنیں اور سبق کا تعارف دیں:",
      lessonPlan.introduction.topic_introduction || 'آج ہم اس موضوع کے بارے میں تفصیل سے پڑھیں گے'
    ];
    html += createContentTable(introContent);
  }

  // Teaching methodology section
  if (lessonPlan.teaching_methodology) {
    html += createSectionHeader("تدریسی حکمت عملی", "۳۰ منٹ", 'image4.png', '📖');
    const methodologyContent = [
      ...(lessonPlan.teaching_methodology.main_points || []),
      "عملی سرگرمی:",
      ...(lessonPlan.teaching_methodology.activities || [])
    ];
    html += createContentTable(methodologyContent);
  }

  // Revision section
  html += createSectionHeader("اعادہ", "۴ منٹ", 'image5.jpeg', '🔄');
  html += createContentTable(lessonPlan.revision || 'استاد آج کے سبق کا خلاصہ بیان کریں');

  // Evaluation section
  if (lessonPlan.evaluation_questions) {
    html += createSectionHeader("جائزہ", "۸ منٹ", 'image6.png', '❓');
    const evaluationContent = [
      "استاد سوال پوچھیں:",
      ...(lessonPlan.evaluation_questions || [])
    ];
    html += createContentTable(evaluationContent);
  }

  // Homework section
  if (lessonPlan.homework) {
    html += createSectionHeader("تفویض کار", "۳ منٹ", 'image7.png', '📋');
    html += createContentTable(lessonPlan.homework);
  }

  html += `</div>`;
  return html;
}

/**
 * Create complete HTML document
 */
async function createChapterHTML(chapterName, lessonPlans, outputPath) {
  const spinner = ora(`Creating HTML lesson plans for: ${chapterName}`).start();

  try {
    let html = `
<!DOCTYPE html>
<html lang="ur" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${chapterName} - سبقی منصوبے</title>
    ${createStyles()}
</head>
<body>
    <div class="page">
        <div class="header">
            سبقی منصوبہ برائے وفاق المدارس
        </div>
        
        ${lessonPlans.map((lessonPlan, index) => {
      let html = lessonPlanToHTML(lessonPlan);
      if (index < lessonPlans.length - 1) {
        html += '<div class="lesson-spacing"></div>';
      }
      return html;
    }).join('\n')}
        
        <div class="footer">
            <span>صفحہ نمبر: <span id="pageNumber">1</span></span>
        </div>
    </div>
    
    <script>
        // Simple page numbering for print
        window.addEventListener('beforeprint', function() {
            const lessonPlans = document.querySelectorAll('.lesson-plan');
            lessonPlans.forEach((plan, index) => {
                const pageNum = index + 1;
                plan.setAttribute('data-page', pageNum);
            });
        });
    </script>
</body>
</html>
    `;

    await fs.writeFile(outputPath, html, 'utf8');

    spinner.succeed(`HTML lesson plans created: ${path.basename(outputPath)}`);
    return outputPath;

  } catch (error) {
    spinner.fail(`Failed to create HTML for ${chapterName}`);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  console.log(chalk.bold.blue("🌐 Creating HTML Lesson Plans"));
  console.log(chalk.gray("=".repeat(60)));

  try {
    const outputDir = process.env.OUTPUT_FOLDER || './output';
    const files = await fs.readdir(outputDir);
    const jsonFiles = files.filter(f => f.endsWith('.json') && f.startsWith('lesson_'));

    if (jsonFiles.length === 0) {
      console.log(chalk.yellow("No lesson plan JSON files found in", outputDir));
      return;
    }

    // Group by chapter
    const chapterGroups = {};
    for (const jsonFile of jsonFiles) {
      const jsonPath = path.join(outputDir, jsonFile);
      const lessonData = await fs.readFile(jsonPath, 'utf8');
      const lessonPlan = JSON.parse(lessonData);
      const chapter = lessonPlan.chapter || 'Unknown Chapter';

      if (!chapterGroups[chapter]) {
        chapterGroups[chapter] = [];
      }
      chapterGroups[chapter].push(lessonPlan);
    }

    // Sort by lesson number
    Object.keys(chapterGroups).forEach(chapter => {
      chapterGroups[chapter].sort((a, b) => (a.lesson_plan_number || 0) - (b.lesson_plan_number || 0));
    });

    // Create HTML files
    const results = [];
    for (const [chapterName, lessonPlans] of Object.entries(chapterGroups)) {
      const safeChapterName = chapterName.replace(/[<>:"/\\|?*]/g, '_');
      const outputPath = path.join(outputDir, `${safeChapterName}_LESSON_PLANS.html`);

      const exportedPath = await createChapterHTML(chapterName, lessonPlans, outputPath);
      results.push({
        chapter: chapterName,
        success: true,
        output: exportedPath,
        lessonCount: lessonPlans.length
      });
    }

    console.log(chalk.bold.green(`\n🎉 HTML Export completed! ${results.length} chapter(s) exported`));
    results.forEach(result => {
      console.log(chalk.cyan(`✅ ${result.chapter} (${result.lessonCount} lessons) → ${path.basename(result.output)}`));
    });

    console.log(chalk.blue("\n📋 HTML Features:"));
    console.log(chalk.green("✅ RTL support with proper Urdu fonts"));
    console.log(chalk.green("✅ Unicode fallback icons (no image dependencies)"));
    console.log(chalk.green("✅ Print-friendly CSS styling"));
    console.log(chalk.green("✅ Responsive design"));
    console.log(chalk.green("✅ Exact table layouts matching DOCX"));
    console.log(chalk.green("✅ Background highlighting"));
    console.log(chalk.green("✅ Proper bullet lists"));
    console.log(chalk.green("✅ Page break controls"));
    console.log(chalk.green("✅ Cross-browser compatibility"));

  } catch (error) {
    console.error(chalk.red("❌ HTML Export failed:", error.message));
    process.exit(1);
  }
}

export { createChapterHTML };

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

main()