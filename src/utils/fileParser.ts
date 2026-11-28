import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import type { AnalyzeRequestPayload } from '../types/financial';

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB (mantém base64 abaixo de ~21 MB)
const MAX_EXTRACTED_CHARS = 180_000;

function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function rowsToMarkdownTable(rows: unknown[][]): string {
  const cleanedRows = rows
    .map((row) => row.map((cell) => String(cell ?? '').replace(/\s+/g, ' ').trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (cleanedRows.length === 0) return '';

  const maxCols = Math.max(...cleanedRows.map((r) => r.length));
  const paddedRows = cleanedRows.map((r) => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push('');
    return copy;
  });

  const header = `| ${paddedRows[0].join(' | ')} |`;
  const separator = `| ${paddedRows[0].map(() => '---').join(' | ')} |`;
  const body = paddedRows.slice(1).map((r) => `| ${r.join(' | ')} |`);

  return [header, separator, ...body].join('\n');
}

function htmlToStructuredText(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const blocks: string[] = [];

  const walk = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'table') {
      const trs = Array.from(node.querySelectorAll('tr'));
      const matrix = trs.map((tr) =>
        Array.from(tr.querySelectorAll('th, td')).map((cell) =>
          (cell.textContent ?? '').replace(/\s+/g, ' ').trim()
        )
      );
      const md = rowsToMarkdownTable(matrix);
      if (md) blocks.push(md);
      return;
    }

    if (['h1', 'h2', 'h3', 'h4', 'p', 'li'].includes(tag)) {
      const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text) {
        const prefix = tag.startsWith('h') ? '## ' : tag === 'li' ? '- ' : '';
        blocks.push(`${prefix}${text}`);
      }
      return;
    }

    Array.from(node.children).forEach(walk);
  };

  Array.from(doc.body.children).forEach(walk);
  return blocks.join('\n\n');
}

export async function parseFinancialFile(file: File): Promise<AnalyzeRequestPayload> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('O arquivo excede o limite de 15 MB. Reduza o tamanho ou envie apenas as páginas das demonstrações.');
  }

  const ext = getFileExtension(file.name);
  if (ext === 'pdf' && file.size > 2_800_000) {
    throw new Error('O PDF excede 2,8 MB. Divida o arquivo para respeitar o limite de envio da Vercel.');
  }
  const buffer = await file.arrayBuffer();

  if (ext === 'pdf') {
    const pdfBase64 = arrayBufferToBase64(buffer);
    return {
      fileName: file.name,
      mimeType: 'application/pdf',
      pdfBase64,
    };
  }

  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sections: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        raw: false,
      });
      const mdTable = rowsToMarkdownTable(rows);
      if (mdTable) {
        sections.push(`### Planilha: ${sheetName}\n\n${mdTable}`);
      }
    }

    let extractedText = sections.join('\n\n');
    if (!extractedText.trim()) {
      throw new Error('A planilha enviada está vazia ou não contém células legíveis.');
    }

    if (extractedText.length > MAX_EXTRACTED_CHARS) {
      extractedText = `${extractedText.slice(0, MAX_EXTRACTED_CHARS)}\n\n[Conteúdo truncado por exceder ${MAX_EXTRACTED_CHARS} caracteres.]`;
    }

    return {
      fileName: file.name,
      mimeType: file.type || 'text/markdown',
      extractedText,
    };
  }

  if (ext === 'docx') {
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
    let extractedText = htmlToStructuredText(htmlResult.value);

    if (!extractedText.trim()) {
      const rawResult = await mammoth.extractRawText({ arrayBuffer: buffer });
      extractedText = rawResult.value;
    }

    if (!extractedText.trim()) {
      throw new Error('Não foi possível extrair texto ou tabelas do arquivo DOCX.');
    }

    return {
      fileName: file.name,
      mimeType: 'text/markdown',
      extractedText,
    };
  }

  throw new Error(
    `Formato ".${ext || 'desconhecido'}" não suportado. Utilize arquivos .pdf, .xlsx, .xls, .csv ou .docx.`
  );
}
