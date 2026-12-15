import * as pdfjs from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth/mammoth.browser';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

export interface ResumeExtractResult {
  text: string;
  fileName: string;
}

function cleanText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractPdf(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buffer }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ');
    pages.push(pageText);
  }
  return pages.join('\n\n');
}

async function extractDocx(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const { value } = await mammoth.extractRawText({ arrayBuffer });
  return value;
}

export async function extractResumeText(file: File): Promise<ResumeExtractResult> {
  const name = file.name.toLowerCase();
  let text: string;
  if (name.endsWith('.pdf')) {
    text = await extractPdf(file);
  } else if (name.endsWith('.docx')) {
    text = await extractDocx(file);
  } else if (name.endsWith('.doc')) {
    throw new Error('Legacy .doc files are not supported. Please save as .docx or PDF.');
  } else if (name.endsWith('.txt') || name.endsWith('.md')) {
    text = await file.text();
  } else {
    throw new Error('Unsupported file type. Please upload a PDF or DOCX file.');
  }

  const cleaned = cleanText(text);
  if (!cleaned || cleaned.replace(/\s/g, '').length < 40) {
    throw new Error(
      'Could not extract readable text from this file. It may be a scanned image — try pasting the text instead.',
    );
  }
  return { text: cleaned, fileName: file.name };
}
