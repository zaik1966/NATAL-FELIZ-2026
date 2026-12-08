import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { TermoRecord } from '../types/termo';
import { exportRecordsToCsv } from '../utils/appsScriptClient';
import { formatDateBr } from '../utils/validators';
import { ConfirmDialog } from './ConfirmDialog';
import { GoogleSignInButton } from './GoogleSignInButton';

interface ComprovantesViewProps {
  records: TermoRecord[];
  hasActiveDestination: boolean;
  destinationDescription: string;
  hasGoogleSession: boolean;
  isSigningIn: boolean;
  onGoogleSignIn: () => Promise<void>;
  onNavigateIntegration: () => void;
  onSelectRecord: (record: TermoRecord) => void;
  onRetrySync: (record: TermoRecord) => Promise<void>;
  onRetryAllPending: () => Promise<void>;
  onDeleteRecord: (protocolo: string) => void;
  onNavigateForm: () => void;
  retryingProtocol: string | null;
  isBatchSyncing: boolean;
}

type StatusFilter = 'all' | 'synced' | 'pending';

export const ComprovantesView: React.FC<ComprovantesViewProps> = ({
  records,
  hasActiveDestination,
  destinationDescription,
  hasGoogleSession,
  isSigningIn,
  onGoogleSignIn,
  onNavigateIntegration,
  onSelectRecord,
  onRetrySync,
  onRetryAllPending,
  onDeleteRecord,
  onNavigateForm,
  retryingProtocol,
  isBatchSyncing,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);

  const counts = useMemo(() => {
    const synced = records.filter((r) => r.syncStatus === 'synced').length;
    const pending = records.length - synced;
    return { total: records.length, synced, pending };
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (filter === 'synced' && rec.syncStatus !== 'synced') return false;
      if (filter === 'pending' && rec.syncStatus === 'synced') return false;
      if (!q) return true;
      const p = rec.payload;
      return (
        p.protocolo.toLowerCase().includes(q) ||
        p.responsavel.toLowerCase().includes(q) ||
        p.crianca.toLowerCase().includes(q) ||
        p.cpf.toLowerCase().includes(q)
      );
    });
  }, [records, search, filter]);

  return (
    <section className="space-y-8">
      {/* Header & Summary Strip */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs text-stone-500">Histórico deste aparelho · Associação Vidapontocom</p>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-stone-900 mt-1">
            Comprovantes e Termos Assinados
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600 mt-2 tabular-nums">
            <span>{counts.total} registrados neste aparelho</span>
            <span aria-hidden="true">·</span>
            <span>{counts.synced} sincronizados na planilha</span>
            <span aria-hidden="true">·</span>
            <span>{counts.pending} pendentes de envio</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {counts.pending > 0 && hasActiveDestination && (
            <button
              type="button"
              onClick={() => setConfirmBatchOpen(true)}
              disabled={isBatchSyncing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-xl hover:bg-[#14532D]/90 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isBatchSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              {isBatchSyncing ? 'Sincronizando...' : `Enviar pendentes (${counts.pending})`}
            </button>
          )}

          <button
            type="button"
            onClick={() => exportRecordsToCsv(records)}
            disabled={records.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-xl hover:bg-stone-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Exportar CSV (25 colunas)
          </button>
        </div>
      </div>

      {/* Prompt to connect Google if there are pending items and no active destination */}
      {counts.pending > 0 && !hasActiveDestination && (
        <div className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-stone-900">
              Há {counts.pending} {counts.pending === 1 ? 'termo aguardando' : 'termos aguardando'} envio para o
              Google Drive e Planilha
            </h2>
            <p className="text-xs text-stone-600">
              {hasGoogleSession
                ? 'Prepare a pasta e planilha na aba Integração para enviar esses registros diretamente.'
                : 'Entre com sua conta Google para enviar diretamente ou configure um endpoint público na aba Integração.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!hasGoogleSession && (
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                disabled={isSigningIn}
                label={isSigningIn ? 'Conectando...' : 'Entrar com o Google'}
              />
            )}
            <button
              type="button"
              onClick={onNavigateIntegration}
              className="px-4 py-2.5 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-xl hover:bg-stone-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              Abrir Integração
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por protocolo, responsável, criança ou CPF..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-stone-300 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-100 border border-stone-200 rounded-xl self-start sm:self-auto">
          {(
            [
              { id: 'all', label: `Todos (${counts.total})` },
              { id: 'synced', label: `Na planilha (${counts.synced})` },
              { id: 'pending', label: `Pendentes (${counts.pending})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State or Records Table */}
      {records.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center space-y-4">
          <FileSpreadsheet className="w-10 h-10 text-stone-300 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-lg font-serif font-semibold text-stone-900">
              Nenhum termo assinado neste aparelho ainda
            </h2>
            <p className="text-sm text-stone-500 max-w-md mx-auto">
              Assim que um responsável concluir o preenchimento e a assinatura digital, o protocolo e o
              comprovante em PNG ficarão disponíveis aqui.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateForm}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-xl hover:bg-[#14532D]/90 transition-colors cursor-pointer"
          >
            Preencher primeiro termo
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-sm text-stone-500">
          Nenhum comprovante corresponde ao filtro atual.
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/70 text-xs font-medium text-stone-500">
                  <th className="py-3.5 px-5">Protocolo</th>
                  <th className="py-3.5 px-5">Responsável Legal</th>
                  <th className="py-3.5 px-5">Criança</th>
                  <th className="py-3.5 px-5">Presente / Tamanho</th>
                  <th className="py-3.5 px-5">Planilha</th>
                  <th className="py-3.5 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {filtered.map((rec) => {
                  const p = rec.payload;
                  const isSynced = rec.syncStatus === 'synced';
                  const isConfirmingDelete = confirmDeleteId === p.protocolo;

                  return (
                    <tr key={p.protocolo} className="hover:bg-stone-50/60 transition-colors">
                      <td className="py-4 px-5 align-top">
                        <div className="font-mono font-semibold text-stone-900 tabular-nums whitespace-nowrap">
                          {p.protocolo}
                        </div>
                        <div className="text-xs text-stone-500 font-mono tabular-nums mt-0.5 whitespace-nowrap">
                          {p.dataHoraLocal}
                        </div>
                      </td>

                      <td className="py-4 px-5 align-top">
                        <div className="font-medium text-stone-900">{p.responsavel}</div>
                        <div className="text-xs text-stone-500 font-mono tabular-nums mt-0.5">
                          CPF {p.cpf} · {p.telefone}
                        </div>
                      </td>

                      <td className="py-4 px-5 align-top">
                        <div className="font-medium text-stone-900">{p.crianca}</div>
                        <div className="text-xs text-stone-500 mt-0.5 tabular-nums">
                          Nasc. {formatDateBr(p.nascimento)} · {p.parentesco}
                        </div>
                      </td>

                      <td className="py-4 px-5 align-top">
                        <div className="text-stone-800">{p.preferencia}</div>
                        <div className="text-xs text-stone-500 mt-0.5">{p.tamanho}</div>
                      </td>

                      <td className="py-4 px-5 align-top whitespace-nowrap">
                        {isSynced ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Enviado</span>
                          </div>
                        ) : rec.syncStatus === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Pendente</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                            <TriangleAlert className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Erro de envio</span>
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-5 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {!isSynced && (
                            <button
                              type="button"
                              onClick={() => onRetrySync(rec)}
                              disabled={retryingProtocol === p.protocolo}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#14532D] bg-[#14532D]/10 rounded-lg hover:bg-[#14532D]/15 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${
                                  retryingProtocol === p.protocolo ? 'animate-spin' : ''
                                }`}
                                aria-hidden="true"
                              />
                              Reenviar
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onSelectRecord(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            Comprovante
                          </button>

                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteRecord(p.protocolo);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.protocolo)}
                              aria-label={`Remover registro ${p.protocolo}`}
                              className="p-1.5 text-stone-400 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmBatchOpen}
        title="Enviar termos pendentes para a planilha?"
        description={`Você está prestes a gravar ${counts.pending} ${
          counts.pending === 1 ? 'termo assinado e sua imagem PNG' : 'termos assinados e suas imagens PNG'
        } em: ${destinationDescription}. Deseja continuar?`}
        confirmLabel={`Enviar ${counts.pending} ${counts.pending === 1 ? 'registro' : 'registros'}`}
        onCancel={() => setConfirmBatchOpen(false)}
        isBusy={isBatchSyncing}
        onConfirm={async () => {
          setConfirmBatchOpen(false);
          await onRetryAllPending();
        }}
      />
    </section>
  );
};
