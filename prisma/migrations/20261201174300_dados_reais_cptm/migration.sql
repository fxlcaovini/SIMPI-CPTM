-- CreateEnum
CREATE TYPE "StatusContabil" AS ENUM ('NORMAL', 'DEPRECIADO', 'BAIXADO');

-- CreateEnum
CREATE TYPE "StatusOperacionalBem" AS ENUM ('DISPONIVEL', 'EM_TRANSFERENCIA');

-- DropForeignKey
ALTER TABLE "BemPatrimonial" DROP CONSTRAINT "BemPatrimonial_unidadeAtualId_fkey";

-- DropForeignKey
ALTER TABLE "Transferencia" DROP CONSTRAINT "Transferencia_unidadeDestinoId_fkey";

-- DropForeignKey
ALTER TABLE "Transferencia" DROP CONSTRAINT "Transferencia_unidadeOrigemId_fkey";

-- DropForeignKey
ALTER TABLE "Usuario" DROP CONSTRAINT "Usuario_unidadeId_fkey";

-- DropIndex
DROP INDEX "BemPatrimonial_codigoPatrimonio_key";

-- AlterTable
ALTER TABLE "BemPatrimonial" DROP COLUMN "codigoPatrimonio",
DROP COLUMN "descricao",
DROP COLUMN "localizacaoAtual",
DROP COLUMN "numeroSerie",
DROP COLUMN "statusBem",
DROP COLUMN "unidadeAtualId",
ADD COLUMN     "centroCustoId" TEXT,
ADD COLUMN     "contaContabil" TEXT NOT NULL,
ADD COLUMN     "funcionarioDetentorId" TEXT,
ADD COLUMN     "localizacaoId" TEXT,
ADD COLUMN     "nome" TEXT NOT NULL,
ADD COLUMN     "plaqueta" TEXT,
ADD COLUMN     "reduzido" TEXT NOT NULL,
ADD COLUMN     "statusContabil" "StatusContabil" NOT NULL,
ADD COLUMN     "statusOperacional" "StatusOperacionalBem" NOT NULL DEFAULT 'DISPONIVEL';

-- AlterTable
ALTER TABLE "Transferencia" DROP COLUMN "localizacaoDestino",
DROP COLUMN "localizacaoOrigem",
DROP COLUMN "unidadeDestinoId",
DROP COLUMN "unidadeOrigemId",
ADD COLUMN     "localizacaoDestinoId" TEXT NOT NULL,
ADD COLUMN     "localizacaoOrigemId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Usuario" DROP COLUMN "unidadeId",
ADD COLUMN     "localizacaoId" TEXT NOT NULL;

-- DropTable
DROP TABLE "Unidade";

-- CreateTable
CREATE TABLE "CentroCusto" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "codigoReduzido" TEXT,
    "sigla" TEXT,
    "nome" TEXT NOT NULL,
    "linha" TEXT,
    "descricaoLinha" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CentroCusto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Funcionario" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Funcionario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Localizacao" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "nivel" INTEGER NOT NULL,
    "unidadeCodigo" TEXT NOT NULL,
    "parentId" TEXT,
    "funcionarioResponsavelId" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Localizacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CentroCusto_codigo_key" ON "CentroCusto"("codigo");

-- CreateIndex
CREATE INDEX "CentroCusto_sigla_idx" ON "CentroCusto"("sigla");

-- CreateIndex
CREATE INDEX "CentroCusto_nome_idx" ON "CentroCusto"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Funcionario_codigo_key" ON "Funcionario"("codigo");

-- CreateIndex
CREATE INDEX "Funcionario_nome_idx" ON "Funcionario"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Localizacao_codigo_key" ON "Localizacao"("codigo");

-- CreateIndex
CREATE INDEX "Localizacao_nivel_idx" ON "Localizacao"("nivel");

-- CreateIndex
CREATE INDEX "Localizacao_parentId_idx" ON "Localizacao"("parentId");

-- CreateIndex
CREATE INDEX "Localizacao_unidadeCodigo_idx" ON "Localizacao"("unidadeCodigo");

-- CreateIndex
CREATE INDEX "Localizacao_nome_idx" ON "Localizacao"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "BemPatrimonial_reduzido_key" ON "BemPatrimonial"("reduzido");

-- CreateIndex
CREATE INDEX "BemPatrimonial_plaqueta_idx" ON "BemPatrimonial"("plaqueta");

-- CreateIndex
CREATE INDEX "BemPatrimonial_nome_idx" ON "BemPatrimonial"("nome");

-- CreateIndex
CREATE INDEX "BemPatrimonial_statusContabil_idx" ON "BemPatrimonial"("statusContabil");

-- CreateIndex
CREATE INDEX "BemPatrimonial_statusOperacional_idx" ON "BemPatrimonial"("statusOperacional");

-- CreateIndex
CREATE INDEX "BemPatrimonial_centroCustoId_idx" ON "BemPatrimonial"("centroCustoId");

-- CreateIndex
CREATE INDEX "BemPatrimonial_localizacaoId_idx" ON "BemPatrimonial"("localizacaoId");

-- CreateIndex
CREATE INDEX "BemPatrimonial_funcionarioDetentorId_idx" ON "BemPatrimonial"("funcionarioDetentorId");

-- CreateIndex
CREATE INDEX "Transferencia_status_idx" ON "Transferencia"("status");

-- CreateIndex
CREATE INDEX "Transferencia_bemId_idx" ON "Transferencia"("bemId");

-- CreateIndex
CREATE INDEX "Transferencia_localizacaoOrigemId_idx" ON "Transferencia"("localizacaoOrigemId");

-- CreateIndex
CREATE INDEX "Transferencia_localizacaoDestinoId_idx" ON "Transferencia"("localizacaoDestinoId");

-- CreateIndex
CREATE INDEX "Usuario_localizacaoId_idx" ON "Usuario"("localizacaoId");

-- AddForeignKey
ALTER TABLE "Localizacao" ADD CONSTRAINT "Localizacao_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Localizacao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Localizacao" ADD CONSTRAINT "Localizacao_funcionarioResponsavelId_fkey" FOREIGN KEY ("funcionarioResponsavelId") REFERENCES "Funcionario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_localizacaoId_fkey" FOREIGN KEY ("localizacaoId") REFERENCES "Localizacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BemPatrimonial" ADD CONSTRAINT "BemPatrimonial_centroCustoId_fkey" FOREIGN KEY ("centroCustoId") REFERENCES "CentroCusto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BemPatrimonial" ADD CONSTRAINT "BemPatrimonial_localizacaoId_fkey" FOREIGN KEY ("localizacaoId") REFERENCES "Localizacao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BemPatrimonial" ADD CONSTRAINT "BemPatrimonial_funcionarioDetentorId_fkey" FOREIGN KEY ("funcionarioDetentorId") REFERENCES "Funcionario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transferencia" ADD CONSTRAINT "Transferencia_localizacaoOrigemId_fkey" FOREIGN KEY ("localizacaoOrigemId") REFERENCES "Localizacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transferencia" ADD CONSTRAINT "Transferencia_localizacaoDestinoId_fkey" FOREIGN KEY ("localizacaoDestinoId") REFERENCES "Localizacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

