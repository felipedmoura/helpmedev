import { useMemo, useState, type ReactNode } from 'react';

import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, TextArea } from '_ui';

import { parseFiscalXml, type FiscalWarning, type Party } from './fiscalXml';
import { CTE_SAMPLE, NFE_SAMPLE } from './fiscalXml.samples';
import { fiscalModels } from './payments';

const PAYMENT_CODES = new Set(['01', '02', '03', '04', '05', '15', '16', '17', '90', '99']);

const money = (value: number): string =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'BRL' }).format(value);
const quantity = (value: number): string =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(value);

function dateTime(value: string | undefined): string | undefined {
  const date = value ? new Date(value) : undefined;

  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    : value;
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="bg-paper-raised flex flex-col gap-3 rounded-lg p-4">
      <h2 className="text-ink-muted font-mono text-xs tracking-wide uppercase">{title}</h2>
      {children}
    </section>
  );
}

function Fields({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[minmax(0,11rem)_1fr]">
      {rows
        .filter(([, value]) => value !== undefined && value !== '')
        .map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function FiscalXmlViewer() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? NFE_SAMPLE);
  const result = useMemo(() => parseFiscalXml(input), [input]);

  const partyRows = (party: Party): [string, ReactNode][] => [
    [t('partyName'), party.name],
    [t('tradeName'), party.tradeName],
    [t('document'), party.document && <span className="font-mono">{party.document}</span>],
    [t('stateRegistration'), party.stateRegistration],
    [t('address'), party.address],
    [t('email'), party.email],
    [t('phone'), party.phone],
  ];
  const warning = (item: FiscalWarning): string =>
    item.code === 'keyMismatch'
      ? t(`warn_keyMismatch_${item.field}`)
      : item.code === 'totalMismatch'
        ? t('warn_totalMismatch', { items: money(item.items), declared: money(item.declared) })
        : t(`warn_${item.code}`);

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setInput(NFE_SAMPLE);
          }}
        >
          {t('nfeSample')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setInput(CTE_SAMPLE);
          }}
        >
          {t('cteSample')}
        </Button>
      </ToolToolbar>

      <ToolPane
        title={t('xml')}
        actions={
          <>
            <HistoryMenu value={input} onRestore={setInput} />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setInput('');
              }}
            >
              {t('clear')}
            </Button>
          </>
        }
      >
        <TextArea
          aria-label={t('xml')}
          value={input}
          onFileText={setInput}
          spellCheck={false}
          className="min-h-40 font-mono text-xs"
          onChange={(event) => {
            setInput(event.target.value);
          }}
        />
      </ToolPane>

      {!input.trim() ? null : !result.ok ? (
        <Alert tone="danger">{t(result.error === 'xml' ? 'invalidXml' : 'unknownDocument')}</Alert>
      ) : (
        (() => {
          const doc = result.document;
          const status = doc.protocol?.status;

          return (
            <div className="flex flex-col gap-4">
              <section aria-label={t('summary')} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">
                    {fiscalModels[doc.model] ?? doc.kind.toUpperCase()}{' '}
                    {t('numberSeries', { number: doc.number, series: doc.series })}
                  </h2>
                  {status && (
                    <Badge tone={status === 'authorized' ? 'ok' : 'danger'}>
                      {status === 'other' ? t('status_other', { code: doc.protocol?.code }) : t(`status_${status}`)}
                    </Badge>
                  )}
                  <Badge tone={doc.environment === 'production' ? 'neutral' : 'warn'}>
                    {t(`env_${doc.environment}`)}
                  </Badge>
                  {doc.operation && <Badge>{t(`operation_${doc.operation}`)}</Badge>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-ink-muted text-xs">{t('accessKey')}</span>
                  <code className="font-mono text-xs break-all">{doc.key.replace(/(.{4})/g, '$1 ').trim()}</code>
                  {doc.key && <CopyButton value={doc.key} />}
                </div>
              </section>

              {doc.warnings.length > 0 && (
                <div className="flex flex-col gap-2">
                  {doc.warnings.map((item) => (
                    <Alert
                      key={item.code + ('field' in item ? item.field : '')}
                      tone={item.code === 'homologation' ? 'warn' : 'danger'}
                    >
                      {warning(item)}
                    </Alert>
                  ))}
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-2">
                <Card title={t('general')}>
                  <Fields
                    rows={[
                      [t('nature'), doc.nature],
                      [t('issuedAt'), dateTime(doc.issuedAt)],
                      [t('route'), doc.route && `${doc.route.from} → ${doc.route.to}`],
                      [
                        t('protocolNumber'),
                        doc.protocol?.number && <span className="font-mono">{doc.protocol.number}</span>,
                      ],
                      [t('receivedAt'), dateTime(doc.protocol?.receivedAt)],
                      [t('reason'), doc.protocol?.reason],
                      [t('signature'), t(doc.signed ? 'signedNotVerified' : 'unsigned')],
                    ]}
                  />
                </Card>
                <Card title={t('totals')}>
                  <Fields
                    rows={doc.totals.map(([field, value]) => [
                      t(`total_${field}`),
                      <span
                        key={field}
                        className={field === 'vNF' || field === 'vTPrest' ? 'font-semibold' : undefined}
                      >
                        {money(value)}
                      </span>,
                    ])}
                  />
                </Card>
                <Card title={t('issuer')}>
                  <Fields rows={partyRows(doc.issuer)} />
                </Card>
                {doc.recipient && (
                  <Card title={t('role_recipient')}>
                    <Fields rows={partyRows(doc.recipient)} />
                  </Card>
                )}
                {doc.parties.map(({ role, party }) => (
                  <Card key={role} title={t(`role_${role}`)}>
                    <Fields rows={partyRows(party)} />
                  </Card>
                ))}
                {(doc.components.length > 0 || doc.cargo) && (
                  <Card title={t('freight')}>
                    <Fields
                      rows={[
                        ...doc.components.map(({ name, value }): [string, ReactNode] => [name, money(value)]),
                        [t('cargoProduct'), doc.cargo?.product],
                        [t('cargoValue'), doc.cargo && money(doc.cargo.value)],
                      ]}
                    />
                  </Card>
                )}
                {doc.payments.length > 0 && (
                  <Card title={t('payments')}>
                    <Fields
                      rows={doc.payments.map(({ method, amount }, index): [string, ReactNode] => [
                        `${PAYMENT_CODES.has(method) ? t(`pay_${method}`) : t('payOther', { code: method })}${index ? ` (${index + 1})` : ''}`,
                        money(amount),
                      ])}
                    />
                  </Card>
                )}
              </div>

              {doc.items.length > 0 && (
                <Card title={t('items', { count: doc.items.length })}>
                  <div
                    className="overflow-x-auto"
                    tabIndex={0}
                    role="group"
                    aria-label={t('items', { count: doc.items.length })}
                  >
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="text-ink-muted text-xs">
                        <tr>
                          {[
                            '#',
                            t('code'),
                            t('itemDescription'),
                            'NCM',
                            'CFOP',
                            'CST',
                            t('quantity'),
                            t('unitPrice'),
                            t('total_vProd'),
                            'ICMS',
                            'IPI',
                            'PIS',
                            'COFINS',
                          ].map((label, index) => (
                            <th
                              key={label}
                              scope="col"
                              className={`py-1 pr-4 font-medium ${index >= 6 ? 'text-right' : ''}`}
                            >
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {doc.items.map((item) => (
                          <tr key={item.number} className="border-t border-current/10">
                            <td className="py-1.5 pr-4 font-mono text-xs">{item.number}</td>
                            <td className="py-1.5 pr-4 font-mono text-xs">{item.code}</td>
                            <td className="py-1.5 pr-4 whitespace-normal">{item.description}</td>
                            <td className="py-1.5 pr-4 font-mono text-xs">{item.ncm}</td>
                            <td className="py-1.5 pr-4 font-mono text-xs">{item.cfop}</td>
                            <td className="py-1.5 pr-4 font-mono text-xs">{item.cst}</td>
                            <td className="py-1.5 pr-4 text-right">
                              {quantity(item.quantity)} {item.unit}
                            </td>
                            <td className="py-1.5 pr-4 text-right">{money(item.unitPrice)}</td>
                            <td className="py-1.5 pr-4 text-right font-medium">{money(item.total)}</td>
                            {[item.icms, item.ipi, item.pis, item.cofins].map((value, index) => (
                              <td key={index} className="text-ink-muted py-1.5 pr-4 text-right">
                                {value ? money(value) : '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {doc.additionalInfo && (
                <Card title={t('additionalInfo')}>
                  <p className="text-sm whitespace-pre-wrap">{doc.additionalInfo}</p>
                </Card>
              )}

              <div className="flex justify-end">
                <SendTo text={JSON.stringify(doc, null, 2)} />
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
}
