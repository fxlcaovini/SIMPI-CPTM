import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { Prisma } from '@prisma/client';

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.trim() || '';
    const unidadeCodigo = searchParams.get('unidadeCodigo')?.trim() || '';
    const nivelParam = searchParams.get('nivel');
    const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 60)));

    const where: Prisma.LocalizacaoWhereInput = { ativo: true };

    if (nivelParam === '1' || nivelParam === '2') {
      where.nivel = Number(nivelParam);
    }

    if (unidadeCodigo) {
      where.unidadeCodigo = unidadeCodigo;
    }

    if (q) {
      where.OR = [
        { codigo: { contains: q, mode: 'insensitive' } },
        { nome: { contains: q, mode: 'insensitive' } },
        { descricao: { contains: q, mode: 'insensitive' } },
        { parent: { nome: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const localizacoes = await prisma.localizacao.findMany({
      where,
      include: {
        parent: {
          select: { id: true, codigo: true, nome: true },
        },
      },
      orderBy: { codigo: 'asc' },
      take: limit,
    });

    return NextResponse.json({ localizacoes });
  } catch (error: any) {
    console.error('Erro ao listar localizações:', error);
    return NextResponse.json(
      { error: error.message || 'Erro ao listar localizações' },
      { status: 500 }
    );
  }
}
