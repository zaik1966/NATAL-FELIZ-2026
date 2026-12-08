import React from 'react';
import { CheckCircle2, Clock, Download, Printer, RefreshCw, TriangleAlert, X } from 'lucide-react';
import { TermoRecord } from '../types/termo';
import { formatDateBr } from '../utils/validators';

interface ReceiptModalProps {
  record: TermoRecord;
  onClose: () => void;
  onRetrySync?: (record: TermoRecord) => Promise<void>;
  isRetrying?: boolean;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  record,
  onClose,
  onRetrySync,
  isRetrying,
}) => {
  const { payload, syncStatus, syncMessage } = record;
  const { dispositivo } = payload;

  const handleDownloadSignature = () => {
    if (!payload.assinaturaDesenhada) return;
    const link = document.createElement('a');
    link.href = payload.assinaturaDesenhada;
    link.download = `assinatura-${payload.protocolo}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-[2px] flex items-start justify-center overflow-y-auto p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
    >
      <div className="print-sheet relative w-full max-w-3xl bg-white border border-stone-200 rounded-2xl shadow-xl overflow-hidden my-auto">
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-stone-50 border-b border-stone-200">
          <div className="flex items-center gap-2 text-sm font-medium text-stone-800">
            {syncStatus === 'synced' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
                <span>Comprovante registrado na planilha</span>
              </>
            ) : syncStatus === 'pending' ? (
              <>
                <Clock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>Salvo neste aparelho (aguardando envio)</span>
              </>
            ) : (
              <>
                <TriangleAlert className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>Salvo localmente · envio pendente</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {syncStatus !== 'synced' && onRetrySync && (
              <button
                type="button"
                onClick={() => onRetrySync(record)}
                disabled={isRetrying}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#14532D]/90 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} aria-hidden="true" />
                {isRetrying ? 'Enviando...' : 'Enviar para Planilha'}
              </button>
            )}

            {payload.assinaturaDesenhada && (
              <button
                type="button"
                onClick={handleDownloadSignature}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Assinatura PNG
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Imprimir / PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar comprovante"
              className="p-1.5 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-200/60 transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 sm:p-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-stone-200">
            <div>
              <p className="text-xs text-stone-500">Associação Vidapontocom · Campanha Natal Feliz 2026</p>
              <h2 id="receipt-title" className="text-2xl font-serif font-semibold text-stone-900 mt-1">
                Comprovante de Termo Assinado
              </h2>
            </div>

            <div className="sm:text-right">
              <div className="text-xs text-stone-500">Protocolo oficial</div>
              <div className="text-lg font-mono font-semibold text-[#14532D] tabular-nums">
                {payload.protocolo}
              </div>
              <div className="text-xs text-stone-500 font-mono tabular-nums mt-0.5">
                {payload.dataHoraLocal}
              </div>
            </div>
          </div>

          {/* Sync Status Notice */}
          <div className="no-print text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-xl px-4 py-3">
            <strong className="font-medium text-stone-800">Situação do envio:</strong> {syncMessage}
          </div>

          {/* Accession-style Metadata Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-3">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-stone-500">
                Responsável Legal
              </h3>
              <dl className="divide-y divide-stone-100 text-sm border-t border-b border-stone-200">
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Nome completo</dt>
                  <dd className="font-medium text-stone-900 text-right">{payload.responsavel}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Documento</dt>
                  <dd className="font-mono text-stone-900 tabular-nums text-right">{payload.documento}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">CPF</dt>
                  <dd className="font-mono text-stone-900 tabular-nums text-right">{payload.cpf}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Telefone</dt>
                  <dd className="font-mono text-stone-900 tabular-nums text-right">{payload.telefone}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">E-mail</dt>
                  <dd className="text-stone-900 text-right break-all">{payload.email || 'Não informado'}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500 shrink-0">Endereço</dt>
                  <dd className="text-stone-900 text-right">{payload.endereco}</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-stone-500">
                Criança Participante e Presente
              </h3>
              <dl className="divide-y divide-stone-100 text-sm border-t border-b border-stone-200">
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Criança</dt>
                  <dd className="font-medium text-stone-900 text-right">{payload.crianca}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Nascimento</dt>
                  <dd className="font-mono text-stone-900 tabular-nums text-right">
                    {formatDateBr(payload.nascimento)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Parentesco</dt>
                  <dd className="text-stone-900 text-right">{payload.parentesco}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Tamanhos</dt>
                  <dd className="text-stone-900 text-right">{payload.tamanho}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Preferência</dt>
                  <dd className="text-stone-900 text-right">{payload.preferencia}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-stone-500">Cessão de imagem</dt>
                  <dd className="font-medium text-stone-900 text-right">{payload.cessaoImagem}</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Declarations & Signature */}
          <div className="space-y-4 pt-2">
            <div className="text-xs text-stone-600 leading-relaxed">
              <span className="font-semibold text-stone-800">Declarações aceitas:</span>{' '}
              {payload.declaracoesAceitas}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              <div className="border border-stone-200 rounded-xl p-4 bg-stone-50/60 flex flex-col justify-between">
                <div className="text-xs text-stone-500">Assinatura digitada</div>
                <div className="font-serif italic text-xl text-stone-900 py-4">
                  {payload.assinaturaDigitada}
                </div>
                <div className="text-[11px] text-stone-500 border-t border-stone-200 pt-2">
                  Confirmação nominal do responsável legal
                </div>
              </div>

              <div className="border border-stone-200 rounded-xl p-4 bg-white flex flex-col justify-between">
                <div className="text-xs text-stone-500">Assinatura manuscrita digital</div>
                {payload.assinaturaDesenhada ? (
                  <img
                    src={payload.assinaturaDesenhada}
                    alt={`Assinatura de ${payload.responsavel}`}
                    className="h-24 w-full object-contain my-1"
                  />
                ) : (
                  <div className="h-24 flex items-center justify-center text-xs text-stone-400">
                    Sem imagem anexada
                  </div>
                )}
                <div className="text-[11px] text-stone-500 border-t border-stone-200 pt-2 font-mono tabular-nums">
                  Aparelho {dispositivo.id} · {dispositivo.tipo} ({dispositivo.sistema}) · {dispositivo.fusoHorario}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
