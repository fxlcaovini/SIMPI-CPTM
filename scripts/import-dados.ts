import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';
import { PrismaClient, StatusContabil } from '@prisma/client';
import {
  parseCentrosCustoPdf,
  parseLocalizacoesPdf,
  resolveDocsDir,
} from './lib/pdf-parsers';

if (!process.env.DATABASE_URL && fs.existsSync(path.resolve(process.cwd(), '.env'))) {
  const envContent = fs.readFileSync(path.resolve(process.cwd(), '.env'), 'utf8');
  for (const line of envContent.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const prisma = new PrismaClient();

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function splitCodeAndName(raw: string): { codigo: string; nome: string } | null {
  const cleaned = cleanCell(raw);
  if (!cleaned) return null;
  const idx = cleaned.indexOf('-');
  if (idx === -1) {
    return { codigo: cleaned, nome: cleaned };
  }
  const codigo = cleaned.slice(0, idx).trim();
  const nome = cleaned.slice(idx + 1).trim();
  if (!codigo) return null;
  return { codigo, nome: nome || codigo };
}

function mapStatusContabil(raw: string): StatusContabil | null {
  const norm = raw.trim().toLowerCase();
  if (norm === 'normal') return StatusContabil.NORMAL;
  if (norm === 'depreciado') return StatusContabil.DEPRECIADO;
  if (norm === 'baixado') return StatusContabil.BAIXADO;
  return null;
}

function generateCuidLike(index: number): string {
  const ts = Date.now().toString(36);
  const seq = index.toString(36).padStart(6, '0');
  const rnd = Math.random().toString(36).slice(2, 8);
  return `imp_${ts}_${seq}_${rnd}`;
}

async function upsertBatchBens(
  rows: Array<{
    id: string;
    reduzido: string;
    plaqueta: string | null;
    nome: string;
    contaContabil: string;
    statusContabil: StatusContabil;
    centroCustoId: string | null;
    localizacaoId: string | null;
    funcionarioDetentorId: string | null;
  }>
) {
  if (rows.length === 0) return;

  const valuesSql: string[] = [];
  const params: unknown[] = [];
  let p = 1;

  for (const r of rows) {
    valuesSql.push(
      `($${p++}, $${p++}, $${p++}, $${p++}, $${p++}, $${p++}::"StatusContabil", 'DISPONIVEL'::"StatusOperacionalBem", $${p++}, $${p++}, $${p++}, NOW(), NOW())`
    );
    params.push(
      r.id,
      r.reduzido,
      r.plaqueta,
      r.nome,
      r.contaContabil,
      r.statusContabil,
      r.centroCustoId,
      r.localizacaoId,
      r.funcionarioDetentorId
    );
  }

  const sql = `
    INSERT INTO "BemPatrimonial" (
      "id", "reduzido", "plaqueta", "nome", "contaContabil",
      "statusContabil", "statusOperacional",
      "centroCustoId", "localizacaoId", "funcionarioDetentorId",
      "criadoEm", "atualizadoEm"
    )
    VALUES ${valuesSql.join(',\n')}
    ON CONFLICT ("reduzido") DO UPDATE SET
      "plaqueta" = EXCLUDED."plaqueta",
      "nome" = EXCLUDED."nome",
      "contaContabil" = EXCLUDED."contaContabil",
      "statusContabil" = EXCLUDED."statusContabil",
      "centroCustoId" = EXCLUDED."centroCustoId",
      "localizacaoId" = CASE
        WHEN "BemPatrimonial"."statusOperacional" = 'EM_TRANSFERENCIA' THEN "BemPatrimonial"."localizacaoId"
        ELSE EXCLUDED."localizacaoId"
      END,
      "funcionarioDetentorId" = EXCLUDED."funcionarioDetentorId",
      "atualizadoEm" = NOW()
  `;

  await prisma.$executeRawUnsafe(sql, ...params);
}

async function main() {
  const startedAt = new Date();
  console.log('===============================================================');
  console.log('SIMPI-CPTM | Importacao Idempotente de Dados Reais');
  console.log('===============================================================');

  const docsDir = resolveDocsDir();
  console.log(`Pasta docs/ localizada em: ${docsDir}`);

  const ccPdfPath = path.join(docsDir, 'Centros de custo 13.pdf');
  const locPdfPath = path.join(docsDir, 'Relatório de Localização Física 12.pdf');
  const xlsxPath = path.join(docsDir, 'Export_patBem (5).xlsx');

  // 1. Extrair PDFs
  console.log('\n[1/5] Extraindo PDF de Centros de Custo...');
  const centrosCusto = await parseCentrosCustoPdf(ccPdfPath);
  console.log(` -> ${centrosCusto.length} centros de custo extraidos do PDF.`);

  console.log('[2/5] Extraindo PDF de Localizacoes Fisicas...');
  const localizacoes = await parseLocalizacoesPdf(locPdfPath);
  console.log(` -> ${localizacoes.length} localizacoes extraidas do PDF.`);

  // 2. Ler Planilha XLSX (aba "Page 1", cabecalho na linha 2)
  console.log('[3/5] Lendo planilha Export_patBem (5).xlsx (aba "Page 1")...');
  const workbook = XLSX.readFile(xlsxPath, { dense: false });
  const sheet = workbook.Sheets['Page 1'];
  if (!sheet) {
    throw new Error('Aba "Page 1" nao encontrada na planilha.');
  }
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  if (rawRows.length < 3) {
    throw new Error('Planilha sem dados suficientes a partir da linha 3.');
  }

  const headerRow = (rawRows[1] || []).map(cleanCell);
  console.log(' -> Cabecalho linha 2:', headerRow.join(' | '));

  // Coletar todos os funcionarios (PDF + Planilha)
  const funcionariosMap = new Map<string, string>();
  for (const loc of localizacoes) {
    if (loc.funcionarioCodigo && loc.funcionarioNome) {
      funcionariosMap.set(loc.funcionarioCodigo, loc.funcionarioNome);
    }
  }

  interface ParsedAssetRow {
    excelRow: number;
    contaContabil: string;
    reduzido: string;
    plaqueta: string | null;
    statusContabil: StatusContabil;
    nome: string;
    ccCodigo: string | null;
    ccRaw: string;
    locCodigo: string | null;
    locRaw: string;
    funcCodigo: string | null;
  }

  const parsedAssets: ParsedAssetRow[] = [];
  const rejectedRows: Array<{ linha: number; motivo: string; dados: Record<string, string> }> = [];
  const ccSemCorrespondencia = new Map<string, number>();
  const locSemCorrespondencia = new Map<string, number>();
  let footerIgnored = false;
  let totalLinhasLidas = 0;
  let bensSemPlaqueta = 0;
  let bensSemCentroCusto = 0;
  let bensSemLocalizacao = 0;
  let bensSemFuncionario = 0;

  for (let i = 2; i < rawRows.length; i++) {
    const row = rawRows[i] || [];
    const excelRow = i + 1;
    const c0 = cleanCell(row[0]);

    if (c0.startsWith('Quantidade -')) {
      footerIgnored = true;
      console.log(` -> Rodape ignorado na linha ${excelRow}: "${c0}"`);
      continue;
    }

    // Ignorar linhas completamente em branco
    if (row.every((c) => cleanCell(c) === '')) continue;

    totalLinhasLidas++;

    const contaContabil = c0;
    const reduzido = cleanCell(row[1]);
    const plaquetaRaw = cleanCell(row[2]);
    const statusRaw = cleanCell(row[3]);
    const nome = cleanCell(row[4]);
    const ccRaw = cleanCell(row[5]);
    const locRaw = cleanCell(row[6]);
    const funcRaw = cleanCell(row[7]);

    const statusContabil = mapStatusContabil(statusRaw);

    if (!reduzido || !nome || !contaContabil || !statusContabil) {
      rejectedRows.push({
        linha: excelRow,
        motivo: !reduzido
          ? 'Reduzido vazio'
          : !nome
          ? 'Nome vazio'
          : !contaContabil
          ? 'Conta contabil vazia'
          : `Status contabil invalido: "${statusRaw}"`,
        dados: { reduzido, plaqueta: plaquetaRaw, statusRaw, nome, ccRaw, locRaw },
      });
      continue;
    }

    const ccSplit = splitCodeAndName(ccRaw);
    const locSplit = splitCodeAndName(locRaw);
    const funcSplit = splitCodeAndName(funcRaw);

    if (funcSplit) {
      if (!funcionariosMap.has(funcSplit.codigo)) {
        funcionariosMap.set(funcSplit.codigo, funcSplit.nome);
      }
    }

    if (!plaquetaRaw) bensSemPlaqueta++;

    parsedAssets.push({
      excelRow,
      contaContabil,
      reduzido,
      plaqueta: plaquetaRaw || null,
      statusContabil,
      nome,
      ccCodigo: ccSplit?.codigo ?? null,
      ccRaw,
      locCodigo: locSplit?.codigo ?? null,
      locRaw,
      funcCodigo: funcSplit?.codigo ?? null,
    });
  }

  console.log(` -> ${totalLinhasLidas} linhas lidas (${parsedAssets.length} validas, ${rejectedRows.length} rejeitadas).`);

  // 3. Persistir Centros de Custo, Funcionarios e Localizacoes (idempotente)
  console.log('\n[4/5] Gravando CentroCusto, Funcionario e Localizacao...');

  const ccIdByCodigo = new Map<string, string>();
  for (const cc of centrosCusto) {
    const rec = await prisma.centroCusto.upsert({
      where: { codigo: cc.codigo },
      update: {
        codigoReduzido: cc.codigoReduzido,
        sigla: cc.sigla,
        nome: cc.nome,
        linha: cc.linha,
        descricaoLinha: cc.descricaoLinha,
        ativo: true,
      },
      create: {
        codigo: cc.codigo,
        codigoReduzido: cc.codigoReduzido,
        sigla: cc.sigla,
        nome: cc.nome,
        linha: cc.linha,
        descricaoLinha: cc.descricaoLinha,
      },
      select: { id: true, codigo: true },
    });
    ccIdByCodigo.set(rec.codigo, rec.id);
  }
  console.log(` -> CentroCusto: ${ccIdByCodigo.size} registros sincronizados.`);

  const funcIdByCodigo = new Map<string, string>();
  const funcEntries = Array.from(funcionariosMap.entries());
  // Inserir funcionarios em lote com ON CONFLICT
  const funcBatchSize = 500;
  for (let i = 0; i < funcEntries.length; i += funcBatchSize) {
    const slice = funcEntries.slice(i, i + funcBatchSize);
    const vals: string[] = [];
    const params: unknown[] = [];
    let p = 1;
    slice.forEach(([codigo, nome], idx) => {
      vals.push(`($${p++}, $${p++}, $${p++}, true, NOW())`);
      params.push(generateCuidLike(i + idx), codigo, nome);
    });
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Funcionario" ("id", "codigo", "nome", "ativo", "criadoEm")
       VALUES ${vals.join(', ')}
       ON CONFLICT ("codigo") DO UPDATE SET "nome" = EXCLUDED."nome", "ativo" = true`,
      ...params
    );
  }
  const allFuncs = await prisma.funcionario.findMany({ select: { id: true, codigo: true } });
  allFuncs.forEach((f) => funcIdByCodigo.set(f.codigo, f.id));
  console.log(` -> Funcionario: ${funcIdByCodigo.size} registros sincronizados.`);

  // Localizacao nivel 1 primeiro, depois nivel 2
  const locIdByCodigo = new Map<string, string>();
  const locNivel1 = localizacoes.filter((l) => l.nivel === 1);
  const locNivel2 = localizacoes.filter((l) => l.nivel === 2);
  const locSemPai: string[] = [];

  for (const loc of locNivel1) {
    const funcId = loc.funcionarioCodigo ? funcIdByCodigo.get(loc.funcionarioCodigo) ?? null : null;
    const rec = await prisma.localizacao.upsert({
      where: { codigo: loc.codigo },
      update: {
        nome: loc.nome,
        descricao: loc.descricao,
        nivel: 1,
        unidadeCodigo: loc.unidadeCodigo,
        parentId: null,
        funcionarioResponsavelId: funcId,
        ativo: true,
      },
      create: {
        codigo: loc.codigo,
        nome: loc.nome,
        descricao: loc.descricao,
        nivel: 1,
        unidadeCodigo: loc.unidadeCodigo,
        parentId: null,
        funcionarioResponsavelId: funcId,
      },
      select: { id: true, codigo: true },
    });
    locIdByCodigo.set(rec.codigo, rec.id);
  }

  for (const loc of locNivel2) {
    const parentId = locIdByCodigo.get(loc.unidadeCodigo) ?? null;
    if (!parentId) locSemPai.push(`${loc.codigo} (${loc.nome})`);
    const funcId = loc.funcionarioCodigo ? funcIdByCodigo.get(loc.funcionarioCodigo) ?? null : null;
    const rec = await prisma.localizacao.upsert({
      where: { codigo: loc.codigo },
      update: {
        nome: loc.nome,
        descricao: loc.descricao,
        nivel: 2,
        unidadeCodigo: loc.unidadeCodigo,
        parentId,
        funcionarioResponsavelId: funcId,
        ativo: true,
      },
      create: {
        codigo: loc.codigo,
        nome: loc.nome,
        descricao: loc.descricao,
        nivel: 2,
        unidadeCodigo: loc.unidadeCodigo,
        parentId,
        funcionarioResponsavelId: funcId,
      },
      select: { id: true, codigo: true },
    });
    locIdByCodigo.set(rec.codigo, rec.id);
  }
  console.log(
    ` -> Localizacao: ${locIdByCodigo.size} registros sincronizados (Nivel 1: ${locNivel1.length}, Nivel 2: ${locNivel2.length}, sem pai nivel 1: ${locSemPai.length}).`
  );

  // 4. Importar Bens em Lotes
  console.log('\n[5/5] Importando BemPatrimonial em lotes de 1000...');
  const batchSize = 1000;
  let processed = 0;

  for (let i = 0; i < parsedAssets.length; i += batchSize) {
    const chunk = parsedAssets.slice(i, i + batchSize);
    const batchPayload = chunk.map((item, idx) => {
      let centroCustoId: string | null = null;
      if (!item.ccCodigo) {
        bensSemCentroCusto++;
      } else {
        centroCustoId = ccIdByCodigo.get(item.ccCodigo) ?? null;
        if (!centroCustoId) {
          ccSemCorrespondencia.set(
            item.ccRaw,
            (ccSemCorrespondencia.get(item.ccRaw) ?? 0) + 1
          );
        }
      }

      let localizacaoId: string | null = null;
      if (!item.locCodigo) {
        bensSemLocalizacao++;
      } else {
        localizacaoId = locIdByCodigo.get(item.locCodigo) ?? null;
        if (!localizacaoId) {
          locSemCorrespondencia.set(
            item.locRaw,
            (locSemCorrespondencia.get(item.locRaw) ?? 0) + 1
          );
        }
      }

      const funcionarioDetentorId = item.funcCodigo
        ? funcIdByCodigo.get(item.funcCodigo) ?? null
        : null;
      if (!funcionarioDetentorId) bensSemFuncionario++;

      return {
        id: generateCuidLike(i + idx),
        reduzido: item.reduzido,
        plaqueta: item.plaqueta,
        nome: item.nome,
        contaContabil: item.contaContabil,
        statusContabil: item.statusContabil,
        centroCustoId,
        localizacaoId,
        funcionarioDetentorId,
      };
    });

    await upsertBatchBens(batchPayload);
    processed += chunk.length;
    if (processed % 10000 === 0 || processed === parsedAssets.length) {
      console.log(` -> ${processed}/${parsedAssets.length} bens processados...`);
    }
  }

  // Contagens finais no banco
  const counts = {
    centroCusto: await prisma.centroCusto.count(),
    localizacaoTotal: await prisma.localizacao.count(),
    localizacaoNivel1: await prisma.localizacao.count({ where: { nivel: 1 } }),
    localizacaoNivel2: await prisma.localizacao.count({ where: { nivel: 2 } }),
    funcionario: await prisma.funcionario.count(),
    bemPatrimonial: await prisma.bemPatrimonial.count(),
  };

  const ccUnmatchedRows = Array.from(ccSemCorrespondencia.values()).reduce((a, b) => a + b, 0);
  const locUnmatchedRows = Array.from(locSemCorrespondencia.values()).reduce((a, b) => a + b, 0);

  const report = {
    executadoEm: startedAt.toISOString(),
    duracaoSegundos: Number(((Date.now() - startedAt.getTime()) / 1000).toFixed(2)),
    arquivos: {
      centrosCustoPdf: ccPdfPath,
      localizacoesPdf: locPdfPath,
      planilhaXlsx: xlsxPath,
    },
    totaisNoBanco: counts,
    planilha: {
      rodapeIgnorado: footerIgnored,
      totalLinhasLidas,
      bensImportadosOuAtualizados: parsedAssets.length,
      linhasRejeitadas: rejectedRows.length,
    },
    semCorrespondenciaOuVazios: {
      bensSemPlaqueta,
      bensCentroCustoVazio: bensSemCentroCusto,
      bensCentroCustoNaoEncontradoNoPdf: ccUnmatchedRows,
      centrosCustoNaoEncontradosDistintos: Array.from(ccSemCorrespondencia.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([valor, quantidade]) => ({ valor, quantidade })),
      bensLocalizacaoVazia: bensSemLocalizacao,
      bensLocalizacaoNaoEncontradaNoPdf: locUnmatchedRows,
      localizacoesNaoEncontradasDistintas: Array.from(locSemCorrespondencia.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([valor, quantidade]) => ({ valor, quantidade })),
      bensSemFuncionarioDetentor: bensSemFuncionario,
      localizacoesNivel2SemPaiNivel1: locSemPai,
    },
    rejeitadas: rejectedRows,
  };

  const reportsDir = path.resolve(process.cwd(), 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  const jsonReportPath = path.join(reportsDir, 'import-relatorio.json');
  const txtReportPath = path.join(reportsDir, 'import-relatorio.txt');
  fs.writeFileSync(jsonReportPath, JSON.stringify(report, null, 2), 'utf8');

  const txtLines = [
    'SIMPI-CPTM - RELATORIO DE IMPORTACAO DE DADOS REAIS',
    `Executado em: ${report.executadoEm} (${report.duracaoSegundos}s)`,
    '',
    '1. REGISTROS NO BANCO DE DADOS:',
    `   - CentroCusto: ${counts.centroCusto}`,
    `   - Localizacao: ${counts.localizacaoTotal} (Nivel 1: ${counts.localizacaoNivel1}, Nivel 2: ${counts.localizacaoNivel2})`,
    `   - Funcionario: ${counts.funcionario}`,
    `   - BemPatrimonial: ${counts.bemPatrimonial}`,
    '',
    '2. PLANILHA (Export_patBem):',
    `   - Linhas de dados lidas: ${totalLinhasLidas}`,
    `   - Bens importados/atualizados: ${parsedAssets.length}`,
    `   - Linhas rejeitadas: ${rejectedRows.length}`,
    '',
    '3. SEM CORRESPONDENCIA / CAMPOS VAZIOS:',
    `   - Bens sem plaqueta: ${bensSemPlaqueta}`,
    `   - Bens com Centro de Controle vazio: ${bensSemCentroCusto}`,
    `   - Bens com Centro de Controle ausente no PDF (importados com centroCustoId = null): ${ccUnmatchedRows} (${ccSemCorrespondencia.size} codigos distintos)`,
    `   - Bens com Localizacao Fisica vazia: ${bensSemLocalizacao}`,
    `   - Bens com Localizacao Fisica ausente no PDF: ${locUnmatchedRows}`,
    `   - Bens sem Funcionario Detentor: ${bensSemFuncionario}`,
    `   - Localizacoes Nivel 2 sem pai Nivel 1 no PDF: ${locSemPai.length} -> ${locSemPai.join('; ')}`,
    '',
    '4. TOP 20 CENTROS DE CONTROLE SEM CORRESPONDENCIA NO PDF:',
    ...report.semCorrespondenciaOuVazios.centrosCustoNaoEncontradosDistintos
      .slice(0, 20)
      .map((x) => `   - ${x.valor} (${x.quantidade} bens)`),
  ];
  fs.writeFileSync(txtReportPath, txtLines.join('\n'), 'utf8');

  console.log('\n===============================================================');
  console.log('IMPORTACAO CONCLUIDA!');
  console.log(`CentroCusto: ${counts.centroCusto}`);
  console.log(`Localizacao: ${counts.localizacaoTotal} (N1=${counts.localizacaoNivel1}, N2=${counts.localizacaoNivel2})`);
  console.log(`Funcionario: ${counts.funcionario}`);
  console.log(`BemPatrimonial: ${counts.bemPatrimonial}`);
  console.log(`Rejeitadas: ${rejectedRows.length}`);
  console.log(`CC sem correspondencia no PDF: ${ccUnmatchedRows} bens (${ccSemCorrespondencia.size} codigos)`);
  console.log(`Loc vazia: ${bensSemLocalizacao} bens | Loc nao encontrada: ${locUnmatchedRows} bens`);
  console.log(`Relatorios salvos em:\n  - ${jsonReportPath}\n  - ${txtReportPath}`);
  console.log('===============================================================');
}

main()
  .catch((err) => {
    console.error('Erro na importacao:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
