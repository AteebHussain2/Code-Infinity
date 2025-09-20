#!/usr/bin/env node
/**
 * EXACT Sample Format DOCX Export Script
 * Creates lesson plans matching the provided sample format EXACTLY with Unicode fallbacks and Jameel Noori Nastaleeq font
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import chalk from "chalk";
import ora from "ora";
import dotenv from "dotenv";
import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType, BorderStyle, AlignmentType, PageNumber, Footer, Header, ShadingType } from "docx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

/**
 * Create the exact header table from sample (4x4 with borders and larger text)
 * Fixed RTL layout - headers should be on the right
 */
function createHeaderTable(lessonPlan) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 12 },
      bottom: { style: BorderStyle.SINGLE, size: 12 },
      left: { style: BorderStyle.SINGLE, size: 12 },
      right: { style: BorderStyle.SINGLE, size: 12 },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 12 },
      insideVertical: { style: BorderStyle.SINGLE, size: 12 },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: lessonPlan.chapter || 'صنعت کاری، بین الاقوامی تجارت اور نقل و حمل', size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
            width: { size: 25, type: WidthType.PERCENTAGE },
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: "باب /سبق کانام", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
            width: { size: 25, type: WidthType.PERCENTAGE },
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: lessonPlan.subject || 'معاشرتی علوم', size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
            width: { size: 25, type: WidthType.PERCENTAGE },
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: "مضمون", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
            width: { size: 25, type: WidthType.PERCENTAGE },
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: lessonPlan.topic || '', size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: "عنوان", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: lessonPlan.grade || 'ہشتم', size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: "جماعت", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: lessonPlan.term || 'دوم', size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: "ٹرم", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: `${lessonPlan.duration_minutes || 50} منٹ`, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: "دورانیہ", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: `${lessonPlan.lesson_plan_number || 1}`, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: "سبقی منصوبہ نمبر", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: lessonPlan.date || '', size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
          new TableCell({
            children: [new Paragraph({
              children: [new TextRun({ text: "تاریخ", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
              alignment: AlignmentType.CENTER,
              bidirectional: true
            })],
          }),
        ],
      }),
    ],
  });
}

/**
 * Create section header table with Unicode character and background highlight
 */
function createSectionTable(headerText, timeText = null, unicodeChar = '📚') {
  const displayText = timeText ? `${headerText} (${timeText})` : headerText;

  const children = [];
  children.push(new TextRun({ text: unicodeChar + " ", size: 28, font: "Jameel Noori Nastaleeq" }));
  children.push(new TextRun({ text: displayText, bold: true, size: 28, font: "Jameel Noori Nastaleeq" }));

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 12 },
      bottom: { style: BorderStyle.SINGLE, size: 12 },
      left: { style: BorderStyle.SINGLE, size: 12 },
      right: { style: BorderStyle.SINGLE, size: 12 },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({
              children: children,
              alignment: AlignmentType.LEFT,
              bidirectional: true
            })],
            width: { size: 100, type: WidthType.PERCENTAGE },
            shading: {
              type: ShadingType.SOLID,
              fill: "CCCCCC",
              color: "ffffff"
            },
          }),
        ],
      }),
    ],
  });
}

/**
 * Create content table with proper bullet lists (exactly like sample)
 */
function createContentTable(content) {
  const contentParagraphs = [];

  if (Array.isArray(content)) {
    content.forEach(item => {
      contentParagraphs.push(new Paragraph({
        children: [new TextRun({ text: item, size: 26, font: "Jameel Noori Nastaleeq" })],
        alignment: AlignmentType.LEFT,
        bidirectional: true,
        spacing: { after: 120 },
        bullet: {
          level: 0
        }
      }));
    });
  } else if (typeof content === 'string') {
    contentParagraphs.push(new Paragraph({
      children: [new TextRun({ text: content, size: 26, font: "Jameel Noori Nastaleeq" })],
      alignment: AlignmentType.LEFT,
      bidirectional: true,
      spacing: { after: 120 }
    }));
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 12 },
      bottom: { style: BorderStyle.SINGLE, size: 12 },
      left: { style: BorderStyle.SINGLE, size: 12 },
      right: { style: BorderStyle.SINGLE, size: 12 },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            children: contentParagraphs,
            width: { size: 100, type: WidthType.PERCENTAGE },
          }),
        ],
      }),
    ],
  });
}

/**
 * Convert lesson plan to document elements (exactly matching sample structure)
 */
function lessonPlanToElements(lessonPlan) {
  const elements = [];

  // Header table (4x4 grid with borders)
  elements.push(createHeaderTable(lessonPlan));
  elements.push(new Paragraph({ text: "" })); // Spacing

  // Objectives section
  elements.push(createSectionTable("تدریسی مقاصد", null, '🎯'));
  const objectivesContent = [
    "سبق کی تکمیل کے بعد طلبہ اس قابل ہو جائیں گے کہ وہ:",
    ...(lessonPlan.objectives || [])
  ];
  elements.push(createContentTable(objectivesContent));
  elements.push(new Paragraph({ text: "" }));

  // Teaching aids - exactly like sample format with background
  const teachingAidsChildren = [];

  // Header with Unicode character and background
  const headerChildren = [];
  headerChildren.push(new TextRun({ text: "📝 ", size: 28, font: "Jameel Noori Nastaleeq" }));
  headerChildren.push(new TextRun({ text: "تدریسی معاونات", bold: true, size: 28, font: "Jameel Noori Nastaleeq" }));

  teachingAidsChildren.push(new Paragraph({
    children: headerChildren,
    alignment: AlignmentType.LEFT,
    bidirectional: true,
    shading: {
      type: ShadingType.SOLID,
      fill: "CCCCCC",
      color: "000000"
    }
  }));

  teachingAidsChildren.push(new Paragraph({ text: "" }));
  teachingAidsChildren.push(new Paragraph({
    children: [new TextRun({
      text: Array.isArray(lessonPlan.teaching_aids)
        ? lessonPlan.teaching_aids.join('، ')
        : (lessonPlan.teaching_aids || 'درسی کتاب، بورڈ اور مارکر، عالمی نقشہ'),
      size: 26,
      font: "Jameel Noori Nastaleeq"
    })],
    alignment: AlignmentType.LEFT,
    bidirectional: true
  }));

  elements.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 12 },
      bottom: { style: BorderStyle.SINGLE, size: 12 },
      left: { style: BorderStyle.SINGLE, size: 12 },
      right: { style: BorderStyle.SINGLE, size: 12 },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            children: teachingAidsChildren,
            width: { size: 100, type: WidthType.PERCENTAGE },
          }),
        ],
      }),
    ],
  }));
  elements.push(new Paragraph({ text: "" }));

  // Introduction
  if (lessonPlan.introduction) {
    elements.push(createSectionTable("ابتدائیہ", "۵ منٹ", '🌟'));
    const introContent = [
      lessonPlan.introduction.greeting || 'جماعت کے کمرے میں مسکراتے ہوئے داخل ہو کر السّلام علیکم کہیں۔ بچوں سے سلام کا جواب لیں اور ان کی خیریت دریافت کریں۔',
      "طلبہ سے سوال کریں:",
      ...(lessonPlan.introduction.questions || []),
      "طلبہ کی آراء سنیں اور سبق کا تعارف دیں:",
      lessonPlan.introduction.topic_introduction || 'آج ہم اس موضوع کے بارے میں تفصیل سے پڑھیں گے'
    ];
    elements.push(createContentTable(introContent));
    elements.push(new Paragraph({ text: "" }));
  }

  // Teaching methodology
  if (lessonPlan.teaching_methodology) {
    elements.push(createSectionTable("تدریسی حکمت عملی", "۳۰ منٹ", '📖'));
    const methodologyContent = [
      ...(lessonPlan.teaching_methodology.main_points || []),
      "عملی سرگرمی:",
      ...(lessonPlan.teaching_methodology.activities || [])
    ];
    elements.push(createContentTable(methodologyContent));
    elements.push(new Paragraph({ text: "" }));
  }

  // Revision - exactly like sample with background
  const revisionChildren = [];

  const revisionHeaderChildren = [];
  revisionHeaderChildren.push(new TextRun({ text: "🔄 ", size: 28, font: "Jameel Noori Nastaleeq" }));
  revisionHeaderChildren.push(new TextRun({ text: "اعادہ (۴ منٹ)", bold: true, size: 28, font: "Jameel Noori Nastaleeq" }));

  revisionChildren.push(new Paragraph({
    children: revisionHeaderChildren,
    alignment: AlignmentType.LEFT,
    bidirectional: true,
    shading: {
      type: ShadingType.SOLID,
      fill: "CCCCCC",
      color: "000000"
    }
  }));

  revisionChildren.push(new Paragraph({ text: "" }));
  revisionChildren.push(new Paragraph({
    children: [new TextRun({ text: lessonPlan.revision || 'استاد آج کے سبق کا خلاصہ بیان کریں', size: 26, font: "Jameel Noori Nastaleeq" })],
    alignment: AlignmentType.LEFT,
    bidirectional: true
  }));

  elements.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 12 },
      bottom: { style: BorderStyle.SINGLE, size: 12 },
      left: { style: BorderStyle.SINGLE, size: 12 },
      right: { style: BorderStyle.SINGLE, size: 12 },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            children: revisionChildren,
            width: { size: 100, type: WidthType.PERCENTAGE },
          }),
        ],
      }),
    ],
  }));
  elements.push(new Paragraph({ text: "" }));

  // Evaluation
  if (lessonPlan.evaluation_questions) {
    elements.push(createSectionTable("جائزہ", "۸ منٹ", '❓'));
    const evaluationContent = [
      "استاد سوال پوچھیں:",
      ...(lessonPlan.evaluation_questions || [])
    ];
    elements.push(createContentTable(evaluationContent));
    elements.push(new Paragraph({ text: "" }));
  }

  // Homework - exactly like sample with background and proper bullets
  if (lessonPlan.homework) {
    const homeworkChildren = [];

    const homeworkHeaderChildren = [];
    homeworkHeaderChildren.push(new TextRun({ text: "📋 ", size: 28, font: "Jameel Noori Nastaleeq" }));
    homeworkHeaderChildren.push(new TextRun({ text: "تفویض کار (۳ منٹ)", bold: true, size: 28, font: "Jameel Noori Nastaleeq" }));

    homeworkChildren.push(new Paragraph({
      children: homeworkHeaderChildren,
      alignment: AlignmentType.LEFT,
      bidirectional: true,
      shading: {
        type: ShadingType.SOLID,
        fill: "CCCCCC",
        color: "000000"
      }
    }));

    homeworkChildren.push(new Paragraph({ text: "" }));

    lessonPlan.homework.forEach(hw => {
      homeworkChildren.push(new Paragraph({
        children: [new TextRun({ text: hw, size: 26, font: "Jameel Noori Nastaleeq" })],
        alignment: AlignmentType.LEFT,
        bidirectional: true,
        bullet: { level: 0 },
        spacing: { after: 120 }
      }));
    });

    elements.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 12 },
        bottom: { style: BorderStyle.SINGLE, size: 12 },
        left: { style: BorderStyle.SINGLE, size: 12 },
        right: { style: BorderStyle.SINGLE, size: 12 },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              children: homeworkChildren,
              width: { size: 100, type: WidthType.PERCENTAGE },
            }),
          ],
        }),
      ],
    }));
  }

  return elements;
}

/**
 * Create complete DOCX document matching sample format exactly
 */
async function createChapterDocument(chapterName, lessonPlans, outputPath) {
  const spinner = ora(`Creating exact sample format DOCX with Jameel Noori Nastaleeq font for: ${chapterName}`).start();

  try {
    const documentElements = [];

    // Add all lesson plans with exact spacing like sample
    for (let i = 0; i < lessonPlans.length; i++) {
      const lessonPlan = lessonPlans[i];

      const lessonElements = lessonPlanToElements(lessonPlan);
      documentElements.push(...lessonElements);

      // Add spacing between lessons (not after the last lesson)
      if (i < lessonPlans.length - 1) {
        for (let j = 0; j < 5; j++) {
          documentElements.push(new Paragraph({ text: "" }));
        }
      }
    }

    // Create document with exact header and default footer like sample
    const doc = new Document({
      sections: [{
        properties: {
          page: {
            margin: {
              top: 720,
              bottom: 720,
              left: 720,
              right: 720,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [new TextRun({ text: "سبقی منصوبہ برائے وفاق ا لمدارس", bold: true, size: 28, font: "Jameel Noori Nastaleeq" })],
                alignment: AlignmentType.CENTER,
                bidirectional: true,
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: "صفحہ ", size: 24, font: "Jameel Noori Nastaleeq" }),
                  PageNumber.CURRENT
                ],
                alignment: AlignmentType.CENTER,
                bidirectional: true,
              }),
            ],
          }),
        },
        children: documentElements,
      }],
      styles: {
        default: {
          document: {
            run: {
              font: "Jameel Noori Nastaleeq",
              size: 26,
              rightToLeft: true,
            },
            paragraph: {
              alignment: AlignmentType.LEFT,
              bidirectional: true,
            },
          },
        },
      },
    });

    const buffer = await Packer.toBuffer(doc);
    await fs.writeFile(outputPath, buffer);

    spinner.succeed(`Exact format DOCX with Jameel Noori Nastaleeq font created: ${path.basename(outputPath)}`);
    return outputPath;

  } catch (error) {
    spinner.fail(`Failed to create DOCX for ${chapterName}`);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  console.log(chalk.bold.blue("📄 Creating EXACT Sample Format DOCX Export with Jameel Noori Nastaleeq Font"));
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

    // Create DOCX files matching sample format exactly
    const results = [];
    for (const [chapterName, lessonPlans] of Object.entries(chapterGroups)) {
      const safeChapterName = chapterName.replace(/[<>:"/\\|?*]/g, '_');
      const outputPath = path.join(outputDir, `${safeChapterName}_JAMEEL_NASTALEEQ.docx`);

      const exportedPath = await createChapterDocument(chapterName, lessonPlans, outputPath);
      results.push({
        chapter: chapterName,
        success: true,
        output: exportedPath,
        lessonCount: lessonPlans.length
      });
    }

    console.log(chalk.bold.green(`\n🎉 EXACT FORMAT with Jameel Noori Nastaleeq Export completed! ${results.length} chapter(s) exported`));
    results.forEach(result => {
      console.log(chalk.cyan(`✅ ${result.chapter} (${result.lessonCount} lessons) → ${path.basename(result.output)}`));
    });
    console.log(chalk.blue("\n📋 Features matching sample exactly:"));
    console.log(chalk.green("✅ Unicode fallback icons (no image dependencies)"));
    console.log(chalk.green("✅ Correct RTL table layout (headers on right)"));
    console.log(chalk.green("✅ Jameel Noori Nastaleeq font throughout"));
    console.log(chalk.green("✅ Background highlighting with same color (CCCCCC)"));
    console.log(chalk.green("✅ Exact border styles and thickness"));
    console.log(chalk.green("✅ True bullet lists instead of manual bullets"));
    console.log(chalk.green("✅ Default page numbering in footer"));
    console.log(chalk.green("✅ Exact font sizes and styling"));
    console.log(chalk.green("✅ Proper RTL text alignment"));
    console.log(chalk.green("✅ 4x4 Header table with correct borders"));
    console.log(chalk.green("✅ Unicode icons: 🎯📝🌟📖🔄❓📋"));

  } catch (error) {
    console.error(chalk.red("❌ Export failed:", error.message));
    process.exit(1);
  }
}

export { createChapterDocument };

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

main();