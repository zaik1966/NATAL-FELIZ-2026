import { TermoPayload } from '../types/termo';
import { SHEET_COLUMNS } from './appsScriptClient';

const DRIVE_CONFIG_KEY = 'nf26_google_workspace_config';

export interface WorkspaceTargetConfig {
  folderId: string;
  folderName: string;
  folderUrl: string;
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
}

export function loadWorkspaceConfig(): WorkspaceTargetConfig | null {
  try {
    const raw = localStorage.getItem(DRIVE_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.spreadsheetId) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveWorkspaceConfig(config: WorkspaceTargetConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(DRIVE_CONFIG_KEY);
    } else {
      localStorage.setItem(DRIVE_CONFIG_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage errors
  }
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function parseGoogleError(res: Response): Promise<string> {
  try {
    const json = await res.json();
    const msg = json?.error?.message;
    if (res.status === 401) {
      return 'Sessão Google expirada. Clique em "Entrar com o Google" novamente para renovar a permissão.';
    }
    if (res.status === 403) {
      return msg || 'Sem permissão para acessar este recurso no Google Drive/Sheets.';
    }
    return msg || `Erro HTTP ${res.status} na API Google.`;
  } catch {
    return `Erro HTTP ${res.status} na API Google.`;
  }
}

export async function ensureSignaturesFolder(
  accessToken: string,
  folderName = 'Natal Feliz 2026 — Assinaturas'
): Promise<{ id: string; name: string; webViewLink: string }> {
  const query = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${folderName}' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,webViewLink)&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!searchRes.ok) {
    throw new Error(await parseGoogleError(searchRes));
  }

  const searchData = await searchRes.json();
  if (Array.isArray(searchData.files) && searchData.files.length > 0) {
    const existing = searchData.files[0];
    return {
      id: existing.id,
      name: existing.name,
      webViewLink: existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
    };
  }

  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );

  if (!createRes.ok) {
    throw new Error(await parseGoogleError(createRes));
  }

  const created = await createRes.json();
  return {
    id: created.id,
    name: created.name,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
}

export async function ensureTermosSpreadsheet(
  accessToken: string,
  preferredSpreadsheetId?: string
): Promise<{ id: string; title: string; url: string }> {
  const targetTitle = 'Natal Feliz 2026 — Termos Assinados';
  const sheetTabName = 'Termos 2026';

  let spreadsheetId = preferredSpreadsheetId?.trim() || '';
  let resolvedTitle = targetTitle;
  let resolvedUrl = '';
  let existingSheets: Array<{ properties?: { sheetId?: number; title?: string } }> = [];

  if (!spreadsheetId) {
    const query = encodeURIComponent(
      `mimeType='application/vnd.google-apps.spreadsheet' and name='${targetTitle}' and trashed=false`
    );
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,webViewLink)&pageSize=5`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!searchRes.ok) {
      throw new Error(await parseGoogleError(searchRes));
    }
    const searchData = await searchRes.json();
    if (Array.isArray(searchData.files) && searchData.files.length > 0) {
      spreadsheetId = searchData.files[0].id;
      resolvedTitle = searchData.files[0].name;
      resolvedUrl =
        searchData.files[0].webViewLink ||
        `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
    }
  }

  if (spreadsheetId) {
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!metaRes.ok) {
      throw new Error(await parseGoogleError(metaRes));
    }
    const meta = await metaRes.json();
    resolvedTitle = meta?.properties?.title || resolvedTitle;
    resolvedUrl =
      meta?.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
    existingSheets = Array.isArray(meta?.sheets) ? meta.sheets : [];

    const hasTab = existingSheets.some((s) => s.properties?.title === sheetTabName);
    if (!hasTab) {
      const addRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [
              {
                addSheet: {
                  properties: {
                    title: sheetTabName,
                    gridProperties: { frozenRowCount: 1 },
                  },
                },
              },
            ],
          }),
        }
      );
      if (!addRes.ok) {
        throw new Error(await parseGoogleError(addRes));
      }
    }

    // Ensure header row exists in A1:Y1
    const headerCheckRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(`${sheetTabName}!A1:A1`)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (headerCheckRes.ok) {
      const headerData = await headerCheckRes.json();
      const firstCell = headerData?.values?.[0]?.[0];
      if (!firstCell) {
        await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            spreadsheetId
          )}/values/${encodeURIComponent(`${sheetTabName}!A1`)}?valueInputOption=RAW`,
          {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              values: [[...SHEET_COLUMNS]],
            }),
          }
        );
      }
    }

    return { id: spreadsheetId, title: resolvedTitle, url: resolvedUrl };
  }

  // Create new spreadsheet with "Termos 2026" sheet and bold frozen header
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: targetTitle, locale: 'pt_BR' },
      sheets: [
        {
          properties: {
            sheetId: 0,
            title: sheetTabName,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    throw new Error(await parseGoogleError(createRes));
  }

  const created = await createRes.json();
  spreadsheetId = created.spreadsheetId;
  resolvedUrl =
    created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  // Write header row and apply bold style
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${sheetTabName}!A1`)}?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [[...SHEET_COLUMNS]],
      }),
    }
  );

  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: { sheetId: 0, startRowIndex: 0, endRowIndex: 1 },
              cell: { userEnteredFormat: { textFormat: { bold: true } } },
              fields: 'userEnteredFormat.textFormat.bold',
            },
          },
        ],
      }),
    }
  );

  return { id: spreadsheetId, title: targetTitle, url: resolvedUrl };
}

export async function provisionWorkspaceTargets(
  accessToken: string,
  preferredSpreadsheetId?: string
): Promise<WorkspaceTargetConfig> {
  const folder = await ensureSignaturesFolder(accessToken);
  const sheet = await ensureTermosSpreadsheet(accessToken, preferredSpreadsheetId);
  const config: WorkspaceTargetConfig = {
    folderId: folder.id,
    folderName: folder.name,
    folderUrl: folder.webViewLink,
    spreadsheetId: sheet.id,
    spreadsheetTitle: sheet.title,
    spreadsheetUrl: sheet.url,
  };
  saveWorkspaceConfig(config);
  return config;
}

export async function uploadSignaturePngToDrive(
  accessToken: string,
  folderId: string,
  protocolo: string,
  signatureDataUrl: string
): Promise<string> {
  if (!signatureDataUrl) return '';
  const metadata = {
    name: `assinatura-${protocolo}.png`,
    mimeType: 'image/png',
    parents: folderId ? [folderId] : undefined,
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', dataUrlToBlob(signatureDataUrl));

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (!res.ok) {
    throw new Error(await parseGoogleError(res));
  }

  const data = await res.json();
  return data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`;
}

export async function syncTermoViaGoogleWorkspace(
  accessToken: string,
  targetConfig: WorkspaceTargetConfig,
  payload: TermoPayload
): Promise<{ ok: boolean; status: 'synced' | 'error'; message: string }> {
  try {
    const signatureLink = payload.assinaturaDesenhada
      ? await uploadSignaturePngToDrive(
          accessToken,
          targetConfig.folderId,
          payload.protocolo,
          payload.assinaturaDesenhada
        )
      : '';

    const dev = payload.dispositivo;
    const rowValues = [
      new Date().toLocaleString('pt-BR'),
      payload.protocolo,
      payload.dataHoraLocal,
      payload.responsavel,
      payload.documento,
      payload.cpf,
      payload.endereco,
      payload.telefone,
      payload.email,
      payload.crianca,
      payload.nascimento,
      payload.parentesco,
      payload.tamanho,
      payload.preferencia,
      payload.cessaoImagem,
      payload.declaracoesAceitas,
      payload.assinaturaDigitada,
      signatureLink,
      dev.id,
      dev.tipo,
      dev.sistema,
      dev.navegador,
      dev.tela,
      dev.fusoHorario,
      dev.userAgent,
    ];

    const range = encodeURIComponent('Termos 2026!A1');
    const appendRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        targetConfig.spreadsheetId
      )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [rowValues],
        }),
      }
    );

    if (!appendRes.ok) {
      throw new Error(await parseGoogleError(appendRes));
    }

    return {
      ok: true,
      status: 'synced',
      message: `Enviado diretamente ao seu Google Drive e Planilha (${payload.protocolo}).`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Erro ao enviar diretamente para o Google Drive/Planilha.',
    };
  }
}
