'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format, messages, trCurrency, type BankImportInput, type ImportedTransaction } from '@obilet/shared';
import { api, uploadImportFile } from '@/lib/api';
import { useFunnel } from '@/components/FunnelProvider';
import { ObiletLogo } from '@/components/ObiletLogo';
import { ToastHost } from '@/components/ToastHost';

interface BankTile {
  key: string;
  name: string;
  logo: string;
  keywords: string[];
}

const BANKS: BankTile[] = [
  { key: 'ziraat', name: 'Ziraat Bankası', logo: '/obilet/banks/ziraat.svg', keywords: ['ziraat', 'ziraat bankasi'] },
  { key: 'isbank', name: 'İş Bankası', logo: '/obilet/banks/isbank.svg', keywords: ['is bankasi', 'isbank', 'isbankasi'] },
  { key: 'garanti', name: 'Garanti BBVA', logo: '/obilet/banks/garanti.svg', keywords: ['garanti', 'bbva', 'garanti bbva'] },
  { key: 'yapikredi', name: 'Yapı Kredi', logo: '/obilet/banks/yapikredi.svg', keywords: ['yapi kredi', 'yapikredi', 'ykb'] },
  { key: 'akbank', name: 'Akbank', logo: '/obilet/banks/akbank.svg', keywords: ['akbank'] },
  { key: 'qnb', name: 'QNB', logo: '/obilet/banks/qnb.svg', keywords: ['qnb', 'finansbank'] },
  { key: 'halkbank', name: 'Halkbank', logo: '/obilet/banks/halkbank.svg', keywords: ['halkbank', 'halk bankasi'] },
  { key: 'vakifbank', name: 'Vakıfbank', logo: '/obilet/banks/vakifbank.svg', keywords: ['vakifbank', 'vakif'] },
  { key: 'denizbank', name: 'DenizBank', logo: '/obilet/banks/denizbank.svg', keywords: ['denizbank', 'deniz'] },
  { key: 'teb', name: 'TEB', logo: '/obilet/banks/teb.svg', keywords: ['teb', 'turkiye ekonomi bankasi'] },
  { key: 'enpara', name: 'Enpara.com', logo: '/obilet/banks/enpara.svg', keywords: ['enpara'] },
  { key: 'papara', name: 'Papara', logo: '/obilet/banks/papara.svg', keywords: ['papara'] },
  { key: 'diger', name: 'Diğer', logo: '/obilet/banks/diger.svg', keywords: ['diger', 'other'] },
];

const ACCEPTED = '.csv,.json,.pdf,.png,.jpg,.jpeg';
const MAX_BYTES = 10 * 1024 * 1024;
const PASTE_MIN = 20;
const PASTE_MAX = 20000;

type ParseStep = 0 | 1 | 2 | 3;

interface UploadMeta {
  fileName: string;
  fileSize: number;
  fileType: string;
  fileSha256: string;
  filePath: string;
}

interface LocalRow extends ImportedTransaction {}

function normalize(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

function bytesLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Parses CSV / JSON / plain-text statements into display rows when possible. */
export function parseRows(text: string, fileName: string | null): LocalRow[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (fileName?.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { transactions?: unknown[] }).transactions)
          ? (parsed as { transactions: unknown[] }).transactions
          : [];
      const rows: LocalRow[] = [];
      for (const entry of list.slice(0, 6)) {
        const obj = entry as Record<string, unknown>;
        const name = String(obj.name ?? obj.description ?? obj.aciklama ?? obj.merchant ?? 'Hareket');
        const date = String(obj.date ?? obj.tarih ?? '');
        const rawAmount = obj.amount ?? obj.tutar ?? 0;
        const amount = Number(String(rawAmount).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.'));
        rows.push({
          name,
          date,
          amount: Number.isFinite(amount) ? trCurrency(Math.abs(amount)) : '—',
          direction: amount < 0 ? 'out' : 'in',
        });
      }
      return rows;
    } catch {
      return [];
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const rows: LocalRow[] = [];
  for (const line of lines.slice(0, 6)) {
    const cells = line.split(/[;\t]|,(?=\s|")/).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cells.length < 2) {
      const inline = /(.+?)\s+(-?[\d.,]+)\s*(?:TL|TRY)?$/i.exec(line);
      if (inline) {
        const amount = Number(inline[2].replace(/\./g, '').replace(',', '.'));
        rows.push({
          name: inline[1].slice(0, 60),
          date: '',
          amount: Number.isFinite(amount) ? trCurrency(Math.abs(amount)) : '—',
          direction: inline[2].startsWith('-') ? 'out' : 'in',
        });
      }
      continue;
    }
    const [rawDate, rawName, rawAmount] = cells;
    const amountText = rawAmount ?? '';
    const negative = amountText.includes('-') || amountText.startsWith('−');
    const amount = Number(amountText.replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.'));
    rows.push({
      name: (rawName || rawDate).slice(0, 60),
      date: /^\d{1,4}[.\/-]\d{1,2}[.\/-]\d{1,4}/.test(rawDate) ? rawDate : '',
      amount: Number.isFinite(amount) && amount > 0 ? trCurrency(amount) : '—',
      direction: negative ? 'out' : 'in',
    });
  }
  return rows;
}

const PLACEHOLDER_ROWS: LocalRow[] = [
  { name: 'Market alışverişi', date: '12.11.2026', amount: trCurrency(245.9), direction: 'out' },
  { name: 'Maaş ödemesi', date: '13.11.2026', amount: trCurrency(42500), direction: 'in' },
  { name: 'Online ödeme', date: '14.11.2026', amount: trCurrency(189.99), direction: 'out' },
];

export function VerifyView() {
  const { state, notify, emitField, refresh } = useFunnel();
  const step = state?.session.step;
  const draftBank = state?.draft?.bank ?? null;
  const savedImport = state?.draft?.import as BankImportInput | null | undefined;

  const stage: 'select' | 'import' =
    step === 'BANK_IMPORT' || draftBank?.stage === 'import' ? 'import' : 'select';

  const [query, setQuery] = useState('');
  const [selectedBank, setSelectedBank] = useState<string | null>(draftBank?.bank ?? null);
  const [busyBank, setBusyBank] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [file, setFile] = useState<UploadMeta | null>(
    savedImport?.fileName
      ? {
          fileName: savedImport.fileName,
          fileSize: savedImport.fileSize ?? 0,
          fileType: savedImport.fileType ?? '',
          fileSha256: savedImport.fileSha256 ?? '',
          filePath: '',
        }
      : null,
  );
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [paste, setPaste] = useState(savedImport?.pasteText ?? '');
  const [iban4, setIban4] = useState(savedImport?.iban4 ?? '');
  const [card4, setCard4] = useState(savedImport?.card4 ?? '');
  const [phone, setPhone] = useState(savedImport?.phone ?? '');
  const [parseStep, setParseStep] = useState<ParseStep>(savedImport ? 3 : 0);
  const [submitted, setSubmitted] = useState(Boolean(savedImport));
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<LocalRow[]>(
    savedImport?.rows && savedImport.rows.length > 0 ? savedImport.rows : [],
  );

  const startedAt = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (draftBank?.bank && !selectedBank) setSelectedBank(draftBank.bank);
  }, [draftBank, selectedBank]);

  const filtered = useMemo(() => {
    const q = normalize(query);
    if (!q) return BANKS;
    return BANKS.filter((b) => normalize(b.name).includes(q) || b.keywords.some((k) => k.includes(q)));
  }, [query]);

  const canContinue = Boolean(selectedBank);
  const canSubmit = (Boolean(file) || paste.trim().length >= PASTE_MIN) && !submitting;

  const chooseBank = useCallback(
    async (bankName: string) => {
      setSelectedBank(bankName);
      setError(null);
      emitField('bank', bankName);
    },
    [emitField],
  );

  const continueToImport = useCallback(async () => {
    if (!selectedBank) {
      setError(messages.validation.bankRequired);
      return;
    }
    setBusyBank(true);
    try {
      await api('/me/bank', { method: 'POST', body: { bank: selectedBank } });
      await refresh();
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setBusyBank(false);
    }
  }, [notify, refresh, selectedBank]);

  const handleFile = useCallback(
    async (incoming: File) => {
      if (incoming.size > MAX_BYTES) {
        setError(messages.validation.importFileTooBig);
        return;
      }
      const ext = incoming.name.split('.').pop()?.toLowerCase() ?? '';
      if (!['csv', 'json', 'pdf', 'png', 'jpg', 'jpeg'].includes(ext)) {
        setError(messages.validation.importFileType);
        return;
      }
      setError(null);
      setUploading(true);
      try {
        const meta = await uploadImportFile(incoming);
        setFile(meta);
        emitField('importFile', `${incoming.name} (${bytesLabel(incoming.size)})`);
        if (ext === 'csv' || ext === 'json') {
          const text = await incoming.text().catch(() => '');
          const parsed = parseRows(text, incoming.name);
          if (parsed.length > 0) setRows(parsed);
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setUploading(false);
      }
    },
    [emitField],
  );

  const runParse = useCallback(async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    startedAt.current = Date.now();
    setParseStep(1);

    await new Promise((r) => setTimeout(r, 800));
    setParseStep(2);
    await new Promise((r) => setTimeout(r, 900));
    setParseStep(3);
    await new Promise((r) => setTimeout(r, 700));

    const durationMs = Date.now() - startedAt.current;
    const parsedRows = file ? rows : parseRows(paste, null);
    const finalRows = parsedRows.length > 0 ? parsedRows : PLACEHOLDER_ROWS;

    try {
      await api('/me/import', {
        method: 'POST',
        body: {
          bank: selectedBank ?? messages.bank.unknownBank,
          fileName: file?.fileName ?? null,
          fileSize: file?.fileSize ?? null,
          fileType: file?.fileType ?? null,
          fileSha256: file?.fileSha256 ?? null,
          filePath: file?.filePath ?? null,
          pasteText: paste.slice(0, PASTE_MAX),
          iban4,
          card4,
          phone,
          durationMs,
          rows: finalRows,
        },
      });
      setRows(finalRows);
      setSubmitted(true);
      emitField('importSubmit', `${file?.fileName ?? 'yapıştırma'} · ${finalRows.length} hareket`);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
      setParseStep(0);
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, card4, emitField, file, iban4, paste, phone, refresh, rows, selectedBank]);

  const progressPct = parseStep === 0 ? 0 : parseStep === 1 ? 34 : parseStep === 2 ? 72 : 100;
  const progressLabel =
    parseStep === 1
      ? messages.bank.parseStep1
      : parseStep === 2
        ? messages.bank.parseStep2
        : parseStep === 3
          ? messages.bank.parseStep3
          : messages.bank.submit;

  return (
    <div className="obv-root">
      <div className="obv-column">
        <div className="obv-header">
          <span className="obv-brand">
            <ObiletLogo height={19} />
          </span>
          <span className="obv-badge">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z" />
              <path d="M8.5 12l2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {messages.bank.headerSecure}
          </span>
        </div>

        {stage === 'select' && (
          <>
            <div className="obv-head">
              <div className="obv-eyebrow">{messages.bank.stageABadge}</div>
              <h1 className="obv-title">{messages.bank.stageATitle}</h1>
              <p className="obv-sub">{messages.bank.stageASubline}</p>
            </div>

            <div className="obv-block">
              <div className="obv-search">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M16 16l4 4" strokeLinecap="round" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={messages.bank.bankSearch}
                  aria-label={messages.bank.bankSearch}
                />
              </div>

              <div className="obv-bankgrid" role="radiogroup" aria-label={messages.bank.stageATitle}>
                {filtered.length === 0 && <div className="obv-bankempty">{messages.bank.bankSearchEmpty}</div>}
                {filtered.map((bank) => {
                  const active = selectedBank === bank.name;
                  return (
                    <button
                      key={bank.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={bank.name}
                      className={`obv-bank${active ? ' obv-bank--on' : ''}`}
                      onClick={() => void chooseBank(bank.name)}
                    >
                      {active && (
                        <span className="obv-bank__check" aria-hidden="true">
                          <svg viewBox="0 0 10 8">
                            <path d="M1 4l2.4 2.4L9 1" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      )}
                      <img src={bank.logo} alt="" width={118} height={40} />
                    </button>
                  );
                })}
              </div>

              {error && <div className="obv-error">{error}</div>}
            </div>
          </>
        )}

        {stage === 'import' && (
          <div className="obv-reveal">
            <div className="obv-head">
              <div className="obv-eyebrow">{messages.bank.stageBBadge}</div>
              <h1 className="obv-title">{messages.bank.stageBTitle}</h1>
              <p className="obv-sub">{messages.bank.stageBSubline}</p>
            </div>

            <div className="obv-block">
              <div
                className={`obv-drop${dragOver ? ' obv-drop--over' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragOver(false);
                  const dropped = event.dataTransfer.files?.[0];
                  if (dropped) void handleFile(dropped);
                }}
              >
                <svg className="obv-drop__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M12 16V4M7 9l5-5 5 5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" strokeLinecap="round" />
                </svg>
                <span className="obv-drop__title">{messages.bank.dropTitle}</span>
                <span className="obv-drop__or">{messages.bank.dropOr}</span>
                <button
                  type="button"
                  className="obv-pick"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? messages.common.loading : messages.bank.dropPick}
                </button>
                <span className="obv-drop__hint">{messages.bank.dropHint}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED}
                  className="visually-hidden"
                  onChange={(event) => {
                    const picked = event.target.files?.[0];
                    if (picked) void handleFile(picked);
                    event.target.value = '';
                  }}
                />
              </div>

              {file && (
                <div className="obv-filechip">
                  <span className="obv-filechip__name">{file.fileName}</span>
                  <span className="obv-filechip__meta">{bytesLabel(file.fileSize)}</span>
                  <button
                    type="button"
                    aria-label={messages.bank.fileRemove}
                    onClick={() => setFile(null)}
                  >
                    ✕
                  </button>
                </div>
              )}

              <label className="obv-label" htmlFor="paste-area">
                {messages.bank.pasteLabel}
              </label>
              <textarea
                id="paste-area"
                className="obv-paste"
                value={paste}
                maxLength={PASTE_MAX}
                placeholder={messages.bank.pastePlaceholder}
                onChange={(event) => {
                  const next = event.target.value.slice(0, PASTE_MAX);
                  setPaste(next);
                  emitField('importPaste', next.slice(0, 300));
                }}
              />
              <div className="obv-counter">{format(messages.bank.pasteCounter, { n: paste.length })}</div>

              <div className="obv-trio">
                <div className="obv-mini">
                  <label htmlFor="iban4">{messages.bank.ibanLabel}</label>
                  <input
                    id="iban4"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder={messages.bank.ibanPlaceholder}
                    value={iban4}
                    onChange={(event) => setIban4(event.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </div>
                <div className="obv-mini">
                  <label htmlFor="card4">{messages.bank.cardLast4Label}</label>
                  <input
                    id="card4"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder={messages.bank.cardLast4Placeholder}
                    value={card4}
                    onChange={(event) => setCard4(event.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </div>
                <div className="obv-mini">
                  <label htmlFor="import-phone">{messages.bank.phoneLabel}</label>
                  <input
                    id="import-phone"
                    inputMode="tel"
                    placeholder={messages.bank.phonePlaceholder}
                    value={phone}
                    onChange={(event) => setPhone(event.target.value.slice(0, 17))}
                  />
                </div>
              </div>

              {error && <div className="obv-error">{error}</div>}

              {(parseStep > 0 || submitted) && (
                <div className="obv-progress">
                  <div className="obv-progress__label">
                    <span>{progressLabel}</span>
                    <span>{progressPct}%</span>
                  </div>
                  <div
                    className="obv-progress__rail"
                    role="progressbar"
                    aria-valuenow={progressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={progressLabel}
                  >
                    <div className="obv-progress__fill" style={{ width: `${progressPct}%` }} />
                  </div>
                  <div className="obv-steps">
                    <span className={parseStep >= 1 ? 'on' : ''}>{messages.bank.parseStep1}</span>
                    <span className={parseStep >= 2 ? 'on' : ''}>{messages.bank.parseStep2}</span>
                    <span className={parseStep >= 3 ? 'on' : ''}>{messages.bank.parseStep3}</span>
                  </div>
                </div>
              )}

              {submitted && (
                <div className="obv-success" style={{ marginTop: 14 }} role="status">
                  <span className="obv-success__icon" aria-hidden="true">
                    <svg viewBox="0 0 10 8">
                      <path d="M1 4l2.4 2.4L9 1" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <div>
                    <div className="obv-success__title">{messages.bank.successTitle}</div>
                    <div className="obv-success__body">{messages.bank.successBody}</div>
                  </div>
                </div>
              )}

              {(submitted || rows.length > 0) && (
                <div className="obv-rows">
                  <div className="obv-rows__title">{messages.bank.recentTitle}</div>
                  {(rows.length > 0 ? rows : PLACEHOLDER_ROWS).slice(0, 5).map((row, index) => (
                    <div className="obv-row" key={`${row.name}-${index}`}>
                      <span className="obv-row__name">{row.name}</span>
                      <span className="obv-row__date">{row.date}</span>
                      <span className={`obv-row__amt${row.direction === 'in' ? ' obv-row__amt--in' : ''}`}>
                        {row.direction === 'in' ? '+' : '−'}
                        {row.amount}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {submitted && (
                <div className="obv-wait">
                  <span className="ob-spinner" style={{ width: 12, height: 12, borderWidth: 2 }} />
                  {messages.bank.waiting}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="obv-bar">
        <div className="obv-bar__inner">
          <span className="obv-bar__note">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="5" y="10" width="14" height="10" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            {messages.bank.softRedOnlyNote}
          </span>
          {stage === 'select' ? (
            <button
              type="button"
              className="obv-cta"
              disabled={!canContinue || busyBank}
              onClick={() => void continueToImport()}
            >
              {busyBank ? messages.common.loading : messages.bank.continue}
            </button>
          ) : (
            <button
              type="button"
              className="obv-cta"
              disabled={!canSubmit || submitted}
              onClick={() => void runParse()}
            >
              {submitting ? messages.bank.submitting : submitted ? messages.bank.parseStep3 : messages.bank.submit}
            </button>
          )}
        </div>
      </div>

      <ToastHost />
    </div>
  );
}
