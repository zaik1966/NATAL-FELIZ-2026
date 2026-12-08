/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ComprovantesView } from './components/ComprovantesView';
import { IntegracaoView } from './components/IntegracaoView';
import { ReceiptModal } from './components/ReceiptModal';
import { TermoForm } from './components/TermoForm';
import { TermoLegalText } from './components/TermoLegalText';
import { TermoPayload, TermoRecord } from './types/termo';
import {
  getConfiguredEndpoint,
  saveConfiguredEndpoint,
  submitTermoToAppsScript,
} from './utils/appsScriptClient';
import { loadRecordsAsync, saveAllRecordsAsync } from './utils/recordStorage';
import { getAccessToken, googleSignIn, initAuth, logoutGoogle } from './utils/googleAuth';
import {
  loadWorkspaceConfig,
  provisionWorkspaceTargets,
  saveWorkspaceConfig,
  syncTermoViaGoogleWorkspace,
  WorkspaceTargetConfig,
} from './utils/googleWorkspaceClient';

type ActiveView = 'termo' | 'comprovantes' | 'integracao';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('termo');
  const [endpointUrl, setEndpointUrl] = useState<string>(() => getConfiguredEndpoint());
  const [records, setRecords] = useState<TermoRecord[]>([]);
  const [recordsHydrated, setRecordsHydrated] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<TermoRecord | null>(null);
  const [retryingProtocol, setRetryingProtocol] = useState<string | null>(null);
  const [isBatchSyncing, setIsBatchSyncing] = useState(false);

  // Google Workspace OAuth state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [workspaceConfig, setWorkspaceConfig] = useState<WorkspaceTargetConfig | null>(() =>
    loadWorkspaceConfig()
  );
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [workspaceFeedback, setWorkspaceFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    loadRecordsAsync().then((loaded) => {
      if (!active) return;
      setRecords(loaded);
      setRecordsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!recordsHydrated) return;
    void saveAllRecordsAsync(records);
  }, [records, recordsHydrated]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setHasGoogleToken(Boolean(token));
      },
      () => {
        setGoogleUser(null);
        setHasGoogleToken(false);
      }
    );
    return unsubscribe;
  }, []);

  const hasWorkspaceReady = Boolean(hasGoogleToken && workspaceConfig?.spreadsheetId);
  const hasActiveDestination = Boolean(endpointUrl || hasWorkspaceReady);

  const destinationDescription = endpointUrl
    ? 'Endpoint público Apps Script (/exec)'
    : workspaceConfig
    ? `${workspaceConfig.spreadsheetTitle} e pasta ${workspaceConfig.folderName}`
    : 'Planilha Google';

  const scrollToSection = useCallback((elementId: string) => {
    setActiveView('termo');
    requestAnimationFrame(() => {
      const target = document.getElementById(elementId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, []);

  const handleSaveEndpoint = useCallback((url: string) => {
    setEndpointUrl(url);
    saveConfiguredEndpoint(url);
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    setWorkspaceFeedback(null);
    try {
      const { user, accessToken } = await googleSignIn();
      setGoogleUser(user);
      setHasGoogleToken(Boolean(accessToken));
      if (!workspaceConfig) {
        // Automatically provision or reuse the campaign folder and sheet on first sign-in
        setIsProvisioning(true);
        try {
          const cfg = await provisionWorkspaceTargets(accessToken);
          setWorkspaceConfig(cfg);
          setWorkspaceFeedback({
            ok: true,
            message: `Conectado como ${user.email}. Pasta "${cfg.folderName}" e planilha "${cfg.spreadsheetTitle}" prontas no Google Drive.`,
          });
        } finally {
          setIsProvisioning(false);
        }
      }
    } catch (err) {
      setWorkspaceFeedback({
        ok: false,
        message:
          err instanceof Error
            ? `Não foi possível concluir o login Google: ${err.message}`
            : 'Não foi possível concluir o login Google.',
      });
    } finally {
      setIsSigningIn(false);
    }
  }, [workspaceConfig]);

  const handleGoogleSignOut = useCallback(async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setHasGoogleToken(false);
    setWorkspaceFeedback(null);
  }, []);

  const handleProvisionWorkspace = useCallback(
    async (preferredSpreadsheetId?: string) => {
      const token = getAccessToken();
      if (!token) {
        setWorkspaceFeedback({
          ok: false,
          message: 'Sessão Google expirada. Entre novamente com o Google.',
        });
        setHasGoogleToken(false);
        return;
      }

      setIsProvisioning(true);
      setWorkspaceFeedback(null);
      try {
        const cfg = await provisionWorkspaceTargets(token, preferredSpreadsheetId);
        setWorkspaceConfig(cfg);
        saveWorkspaceConfig(cfg);
        setWorkspaceFeedback({
          ok: true,
          message: `Pasta "${cfg.folderName}" e planilha "${cfg.spreadsheetTitle}" configuradas no seu Google Drive.`,
        });
      } catch (err) {
        setWorkspaceFeedback({
          ok: false,
          message:
            err instanceof Error ? err.message : 'Erro ao preparar pasta e planilha no Drive.',
        });
      } finally {
        setIsProvisioning(false);
      }
    },
    []
  );

  const dispatchPayload = useCallback(
    async (
      payload: TermoPayload
    ): Promise<{ status: TermoRecord['syncStatus']; message: string; endpointUsed?: string }> => {
      if (endpointUrl) {
        const res = await submitTermoToAppsScript(endpointUrl, payload);
        return {
          status: res.status,
          message: res.message,
          endpointUsed: endpointUrl,
        };
      }

      const token = getAccessToken();
      if (token && workspaceConfig) {
        const res = await syncTermoViaGoogleWorkspace(token, workspaceConfig, payload);
        return {
          status: res.status,
          message: res.message,
        };
      }

      return {
        status: 'pending',
        message:
          'Termo salvo neste aparelho. Conecte uma conta Google ou configure o endpoint (/exec) na aba Integração para enviar à planilha.',
      };
    },
    [endpointUrl, workspaceConfig]
  );

  const handleSubmitPayload = useCallback(
    async (payload: TermoPayload) => {
      const createdAtIso = new Date().toISOString();
      const result = await dispatchPayload(payload);

      const newRecord: TermoRecord = {
        payload,
        syncStatus: result.status,
        syncMessage: result.message,
        createdAtIso,
        endpointUsed: result.endpointUsed,
      };

      setRecords((prev) => [newRecord, ...prev]);
      setSelectedReceipt(newRecord);
    },
    [dispatchPayload]
  );

  const handleRetrySync = useCallback(
    async (record: TermoRecord) => {
      if (!hasActiveDestination) {
        setSelectedReceipt(null);
        setActiveView('integracao');
        return;
      }

      setRetryingProtocol(record.payload.protocolo);
      try {
        const result = await dispatchPayload(record.payload);
        const updatedRecord: TermoRecord = {
          ...record,
          syncStatus: result.status,
          syncMessage: result.message,
          endpointUsed: result.endpointUsed,
        };

        setRecords((prev) =>
          prev.map((item) =>
            item.payload.protocolo === record.payload.protocolo ? updatedRecord : item
          )
        );
        setSelectedReceipt((current) =>
          current?.payload.protocolo === record.payload.protocolo ? updatedRecord : current
        );
      } finally {
        setRetryingProtocol(null);
      }
    },
    [dispatchPayload, hasActiveDestination]
  );

  const handleRetryAllPending = useCallback(async () => {
    if (!hasActiveDestination) return;
    setIsBatchSyncing(true);
    try {
      const pendingItems = records.filter((r) => r.syncStatus !== 'synced');
      const updates = new Map<string, TermoRecord>();

      for (const rec of pendingItems) {
        const res = await dispatchPayload(rec.payload);
        updates.set(rec.payload.protocolo, {
          ...rec,
          syncStatus: res.status,
          syncMessage: res.message,
          endpointUsed: res.endpointUsed,
        });
      }

      setRecords((prev) =>
        prev.map((item) => updates.get(item.payload.protocolo) ?? item)
      );
    } finally {
      setIsBatchSyncing(false);
    }
  }, [dispatchPayload, hasActiveDestination, records]);

  const handleDeleteRecord = useCallback((protocolo: string) => {
    setRecords((prev) => prev.filter((r) => r.payload.protocolo !== protocolo));
    setSelectedReceipt((current) =>
      current?.payload.protocolo === protocolo ? null : current
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1917]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="no-print md:sticky md:top-0 z-40 bg-[#FAF8F4]/95 backdrop-blur-sm border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <a
            href="#termo"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('termo');
            }}
            className="text-lg font-serif font-semibold tracking-tight text-stone-900 whitespace-nowrap shrink-0"
          >
            Associação Vidapontocom
          </a>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            <button
              type="button"
              onClick={() => scrollToSection('termo')}
              className={`hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'termo' ? 'text-stone-900 underline underline-offset-4 decoration-stone-400' : ''
              }`}
            >
              O Termo
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('formulario')}
              className="hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Preencher
            </button>
            <button
              type="button"
              onClick={() => setActiveView('comprovantes')}
              className={`hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                activeView === 'comprovantes'
                  ? 'text-stone-900 underline underline-offset-4 decoration-[#14532D]'
                  : ''
              }`}
            >
              Comprovantes{records.length > 0 ? ` (${records.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('integracao')}
              className={`hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'integracao'
                  ? 'text-stone-900 underline underline-offset-4 decoration-[#14532D]'
                  : ''
              }`}
            >
              Integração
            </button>
          </nav>

          {/* Zone 3: Single primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('formulario')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#14532D]/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Assinar Termo
            </button>
          </div>
        </div>

        {/* Compact mobile navigation row */}
        <div className="md:hidden border-t border-stone-200 px-4 py-2 flex items-center justify-between gap-3 overflow-x-auto text-xs font-medium text-stone-600">
          <button
            type="button"
            onClick={() => scrollToSection('termo')}
            className={`whitespace-nowrap shrink-0 py-1 ${activeView === 'termo' ? 'text-stone-900 font-semibold' : ''}`}
          >
            O Termo
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('formulario')}
            className="whitespace-nowrap shrink-0 py-1"
          >
            Preencher
          </button>
          <button
            type="button"
            onClick={() => setActiveView('comprovantes')}
            className={`whitespace-nowrap shrink-0 py-1 tabular-nums ${
              activeView === 'comprovantes' ? 'text-stone-900 font-semibold' : ''
            }`}
          >
            Comprovantes{records.length > 0 ? ` (${records.length})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('integracao')}
            className={`whitespace-nowrap shrink-0 py-1 ${
              activeView === 'integracao' ? 'text-stone-900 font-semibold' : ''
            }`}
          >
            Integração
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {activeView === 'termo' && (
          <div className="space-y-12">
            <TermoLegalText />
            <TermoForm
              hasActiveDestination={hasActiveDestination}
              onSubmitPayload={handleSubmitPayload}
              onNavigateIntegration={() => setActiveView('integracao')}
            />
          </div>
        )}

        {activeView === 'comprovantes' && (
          <ComprovantesView
            records={records}
            hasActiveDestination={hasActiveDestination}
            destinationDescription={destinationDescription}
            hasGoogleSession={Boolean(googleUser && hasGoogleToken)}
            isSigningIn={isSigningIn}
            onGoogleSignIn={handleGoogleSignIn}
            onNavigateIntegration={() => setActiveView('integracao')}
            onSelectRecord={setSelectedReceipt}
            onRetrySync={handleRetrySync}
            onRetryAllPending={handleRetryAllPending}
            onDeleteRecord={handleDeleteRecord}
            onNavigateForm={() => scrollToSection('formulario')}
            retryingProtocol={retryingProtocol}
            isBatchSyncing={isBatchSyncing}
          />
        )}

        {activeView === 'integracao' && (
          <IntegracaoView
            endpointUrl={endpointUrl}
            onSaveEndpoint={handleSaveEndpoint}
            googleUser={googleUser}
            hasGoogleToken={hasGoogleToken}
            isSigningIn={isSigningIn}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            workspaceConfig={workspaceConfig}
            onProvisionWorkspace={handleProvisionWorkspace}
            isProvisioning={isProvisioning}
            workspaceFeedback={workspaceFeedback}
          />
        )}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="no-print border-t border-stone-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div>Associação Vidapontocom · Campanha Natal Feliz 2026</div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveView('comprovantes')}
              className="hover:text-stone-900 transition-colors cursor-pointer"
            >
              Comprovantes locais
            </button>
            <button
              type="button"
              onClick={() => setActiveView('integracao')}
              className="hover:text-stone-900 transition-colors cursor-pointer"
            >
              Conectar Google Drive / Planilha
            </button>
          </div>
        </div>
      </footer>

      {/* Official Receipt Modal */}
      {selectedReceipt && (
        <ReceiptModal
          record={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
          onRetrySync={handleRetrySync}
          isRetrying={retryingProtocol === selectedReceipt.payload.protocolo}
        />
      )}
    </div>
  );
}
