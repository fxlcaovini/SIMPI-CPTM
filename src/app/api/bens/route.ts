import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { listarBensPaginados } from '@/lib/services/transferenciaService';
import { StatusContabil } from '@prisma/client';

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') || undefined;
    const page = Number(searchParams.get('page') || 1);
    const pageSize = Number(searchParams.get('pageSize') || 25);
    const disponiveis =
      searchParams.get('disponiveis') === 'true' ||
      searchParams.get('disponiveis') === '1';
    const statusParam = searchParams.get('statusContabil') as StatusContabil | null;
    const statusContabil =
      statusParam && Object.values(StatusContabil).includes(statusParam)
        ? statusParam
        : undefined;

    const result = await listarBensPaginados({
      q,
      page,
      pageSize,
      apenasDisponiveis: disponiveis,
      statusContabil,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Erro ao listar bens:', error);
    return NextResponse.json(
      { error: error.message || 'Erro ao carregar bens patrimoniais' },
      { status: 500 }
    );
  }
}
