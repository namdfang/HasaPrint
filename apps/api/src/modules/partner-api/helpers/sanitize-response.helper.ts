const FORBIDDEN_FIELDS = new Set<string>([
  // wallet / payment / billing
  'balance',
  'debit',
  'credit',
  'totalDebit',
  'paidBalance',
  'ledgerBalance',
  'holdAmount',
  'charges',
  'walletBalance',
  'availableBalance',
  'paymentMethod',
  'paymentInfo',
  'bankAccount',
  'cardInfo',
  'topUpHistory',
  'transactionId',
  'walletDeducted',
  'refundedAmount',
  // internal cost — partner never sees provider-side margins
  'costPrice',
  'providerPrice',
  'providerTotal',
  'providerBaseCost',
  'baseCost',
  // provider routing — leaks which factory the order is sent to
  'providerId',
  'providerCode',
  'providerOrderId',
  'providerOrderId2',
  'providerExternalOrderId',
  'providerOrderStatus',
  'providerOrderFetchedAt',
  'providerOptionalSku',
  'providerDesignSku',
  'originalProviderId',
  'lastProviderUpdatedAt',
  // internal noise
  '__v',
  'deletedAt',
  'roleId',
  'departmentId',
  'referrerId',
  'apiKeyId',
  'partnerEnv',
  'partnerExternalRef',
  'erpUser',
  'erpUserId',
  'erpDepartment',
  'erpShopCode',
]);

export function sanitizePartnerResponse<T>(data: T): T {
  if (data === null || data === undefined) return data;
  if (typeof data !== 'object') return data;

  if (Array.isArray(data)) {
    return data.map((item) => sanitizePartnerResponse(item)) as unknown as T;
  }

  if (data instanceof Date) return data;

  const out: any = {};

  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (FORBIDDEN_FIELDS.has(key)) continue;
    out[key] = typeof value === 'object' && value !== null ? sanitizePartnerResponse(value) : value;
  }

  return out as T;
}
