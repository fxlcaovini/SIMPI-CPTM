# SIMPI — CPTM (Sistema Integrado de Movimentação Patrimonial e Inventário)
> **Next.js 14 (App Router) + TypeScript + Prisma + PostgreSQL**

---

## 1. Visão Geral
O **SIMPI** controla e rastreia movimentações físicas e patrimoniais de bens da CPTM ao longo de todo o fluxo:
1. **Solicitação** (`SOLICITANTE`)
2. **Validação Patrimonial** (`PATRIMONIO` — DFAS)
3. **Liberação da Unidade de Origem** (`ORIGEM` — com validação de pertencimento à unidade)
4. **Aceite da Unidade de Destino** (`DESTINO` — com validação de pertencimento à unidade)
5. **Retirada e Entrega Logística** (`LOGISTICA` — DFAL)

---

## 2. Estrutura de Dados Reais
Os scripts em `scripts/` extraem automaticamente os arquivos de `docs/`:
- **Centros de Custo:** `Centros de custo 13.pdf` → `CentroCusto`
- **Localizações Físicas (2 níveis) e Responsáveis:** `Relatório de Localização Física 12.pdf` → `Localizacao` e `Funcionario`
- **Bens Patrimoniais (~44 mil itens):** `Export_patBem (5).xlsx` (aba `Page 1`) → `BemPatrimonial` e `Funcionario`
- **Logotipo institucional:** `public/logo-cptm.png` (extraído do cabeçalho do PDF)

---

## 3. Como Executar

### 3.1 Banco de Dados (PostgreSQL)
Suba o PostgreSQL com Docker Compose ou configure um PostgreSQL local:
```powershell
docker compose up -d
```

Copie `.env.example` para `.env` e ajuste as variáveis de ambiente (`DATABASE_URL` e sua chave de sessão no `.env` local, nunca versionado).

### 3.2 Instalar Dependências, Migrar, Importar Dados e Seed
```powershell
npm install
npx prisma migrate deploy
npm run import:dados
npm run prisma:seed
```

### 3.3 Testes de Fluxo e Build
```powershell
npm run test:fluxo
npm run build
```

### 3.4 Iniciar Aplicação
```powershell
npm run dev
```
Acesse **`http://localhost:3000`**.
