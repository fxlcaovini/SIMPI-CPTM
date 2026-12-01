'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import SearchableSelect, { SelectOption } from '@/components/SearchableSelect';
import {
  Package,
  MapPin,
  FileText,
  AlertCircle,
  Save,
  Send,
  Info,
  Building2,
} from 'lucide-react';

export interface BemSelecionavel {
  id: string;
  reduzido: string;
  plaqueta: string | null;
  nome: string;
  statusContabil: string;
  localizacaoId: string;
  localizacaoCodigo: string;
  localizacaoNome: string;
  unidadeCodigo: string;
  unidadeNome: string;
}

export interface LocalizacaoSelecionavel {
  id: string;
  codigo: string;
  nome: string;
  nivel: number;
  unidadeCodigo: string;
  parentNome?: string | null;
}

interface Props {
  initialBens: BemSelecionavel[];
  initialLocalizacoes: LocalizacaoSelecionavel[];
  initialSelectedBem?: BemSelecionavel | null;
}

function bemToOption(b: BemSelecionavel): SelectOption {
  return {
    id: b.id,
    title: `[Plq. ${b.plaqueta || 'S/N'} | Red. ${b.reduzido}] ${b.nome}`,
    subtitle: `${b.localizacaoCodigo} - ${b.localizacaoNome} (${b.statusContabil})`,
  };
}

function locToOption(l: LocalizacaoSelecionavel): SelectOption {
  return {
    id: l.id,
    title: `${l.codigo} - ${l.nome}`,
    subtitle:
      l.nivel === 2 && l.parentNome
        ? `Unidade ${l.unidadeCodigo} - ${l.parentNome}`
        : `Unidade nível 1 (${l.codigo})`,
  };
}

export default function NovaTransferenciaForm({
  initialBens,
  initialLocalizacoes,
  initialSelectedBem,
}: Props) {
  const router = useRouter();

  const [bensCache, setBensCache] = useState<Map<string, BemSelecionavel>>(() => {
    const map = new Map<string, BemSelecionavel>();
    initialBens.forEach((b) => map.set(b.id, b));
    if (initialSelectedBem) map.set(initialSelectedBem.id, initialSelectedBem);
    return map;
  });

  const [locsCache, setLocsCache] = useState<Map<string, LocalizacaoSelecionavel>>(() => {
    const map = new Map<string, LocalizacaoSelecionavel>();
    initialLocalizacoes.forEach((l) => map.set(l.id, l));
    return map;
  });

  const [selectedBemOpt, setSelectedBemOpt] = useState<SelectOption | null>(
    initialSelectedBem ? bemToOption(initialSelectedBem) : null
  );
  const [selectedDestOpt, setSelectedDestOpt] = useState<SelectOption | null>(null);
  const [justificativa, setJustificativa] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const selectedBem = selectedBemOpt ? bensCache.get(selectedBemOpt.id) ?? null : null;
  const selectedDestino = selectedDestOpt ? locsCache.get(selectedDestOpt.id) ?? null : null;

  const ehMesmaLocalizacao =
    Boolean(selectedBem && selectedDestino && selectedBem.localizacaoId === selectedDestino.id);
  const ehMesmaUnidade =
    Boolean(
      selectedBem &&
        selectedDestino &&
        !ehMesmaLocalizacao &&
        selectedBem.unidadeCodigo === selectedDestino.unidadeCodigo
    );

  const handleSearchBens = useCallback(async (q: string): Promise<SelectOption[]> => {
    const params = new URLSearchParams({
      disponiveis: 'true',
      page: '1',
      pageSize: '25',
    });
    if (q.trim()) params.set('q', q.trim());

    const res = await fetch(`/api/bens?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();
    const mapped: BemSelecionavel[] = (data.items || [])
      .filter((b: any) => b.localizacao)
      .map((b: any) => ({
        id: b.id,
        reduzido: b.reduzido,
        plaqueta: b.plaqueta,
        nome: b.nome,
        statusContabil: b.statusContabil,
        localizacaoId: b.localizacao.id,
        localizacaoCodigo: b.localizacao.codigo,
        localizacaoNome: b.localizacao.nome,
        unidadeCodigo: b.localizacao.unidadeCodigo,
        unidadeNome: b.localizacao.parent?.nome || b.localizacao.nome,
      }));

    setBensCache((prev) => {
      const next = new Map(prev);
      mapped.forEach((b) => next.set(b.id, b));
      return next;
    });

    return mapped.map(bemToOption);
  }, []);

  const handleSearchLocalizacoes = useCallback(async (q: string): Promise<SelectOption[]> => {
    const params = new URLSearchParams({ limit: '50' });
    if (q.trim()) params.set('q', q.trim());

    const res = await fetch(`/api/localizacoes?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();
    const mapped: LocalizacaoSelecionavel[] = (data.localizacoes || []).map((l: any) => ({
      id: l.id,
      codigo: l.codigo,
      nome: l.nome,
      nivel: l.nivel,
      unidadeCodigo: l.unidadeCodigo,
      parentNome: l.parent?.nome || null,
    }));

    setLocsCache((prev) => {
      const next = new Map(prev);
      mapped.forEach((l) => next.set(l.id, l));
      return next;
    });

    return mapped.map(locToOption);
  }, []);

  const handleSubmit = async (enviarImediatamente: boolean) => {
    setLoading(true);
    setErro(null);

    try {
      if (!selectedBem) throw new Error('Selecione um bem patrimonial.');
      if (!selectedDestino) throw new Error('Selecione a localização de destino.');
      if (!justificativa.trim()) throw new Error('Informe a justificativa da transferência.');
      if (ehMesmaLocalizacao) {
        throw new Error(
          'A localização de destino não pode ser idêntica à localização atual do bem.'
        );
      }

      const res = await fetch('/api/transferencias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bemId: selectedBem.id,
          localizacaoDestinoId: selectedDestino.id,
          justificativa,
          enviarImediatamente,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao registrar transferência.');
      }

      router.push(`/transferencias/${data.transferencia.id}`);
      router.refresh();
    } catch (err: any) {
      setErro(err.message || 'Falha ao salvar transferência.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {erro && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <strong className="block font-bold">Não foi possível prosseguir:</strong>
            <span>{erro}</span>
          </div>
        </div>
      )}

      {/* 1. Seleção do Bem */}
      <div className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
        <div className="flex items-center gap-2 text-neutral-900 pb-3 border-b border-neutral-100">
          <Package className="w-4 h-4 text-primary-600" />
          <h2 className="text-xs font-bold uppercase tracking-wider">
            1. Bem Patrimonial (Apenas Ativos e Disponíveis)
          </h2>
        </div>

        <SearchableSelect
          label="Pesquise por plaqueta, reduzido, nome ou localização"
          placeholder="Selecione um bem patrimonial..."
          value={selectedBemOpt}
          onChange={setSelectedBemOpt}
          onSearch={handleSearchBens}
          initialOptions={initialBens.map(bemToOption)}
          emptyMessage="Nenhum bem disponível encontrado para esta busca."
        />

        {selectedBem && (
          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="text-neutral-500 block">Unidade de Origem (Nível 1):</span>
              <span className="font-semibold text-neutral-900 flex items-center gap-1.5 mt-0.5">
                <Building2 className="w-3.5 h-3.5 text-neutral-500" />
                {selectedBem.unidadeCodigo} - {selectedBem.unidadeNome}
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Localização Atual:</span>
              <span className="font-semibold text-neutral-900 flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-primary-600" />
                {selectedBem.localizacaoCodigo} - {selectedBem.localizacaoNome}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 2. Localização de Destino */}
      <div className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
        <div className="flex items-center gap-2 text-neutral-900 pb-3 border-b border-neutral-100">
          <MapPin className="w-4 h-4 text-primary-600" />
          <h2 className="text-xs font-bold uppercase tracking-wider">
            2. Localização Física de Destino
          </h2>
        </div>

        <SearchableSelect
          label="Pesquise pelo código (ex: 015.036, 131.002) ou nome da unidade/sala"
          placeholder="Selecione a localização de destino..."
          value={selectedDestOpt}
          onChange={setSelectedDestOpt}
          onSearch={handleSearchLocalizacoes}
          initialOptions={initialLocalizacoes.map(locToOption)}
          emptyMessage="Nenhuma localização encontrada."
        />

        {ehMesmaLocalizacao ? (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Movimentação inválida:</strong> A localização de destino é idêntica à origem atual do bem.
            </span>
          </div>
        ) : ehMesmaUnidade && selectedDestino ? (
          <div className="p-3 bg-neutral-100 border border-neutral-200 text-neutral-700 rounded-lg text-xs flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0 text-neutral-600" />
            <span>
              <strong>Remanejamento Interno:</strong> Mudança dentro da unidade {selectedDestino.unidadeCodigo}.
            </span>
          </div>
        ) : null}
      </div>

      {/* 3. Justificativa */}
      <div className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
        <div className="flex items-center gap-2 text-neutral-900 pb-3 border-b border-neutral-100">
          <FileText className="w-4 h-4 text-primary-600" />
          <h2 className="text-xs font-bold uppercase tracking-wider">
            3. Justificativa
          </h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
            Motivo / Finalidade da Transferência
          </label>
          <textarea
            rows={4}
            required
            value={justificativa}
            onChange={(e) => setJustificativa(e.target.value)}
            placeholder="Descreva a necessidade do remanejamento patrimonial..."
            className="w-full text-xs p-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 focus:outline-none text-neutral-900"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
        <button
          type="button"
          disabled={loading || ehMesmaLocalizacao}
          onClick={() => handleSubmit(false)}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold disabled:opacity-50 transition"
        >
          <Save className="w-4 h-4" />
          <span>Salvar Rascunho</span>
        </button>

        <button
          type="button"
          disabled={loading || ehMesmaLocalizacao}
          onClick={() => handleSubmit(true)}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:opacity-50 transition"
        >
          <Send className="w-4 h-4" />
          <span>{loading ? 'Processando...' : 'Enviar para Patrimônio (DFAS)'}</span>
        </button>
      </div>
    </div>
  );
}
