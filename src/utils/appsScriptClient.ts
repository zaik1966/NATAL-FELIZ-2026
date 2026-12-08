import { TermoPayload, TermoRecord } from '../types/termo';

const ENDPOINT_STORAGE_KEY = 'nf26_apps_script_endpoint';
const RECORDS_STORAGE_KEY = 'nf26_signed_records';

// Se desejar fixar a URL do seu Web App (/exec) diretamente no código para todos os dispositivos,
// substitua a string vazia abaixo pela URL terminada em /exec gerada no Google Apps Script.
export const DEFAULT_APPS_SCRIPT_ENDPOINT = '';

export const SHEET_COLUMNS = [
  'Recebido em',
  'Protocolo',
  'Data/hora do aceite',
  'Responsável legal',
  'Documento',
  'CPF',
  'Endereço',
  'Telefone',
  'E-mail',
  'Criança',
  'Nascimento',
  'Parentesco',
  'Tamanho',
  'Preferência',
  'Cessão de imagem',
  'Declarações',
  'Assinatura digitada',
  'Link da assinatura',
  'Aparelho',
  'Tipo',
  'Sistema',
  'Navegador',
  'Tela',
  'Fuso horário',
  'User agent',
] as const;

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (parsed.hostname.includes('script.google.com') || parsed.hostname.includes('script.googleusercontent.com') || trimmed.endsWith('/exec'))
    );
  } catch {
    return false;
  }
}

export function getConfiguredEndpoint(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramEndpoint = params.get('endpoint');
    if (paramEndpoint && isValidAppsScriptUrl(paramEndpoint)) {
      localStorage.setItem(ENDPOINT_STORAGE_KEY, paramEndpoint.trim());
      return paramEndpoint.trim();
    }
    const stored = localStorage.getItem(ENDPOINT_STORAGE_KEY);
    if (stored) return stored.trim();
  } catch {
    // Ignore storage/URL errors
  }
  return DEFAULT_APPS_SCRIPT_ENDPOINT;
}

export function saveConfiguredEndpoint(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.removeItem(ENDPOINT_STORAGE_KEY);
    } else {
      localStorage.setItem(ENDPOINT_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}

export function buildShareableLink(endpoint: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  if (!endpoint.trim()) return base;
  return `${base}?endpoint=${encodeURIComponent(endpoint.trim())}`;
}

export function loadSavedRecords(): TermoRecord[] {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAllRecords(records: TermoRecord[]): void {
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Handle storage quota gracefully by dropping oldest drawn signatures if needed
    try {
      const trimmed = records.slice(0, 30);
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore if storage is disabled
    }
  }
}

export async function submitTermoToAppsScript(
  endpoint: string,
  payload: TermoPayload
): Promise<{ ok: boolean; status: 'synced' | 'error'; message: string }> {
  const cleanEndpoint = endpoint.trim();
  if (!cleanEndpoint) {
    return {
      ok: false,
      status: 'error',
      message: 'Nenhum endpoint (/exec) configurado. O termo foi salvo neste aparelho e pode ser reenviado depois.',
    };
  }

  try {
    // Apps Script Web Apps accept text/plain without triggering an unsupported CORS OPTIONS preflight,
    // while still populating e.postData.contents identically for JSON.parse(e.postData.contents).
    const response = await fetch(cleanEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 'error',
        message: `O servidor retornou HTTP ${response.status}. Verifique a implantação do Apps Script.`,
      };
    }

    const text = await response.text();
    try {
      const data = JSON.parse(text);
      if (data && data.ok === true) {
        return {
          ok: true,
          status: 'synced',
          message: `Registrado na planilha com o protocolo ${data.protocolo || payload.protocolo}.`,
        };
      }
      return {
        ok: false,
        status: 'error',
        message: data?.erro ? `Erro no Apps Script: ${data.erro}` : 'Resposta inesperada do servidor.',
      };
    } catch {
      // If HTML login page was returned, deployment permission isn't set to "Anyone"
      if (text.includes('accounts.google.com') || text.includes('<!DOCTYPE html>')) {
        return {
          ok: false,
          status: 'error',
          message:
            'O Apps Script exigiu login Google. Em "Implantar > Gerenciar implantações", defina "Quem pode acessar" como "Qualquer pessoa".',
        };
      }
      return {
        ok: true,
        status: 'synced',
        message: 'Enviado ao endpoint configurado.',
      };
    }
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      message:
        err instanceof Error
          ? `Falha de rede ao enviar (${err.message}). O termo permanece salvo localmente para reenvio.`
          : 'Falha de rede ao enviar para a planilha.',
    };
  }
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  if (/[";,\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsToCsv(records: TermoRecord[]): void {
  const rows = [
    SHEET_COLUMNS.join(','),
    ...records.map((rec) => {
      const d = rec.payload;
      const dev = d.dispositivo;
      const cells = [
        rec.createdAtIso,
        d.protocolo,
        d.dataHoraLocal,
        d.responsavel,
        d.documento,
        d.cpf,
        d.endereco,
        d.telefone,
        d.email,
        d.crianca,
        d.nascimento,
        d.parentesco,
        d.tamanho,
        d.preferencia,
        d.cessaoImagem,
        d.declaracoesAceitas,
        d.assinaturaDigitada,
        d.assinaturaDesenhada ? 'PNG anexado localmente' : '',
        dev.id,
        dev.tipo,
        dev.sistema,
        dev.navegador,
        dev.tela,
        dev.fusoHorario,
        dev.userAgent,
      ];
      return cells.map(escapeCsvCell).join(',');
    }),
  ];

  const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `natal-feliz-2026-termos-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const APPS_SCRIPT_CODE = `/**
 * Natal Feliz 2026 — recebedor dos termos assinados
 * Associação Vidapontocom
 */

const PLANILHA_ID = "COLE_AQUI_O_ID_DA_PLANILHA";
const PASTA_ID    = "COLE_AQUI_O_ID_DA_PASTA";

const COLUNAS = [
  "Recebido em", "Protocolo", "Data/hora do aceite", "Responsável legal", "Documento",
  "CPF", "Endereço", "Telefone", "E-mail", "Criança", "Nascimento", "Parentesco",
  "Tamanho", "Preferência", "Cessão de imagem", "Declarações", "Assinatura digitada",
  "Link da assinatura", "Aparelho", "Tipo", "Sistema", "Navegador", "Tela",
  "Fuso horário", "User agent"
];

function doPost(e) {
  const trava = LockService.getScriptLock();
  trava.waitLock(30000);
  try {
    const d = JSON.parse(e.postData.contents);
    const aba = planilha_();

    let linkAssinatura = "";
    if (d.assinaturaDesenhada && PASTA_ID.indexOf("COLE") !== 0) {
      const base64 = d.assinaturaDesenhada.split(",")[1];
      const blob = Utilities.newBlob(Utilities.base64Decode(base64), "image/png",
                     "assinatura-" + d.protocolo + ".png");
      linkAssinatura = DriveApp.getFolderById(PASTA_ID).createFile(blob).getUrl();
    }

    const dev = d.dispositivo || {};
    aba.appendRow([
      new Date(), d.protocolo, d.dataHoraLocal, d.responsavel, d.documento,
      d.cpf, d.endereco, d.telefone, d.email, d.crianca, d.nascimento, d.parentesco,
      d.tamanho, d.preferencia, d.cessaoImagem, d.declaracoesAceitas, d.assinaturaDigitada,
      linkAssinatura, dev.id, dev.tipo, dev.sistema, dev.navegador, dev.tela,
      dev.fusoHorario, dev.userAgent
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, protocolo: d.protocolo }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, erro: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    trava.releaseLock();
  }
}

function planilha_() {
  const ss = SpreadsheetApp.openById(PLANILHA_ID);
  let aba = ss.getSheetByName("Termos 2026");
  if (!aba) {
    aba = ss.insertSheet("Termos 2026");
    aba.appendRow(COLUNAS);
    aba.getRange(1, 1, 1, COLUNAS.length).setFontWeight("bold");
    aba.setFrozenRows(1);
  }
  return aba;
}

/** Opcional: além da planilha, cria um item no quadro do Monday.
 *  Para usar, preencha as três constantes abaixo e chame enviarAoMonday_(d) dentro do doPost. */
const MONDAY_TOKEN   = "";
const MONDAY_BOARD   = "";
const MONDAY_GRUPO   = "topics";

function enviarAoMonday_(d) {
  if (!MONDAY_TOKEN || !MONDAY_BOARD) return;
  const valores = {
    texto:   d.cpf,
    texto1:  d.telefone,
    texto2:  d.crianca,
    texto3:  d.protocolo,
    texto4:  d.cessaoImagem,
    texto5:  d.dataHoraLocal
  };
  const query = 'mutation ($b: ID!, $g: String!, $n: String!, $v: JSON!) {' +
    ' create_item (board_id: $b, group_id: $g, item_name: $n, column_values: $v) { id } }';
  UrlFetchApp.fetch("https://api.monday.com/v2", {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: MONDAY_TOKEN, "API-Version": "2024-10" },
    payload: JSON.stringify({
      query: query,
      variables: { b: MONDAY_BOARD, g: MONDAY_GRUPO, n: d.responsavel, v: JSON.stringify(valores) }
    }),
    muteHttpExceptions: true
  });
}`;
