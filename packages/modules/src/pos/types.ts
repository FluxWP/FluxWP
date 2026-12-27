import type {
  FlxPaymentAccountsImportMutation,
  FlxPaymentAccountsQuery,
  FlxPaymentMatchesQuery,
  FlxPaymentSlipQuery,
  FlxPaymentMovesQuery,
  FlxPaymentReceiptsQuery,
  FlxPaymentStatementImportMutation,
  FlxPosAccountsQuery,
  FlxPosMethodsQuery,
  FlxPosTxnsQuery,
} from '@fluxwp/graphql/types';
import type { Translate } from './i18n';

export type Methods = FlxPosMethodsQuery['flxPosMethods'];
export type Method = Methods['methods'][number];
export type AccountsData = FlxPosAccountsQuery;
export type Account = AccountsData['flxPosAccounts'][number];
export type Provider = AccountsData['flxPosProviders'][number];
export type Settings = AccountsData['flxPosSettings'];
export type Txn = FlxPosTxnsQuery['flxPosTxns']['nodes'][number];
export type Notice = { kind: 'ok' | 'warn' | 'bad'; text: string };

export type TabProps = { t: Translate; say: (notice: Notice | null) => void };

export type Ledger = FlxPaymentAccountsQuery['flxPaymentAccounts'];
export type LedgerAccount = Ledger['items'][number];
export type LedgerKind = Ledger['kindDefs'][number];
export type ImportResult = NonNullable<FlxPaymentAccountsImportMutation['flxPaymentAccountsImport']>;
export type Move = FlxPaymentMovesQuery['flxPaymentMoves']['nodes'][number];
export type Receipt = FlxPaymentReceiptsQuery['flxPaymentReceipts']['nodes'][number];
export type SlipSettings = FlxPaymentSlipQuery['flxPaymentSlip'];
export type Matches = FlxPaymentMatchesQuery['flxPaymentMatches'];
export type Match = Matches['nodes'][number];
export type StatementResult = NonNullable<FlxPaymentStatementImportMutation['flxPaymentStatementImport']>;
