import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderOpen,
  Link2,
  LogOut,
  Send,
  Table2,
  TriangleAlert,
} from 'lucide-react';
import {
  APPS_SCRIPT_CODE,
  buildShareableLink,
  isValidAppsScriptUrl,
  submitTermoToAppsScript,
} from '../utils/appsScriptClient';
import { WorkspaceTargetConfig } from '../utils/googleWorkspaceClient';
import { collectDeviceInfo, formatLocalDateTime, generateProtocol } from '../utils/validators';
import { TermoPayload } from '../types/termo';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmDialog } from './ConfirmDialog';

interface IntegracaoViewProps {
  endpointUrl: string;
  onSaveEndpoint: (url: string) => void;
  googleUser: User | null;
  hasGoogleToken: boolean;
  isSigningIn: boolean;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  workspaceConfig: WorkspaceTargetConfig | null;
  onProvisionWorkspace: (preferredSpreadsheetId?: string) => Promise<void>;
  isProvisioning: boolean;
  workspaceFeedback: { ok: boolean; message: string } | null;
}

export const IntegracaoView: React.FC<IntegracaoViewProps> = ({
  endpointUrl,
  onSaveEndpoint,
  googleUser,
  hasGoogleToken,
  isSigningIn,
  onGoogleSignIn,
  onGoogleSignOut,
  workspaceConfig,
  onProvisionWorkspace,
  isProvisioning,
  workspaceFeedback,
}) => {
  const [draftUrl, setDraftUrl] = useState(endpointUrl);
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [preferredSheetId, setPreferredSheetId] = useState(workspaceConfig?.spreadsheetId || '');
  const [confirmProvisionOpen, setConfirmProvisionOpen] = useState(false);
  const [testState, setTestState] = useState<{
    loading: boolean;
    result?: { ok: boolean; message: string };
  }>({ loading: false });

  const shareableUrl = useMemo(() => buildShareableLink(draftUrl || endpointUrl), [draftUrl, endpointUrl]);
  const isUrlValid = !draftUrl.trim() || isValidAppsScriptUrl(draftUrl);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftUrl.trim();
    if (trimmed && !isValidAppsScriptUrl(trimmed)) {
      setSaveMessage('Insira uma URL válida do Google Apps Script terminada em /exec.');
      return;
    }
    onSaveEndpoint(trimmed);
    setSaveMessage(
      trimmed
        ? 'Endpoint salvo neste navegador. Novos termos serão enviados automaticamente sem necessidade de login.'
        : 'Endpoint removido.'
    );
  };

  const handleTestConnection = async () => {
    const target = draftUrl.trim() || endpointUrl;
    if (!isValidAppsScriptUrl(target)) {
      setTestState({
        loading: false,
        result: { ok: false, message: 'Informe uma URL válida terminada em /exec antes de testar.' },
      });
      return;
    }

    setTestState({ loading: true });
    const now = new Date();
    const testPayload: TermoPayload = {
      protocolo: `TESTE-${generateProtocol(now)}`,
      dataHoraLocal: formatLocalDateTime(now),
      responsavel: 'TESTE DE CONEXÃO — VIDAPONTOCOM',
      documento: '00.000.000-0',
      cpf: '000.000.000-00',
      endereco: 'Registro de verificação técnica da planilha',
      telefone: '(11) 90000-0000',
      email: '',
      crianca: 'Registro de Teste',
      nascimento: '2018-01-01',
      parentesco: 'Outro',
      tamanho: 'Roupa: Teste · Calçado: Teste',
      preferencia: 'Verificação automática de integração',
      cessaoImagem: 'Não autorizo',
      declaracoesAceitas: 'Teste técnico de integração Apps Script',
      assinaturaDigitada: 'TESTE DE CONEXÃO',
      assinaturaDesenhada: '',
      dispositivo: collectDeviceInfo(),
    };

    const res = await submitTermoToAppsScript(target, testPayload);
    setTestState({
      loading: false,
      result: { ok: res.ok, message: res.message },
    });
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const extractSpreadsheetId = (raw: string): string => {
    const trimmed = raw.trim();
    const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : trimmed;
  };

  return (
    <section className="space-y-8">
      {/* Option 1: Direct Google Login (Drive + Sheets) */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-stone-200 pb-5">
          <div>
            <p className="text-xs text-stone-500">Modo Direto no Navegador · Google Drive & Google Sheets</p>
            <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-stone-900 mt-1">
              Conexão Direta com Conta Google
            </h1>
            <p className="text-sm text-stone-600 mt-2 max-w-2xl leading-relaxed">
              Entre com a conta <strong>carloszaik@vidapontocom.org.br</strong> para criar automaticamente a pasta
              das assinaturas no Google Drive e gravar os termos diretamente na planilha, sem precisar configurar
              Apps Script.
            </p>
          </div>

          <div className="shrink-0">
            {googleUser && hasGoogleToken ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-xs font-semibold text-[#14532D]">Conectado</div>
                  <div className="text-xs text-stone-600">{googleUser.email}</div>
                </div>
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-xl hover:bg-stone-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sair
                </button>
              </div>
            ) : (
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                disabled={isSigningIn}
                label={
                  isSigningIn
                    ? 'Conectando...'
                    : googleUser
                    ? 'Renovar permissão Google'
                    : 'Entrar com o Google'
                }
              />
            )}
          </div>
        </div>

        {googleUser && !hasGoogleToken && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
            <span>
              Sua sessão anterior ({googleUser.email}) precisa ser renovada para gravar novos arquivos no Google
              Drive e na Planilha. Clique em &ldquo;Renovar permissão Google&rdquo;.
            </span>
          </div>
        )}

        {googleUser && hasGoogleToken && (
          <div className="space-y-5 max-w-3xl">
            <div className="space-y-1.5">
              <label htmlFor="preferred-sheet-id" className="block text-sm font-medium text-stone-800">
                ID ou link de uma Planilha Google existente (opcional)
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="preferred-sheet-id"
                  type="text"
                  value={preferredSheetId}
                  onChange={(e) => setPreferredSheetId(extractSpreadsheetId(e.target.value))}
                  placeholder="Deixe vazio para criar 'Natal Feliz 2026 — Termos Assinados' automaticamente"
                  className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-white border border-stone-300 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
                />
                <button
                  type="button"
                  onClick={() => setConfirmProvisionOpen(true)}
                  disabled={isProvisioning}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-xl hover:bg-[#14532D]/90 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isProvisioning
                    ? 'Preparando...'
                    : workspaceConfig
                    ? 'Atualizar Pasta e Planilha'
                    : 'Preparar Pasta e Planilha'}
                </button>
              </div>
              <p className="text-xs text-stone-500">
                Ao preparar, o sistema cria ou localiza a pasta <strong>Natal Feliz 2026 — Assinaturas</strong> no
                seu Drive e garante a aba <strong>Termos 2026</strong> com as 25 colunas na planilha.
              </p>
            </div>

            {workspaceFeedback && (
              <div
                className={`flex items-center gap-2 text-xs font-medium rounded-xl px-4 py-3 border ${
                  workspaceFeedback.ok
                    ? 'text-[#14532D] bg-[#14532D]/5 border-[#14532D]/20'
                    : 'text-red-800 bg-red-50 border-red-200'
                }`}
              >
                {workspaceFeedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <TriangleAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{workspaceFeedback.message}</span>
              </div>
            )}

            {workspaceConfig && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <a
                  href={workspaceConfig.folderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-4 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FolderOpen className="w-5 h-5 text-[#14532D] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs text-stone-500">Pasta das assinaturas (PNG)</div>
                      <div className="text-sm font-medium text-stone-900 truncate">
                        {workspaceConfig.folderName}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-stone-400 shrink-0" aria-hidden="true" />
                </a>

                <a
                  href={workspaceConfig.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-4 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Table2 className="w-5 h-5 text-[#14532D] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs text-stone-500">Planilha conectada</div>
                      <div className="text-sm font-medium text-stone-900 truncate">
                        {workspaceConfig.spreadsheetTitle}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-stone-400 shrink-0" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Option 2: Public No-Login Mode (Apps Script /exec) */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 space-y-6">
        <div className="border-b border-stone-200 pb-5">
          <p className="text-xs text-stone-500">Modo Público Sem Login · Google Apps Script (/exec)</p>
          <h2 className="text-2xl font-serif font-semibold text-stone-900 mt-1">
            Envio Público para Qualquer Pessoa (Apps Script)
          </h2>
          <p className="text-sm text-stone-600 mt-2 max-w-2xl leading-relaxed">
            Para que pais, responsáveis ou voluntários enviem termos <strong>sem precisar fazer login Google</strong>,
            implante o script abaixo como App da Web com acesso &ldquo;Qualquer pessoa&rdquo; e cole a URL{' '}
            <code className="font-mono text-xs bg-stone-100 px-1.5 py-0.5 rounded">/exec</code> aqui.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4 max-w-3xl">
          <div className="space-y-1.5">
            <label htmlFor="endpoint-input" className="block text-sm font-medium text-stone-800">
              URL de implantação do Apps Script (termina em <span className="font-mono">/exec</span>)
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="endpoint-input"
                type="url"
                value={draftUrl}
                onChange={(e) => {
                  setDraftUrl(e.target.value);
                  setSaveMessage('');
                }}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className={`flex-1 px-3.5 py-2.5 text-sm font-mono bg-white border rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D] ${
                  !isUrlValid ? 'border-red-500' : 'border-stone-300'
                }`}
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-xl hover:bg-[#14532D]/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Salvar endpoint
              </button>
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testState.loading || !draftUrl.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-stone-700 bg-white border border-stone-300 rounded-xl hover:bg-stone-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {testState.loading ? 'Testando...' : 'Testar envio'}
              </button>
            </div>
            <p className="text-xs text-stone-500">
              Se a política do domínio <span className="font-mono">@vidapontocom.org.br</span> bloquear acesso
              anônimo no Apps Script, você pode implantar o script em uma conta Gmail compartilhada com a pasta do
              projeto ou usar a Opção 1 acima com login direto.
            </p>
          </div>

          {saveMessage && (
            <div className="flex items-center gap-2 text-xs font-medium text-[#14532D] bg-[#14532D]/5 border border-[#14532D]/20 rounded-xl px-4 py-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{saveMessage}</span>
            </div>
          )}

          {testState.result && (
            <div
              className={`flex items-center gap-2 text-xs font-medium rounded-xl px-4 py-3 border ${
                testState.result.ok
                  ? 'text-[#14532D] bg-[#14532D]/5 border-[#14532D]/20'
                  : 'text-red-800 bg-red-50 border-red-200'
              }`}
            >
              {testState.result.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <TriangleAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{testState.result.message}</span>
            </div>
          )}
        </form>

        {endpointUrl && (
          <div className="pt-4 border-t border-stone-200 max-w-3xl space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-medium text-stone-900">
              <Link2 className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
              <span>Link pronto para voluntários e responsáveis (sem login)</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={shareableUrl}
                aria-label="Link compartilhável com endpoint configurado"
                className="flex-1 px-3.5 py-2 text-xs font-mono bg-stone-50 border border-stone-200 rounded-xl text-stone-700"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-xl hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#14532D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Link copiado' : 'Copiar link'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Step-by-step Setup Guide + Copyable Code */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <h2 className="text-xl font-serif font-semibold text-stone-900">
            Passo a passo do Apps Script (sem login)
          </h2>
          <ol className="space-y-4 text-sm text-stone-700 leading-relaxed">
            <li>
              <strong className="font-semibold text-stone-900">01. Planilha Google:</strong> Crie uma planilha no
              Google Drive, copie o ID entre <code className="font-mono text-xs">/d/</code> e{' '}
              <code className="font-mono text-xs">/edit</code> e cole em{' '}
              <code className="font-mono text-xs">PLANILHA_ID</code>.
            </li>
            <li>
              <strong className="font-semibold text-stone-900">02. Pasta das assinaturas:</strong> Crie uma pasta
              no Drive para os PNGs, copie o ID final da URL e cole em{' '}
              <code className="font-mono text-xs">PASTA_ID</code>.
            </li>
            <li>
              <strong className="font-semibold text-stone-900">03. Apps Script:</strong> Em{' '}
              <span className="font-mono text-xs">script.google.com</span>, crie um novo projeto e cole o código ao
              lado.
            </li>
            <li>
              <strong className="font-semibold text-stone-900">04. Implantação Web:</strong> Clique em{' '}
              <em>Implantar &gt; Nova implantação &gt; App da Web</em>. Defina{' '}
              <strong>Executar como: eu</strong> e <strong>Quem pode acessar: qualquer pessoa</strong>.
            </li>
            <li>
              <strong className="font-semibold text-stone-900">05. Vincular aqui:</strong> Copie a URL terminada em{' '}
              <code className="font-mono text-xs">/exec</code> e salve acima.
            </li>
          </ol>
        </div>

        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-stone-50">
            <div>
              <h2 className="text-sm font-semibold text-stone-900">Código receptor (Code.gs)</h2>
              <p className="text-xs text-stone-500">Compatível com todos os 25 campos enviados por este portal</p>
            </div>
            <button
              type="button"
              onClick={handleCopyScript}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-[#14532D]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copiado' : 'Copiar código'}
            </button>
          </div>
          <pre className="p-6 text-xs font-mono text-stone-800 overflow-x-auto leading-relaxed bg-[#FAF8F4] flex-1">
            <code>{APPS_SCRIPT_CODE}</code>
          </pre>
        </div>
      </div>

      <ConfirmDialog
        open={confirmProvisionOpen}
        title="Preparar pasta e planilha no Google Drive?"
        description={
          preferredSheetId.trim()
            ? `Isso criará ou localizará a pasta "Natal Feliz 2026 — Assinaturas" no Google Drive de ${
                googleUser?.email || 'sua conta'
              } e garantirá a aba "Termos 2026" com as 25 colunas na planilha informada (${preferredSheetId.trim()}).`
            : `Isso criará ou localizará a pasta "Natal Feliz 2026 — Assinaturas" e a planilha "Natal Feliz 2026 — Termos Assinados" no Google Drive de ${
                googleUser?.email || 'sua conta'
              }.`
        }
        confirmLabel="Preparar no Drive"
        onCancel={() => setConfirmProvisionOpen(false)}
        isBusy={isProvisioning}
        onConfirm={async () => {
          await onProvisionWorkspace(preferredSheetId);
          setConfirmProvisionOpen(false);
        }}
      />
    </section>
  );
};
