import path from 'path';
import fs from 'fs';

export interface CentroCustoParsed {
  codigo: string;
  codigoReduzido: string | null;
  sigla: string | null;
  nome: string;
  linha: string | null;
  descricaoLinha: string | null;
}

export interface LocalizacaoParsed {
  codigo: string;
  nome: string;
  descricao: string | null;
  nivel: number;
  unidadeCodigo: string;
  funcionarioCodigo: string | null;
  funcionarioNome: string | null;
}

interface PdfWord {
  x: number;
  y: number;
  text: string;
}

function normalizeText(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
}

async function extractPageWords(filePath: string): Promise<PdfWord[][]> {
  // Import legacy build for Node.js compatibility
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(fs.readFileSync(filePath));
  const loadingTask = pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });
  const doc = await loadingTask.promise;
  const pages: PdfWord[][] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1.0 });
    const content = await page.getTextContent();
    const words: PdfWord[] = [];

    for (const item of content.items as Array<{ str?: string; transform?: number[] }>) {
      if (!item.str || !item.transform) continue;
      const raw = item.str;
      if (!raw.trim()) continue;
      const x = item.transform[4];
      // Convert PDF bottom-left Y to top-left Y matching standard coordinates
      const y = viewport.height - item.transform[5];
      words.push({ x, y, text: raw.trim() });
    }
    pages.push(words);
  }

  return pages;
}

function joinWords(words: PdfWord[]): string {
  const sorted = [...words].sort((a, b) => {
    const dy = Math.round(a.y) - Math.round(b.y);
    if (Math.abs(dy) > 2) return a.y - b.y;
    return a.x - b.x;
  });
  return normalizeText(sorted.map((w) => w.text).join(' '));
}

export async function parseCentrosCustoPdf(pdfPath: string): Promise<CentroCustoParsed[]> {
  const pages = await extractPageWords(pdfPath);
  const ccCodeRe = /^\d+\.\d+\.\d+\.\d+\.\d+$/;
  const results: CentroCustoParsed[] = [];
  const seen = new Set<string>();

  for (const words of pages) {
    // Find header bottom Y using "Estruturado" in left area
    const hdrWords = words.filter((w) => w.x < 130 && w.text.includes('Estruturado'));
    const hdrY = hdrWords.length > 0 ? Math.max(...hdrWords.map((w) => w.y)) : 130;

    const anchors = words
      .filter((w) => w.x < 130 && w.y > hdrY && ccCodeRe.test(w.text))
      .sort((a, b) => a.y - b.y);

    for (let i = 0; i < anchors.length; i++) {
      const y0 = anchors[i].y;
      const prevY = i > 0 ? anchors[i - 1].y : hdrY;
      const nextY = i + 1 < anchors.length ? anchors[i + 1].y : 820;
      const low = i > 0 ? (prevY + y0) / 2 : hdrY + 1;
      const high = i + 1 < anchors.length ? (y0 + nextY) / 2 : 820;

      const rowWords = words.filter(
        (w) => w.y >= low && w.y < high && w.y > hdrY && w.y < 810
      );

      const colCod = rowWords.filter((w) => w.x < 132);
      const colRed = rowWords.filter((w) => w.x >= 132 && w.x < 175);
      const colSig = rowWords.filter((w) => w.x >= 175 && w.x < 215);
      const colDesc = rowWords.filter((w) => w.x >= 215 && w.x < 382);
      const colLinha = rowWords.filter((w) => w.x >= 382 && w.x < 425);
      const colDLinha = rowWords.filter((w) => w.x >= 425);

      const codigo = joinWords(colCod);
      if (!ccCodeRe.test(codigo) || seen.has(codigo)) continue;
      seen.add(codigo);

      results.push({
        codigo,
        codigoReduzido: joinWords(colRed) || null,
        sigla: joinWords(colSig) || null,
        nome: joinWords(colDesc),
        linha: joinWords(colLinha) || null,
        descricaoLinha: joinWords(colDLinha) || null,
      });
    }
  }

  return results;
}

export async function parseLocalizacoesPdf(pdfPath: string): Promise<LocalizacaoParsed[]> {
  const pages = await extractPageWords(pdfPath);
  const locCodeRe = /^\d{3}(?:\.\d{3})?$/;
  const results: LocalizacaoParsed[] = [];
  const seen = new Set<string>();

  for (const words of pages) {
    const hdrWords = words.filter((w) => w.x < 80 && w.text.includes('Estruturado'));
    const hdrY = hdrWords.length > 0 ? Math.max(...hdrWords.map((w) => w.y)) : 110;

    const anchors = words
      .filter((w) => w.x < 65 && w.y > hdrY && locCodeRe.test(w.text))
      .sort((a, b) => a.y - b.y);

    for (let i = 0; i < anchors.length; i++) {
      const y0 = anchors[i].y;
      const prevY = i > 0 ? anchors[i - 1].y : hdrY;
      const nextY = i + 1 < anchors.length ? anchors[i + 1].y : 820;
      const low = i > 0 ? (prevY + y0) / 2 : hdrY + 1;
      const high = i + 1 < anchors.length ? (y0 + nextY) / 2 : 820;

      const rowWords = words.filter((w) => {
        if (w.y < low || w.y >= high || w.y <= hdrY) return false;
        if (w.y > 700 && /^(Qtd\.|Reg\.:|1\.098)$/.test(w.text)) return false;
        return true;
      });

      const colCod = rowWords.filter((w) => w.x < 65);
      const colNome = rowWords.filter((w) => w.x >= 65 && w.x < 292);
      const colDesc = rowWords.filter((w) => w.x >= 292 && w.x < 419);
      const colFCod = rowWords.filter((w) => w.x >= 419 && w.x < 467);
      const colFNome = rowWords.filter((w) => w.x >= 467);

      const codigo = joinWords(colCod);
      if (!locCodeRe.test(codigo) || seen.has(codigo)) continue;
      seen.add(codigo);

      const nivel = codigo.includes('.') ? 2 : 1;
      const unidadeCodigo = codigo.split('.')[0];
      const fCod = joinWords(colFCod) || null;
      const fNome = joinWords(colFNome) || null;

      results.push({
        codigo,
        nome: joinWords(colNome),
        descricao: joinWords(colDesc) || null,
        nivel,
        unidadeCodigo,
        funcionarioCodigo: fCod,
        funcionarioNome: fNome,
      });
    }
  }

  return results;
}

export function resolveDocsDir(): string {
  const candidates = [
    process.env.DOCS_DIR,
    path.resolve(process.cwd(), 'docs'),
    path.resolve(process.cwd(), '../docs'),
  ].filter(Boolean) as string[];

  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  throw new Error(`Pasta docs/ não encontrada. Caminhos verificados: ${candidates.join(', ')}`);
}
