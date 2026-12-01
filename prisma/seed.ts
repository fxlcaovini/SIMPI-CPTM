import fs from 'fs';
import path from 'path';
import { PrismaClient, PerfilUsuario } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

if (!process.env.DATABASE_URL && fs.existsSync(path.resolve(process.cwd(), '.env'))) {
  const envContent = fs.readFileSync(path.resolve(process.cwd(), '.env'), 'utf8');
  for (const line of envContent.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const prisma = new PrismaClient();

async function buscarLocalizacaoReal(codigo: string) {
  const loc = await prisma.localizacao.findUnique({
    where: { codigo },
    select: { id: true, codigo: true, nome: true },
  });
  if (!loc) {
    throw new Error(
      `Localizacao real "${codigo}" nao encontrada. Execute primeiro: npm run import:dados`
    );
  }
  return loc;
}

async function main() {
  console.log('Iniciando seed dos 5 usuarios de teste ligados a localizacoes reais...');

  // Localizacoes reais extraidas de docs/Relatório de Localização Física 12.pdf
  const locCidadeIv3Andar = await buscarLocalizacaoReal('131.001'); // Unidade 131 - EDIFÍCIO CIDADE IV
  const locCidadeIvUnidade = await buscarLocalizacaoReal('131');    // Unidade 131 - EDIFÍCIO CIDADE IV
  const locEstacaoLuz = await buscarLocalizacaoReal('015');         // Unidade 015 - LUZ
  const locPatrimonioDfas = await buscarLocalizacaoReal('062.014'); // ESCRIT-GER/PATRIMÔNIO/SERV.GERAIS/MATERIAS (Unidade 062)
  const locLogisticaDfal = await buscarLocalizacaoReal('062.089');  // CENTRO DE DISTRIBUIÇÃO - GALPÃO MRS - LAPA (Unidade 062)

  const senhaPadraoHash = await bcrypt.hash('simpi@123', 10);

  const usuariosData = [
    {
      nome: 'Carlos Solicitante (Ed. Cidade IV)',
      email: 'solicitante@simpi.gov.br',
      matricula: 'MAT-1001',
      senhaHash: senhaPadraoHash,
      perfil: PerfilUsuario.SOLICITANTE,
      localizacaoId: locCidadeIv3Andar.id,
    },
    {
      nome: 'Ana Patrimônio (DFAS)',
      email: 'patrimonio@simpi.gov.br',
      matricula: 'MAT-2001',
      senhaHash: senhaPadraoHash,
      perfil: PerfilUsuario.PATRIMONIO,
      localizacaoId: locPatrimonioDfas.id,
    },
    {
      nome: 'Roberto Gestor Origem (Ed. Cidade IV)',
      email: 'origem@simpi.gov.br',
      matricula: 'MAT-3001',
      senhaHash: senhaPadraoHash,
      perfil: PerfilUsuario.ORIGEM,
      localizacaoId: locCidadeIvUnidade.id,
    },
    {
      nome: 'Mariana Gestora Destino (Estação Luz)',
      email: 'destino@simpi.gov.br',
      matricula: 'MAT-4001',
      senhaHash: senhaPadraoHash,
      perfil: PerfilUsuario.DESTINO,
      localizacaoId: locEstacaoLuz.id,
    },
    {
      nome: 'Felipe Logística (DFAL)',
      email: 'logistica@simpi.gov.br',
      matricula: 'MAT-5001',
      senhaHash: senhaPadraoHash,
      perfil: PerfilUsuario.LOGISTICA,
      localizacaoId: locLogisticaDfal.id,
    },
  ];

  for (const user of usuariosData) {
    await prisma.usuario.upsert({
      where: { email: user.email },
      update: {
        nome: user.nome,
        matricula: user.matricula,
        senhaHash: user.senhaHash,
        perfil: user.perfil,
        localizacaoId: user.localizacaoId,
        ativo: true,
      },
      create: user,
    });
  }

  console.log('5 usuarios de teste sincronizados com localizacoes reais:');
  console.log(`  - SOLICITANTE -> ${locCidadeIv3Andar.codigo} (${locCidadeIv3Andar.nome})`);
  console.log(`  - PATRIMONIO  -> ${locPatrimonioDfas.codigo} (${locPatrimonioDfas.nome})`);
  console.log(`  - ORIGEM      -> ${locCidadeIvUnidade.codigo} (${locCidadeIvUnidade.nome})`);
  console.log(`  - DESTINO     -> ${locEstacaoLuz.codigo} (${locEstacaoLuz.nome})`);
  console.log(`  - LOGISTICA   -> ${locLogisticaDfal.codigo} (${locLogisticaDfal.nome})`);
}

main()
  .catch((e) => {
    console.error('Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
