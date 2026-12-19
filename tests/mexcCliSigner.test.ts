import { describe, expect, it } from 'vitest';
import { extractMexcAssetRows, signMexcCliV1 } from '../src/lib/exchangeApi';

// Official golden vectors from mexcdevelop/mexc-cli (MEXC-CLI-V1 specification)
const KEY = 'mx0vGtestApiKey00001';
const SECRET = 'test-secret-key';
const TS = '1754289600000';

describe('signMexcCliV1', () => {
  it('matches official GET with one query parameter vector', async () => {
    const res = await signMexcCliV1({
      apiKey: KEY,
      apiSecret: SECRET,
      method: 'GET',
      path: '/api/v3/openOrders',
      query: { symbol: 'BTCUSDT' },
      timestamp: TS,
    });
    expect(res.signature).toBe('69cab3e127bbeb0c412a4ee3667cce65cc40fdf1abcfb130f1eeec79e1670b18');
  });

  it('matches official GET with sorted query and RFC3986 space encoding vector', async () => {
    const res = await signMexcCliV1({
      apiKey: KEY,
      apiSecret: SECRET,
      method: 'GET',
      path: '/api/v3/openOrders',
      query: { symbol: 'BTCUSDT', note: 'hello world' },
      timestamp: TS,
    });
    expect(res.canonicalQuery).toBe('note=hello%20world&symbol=BTCUSDT');
    expect(res.signature).toBe('0408d24b889dc26d82da740fc5550c125e2b91e73ebbddbbfce5e7ca7ee7407b');
  });

  it('matches official POST with JSON body vector', async () => {
    const res = await signMexcCliV1({
      apiKey: KEY,
      apiSecret: SECRET,
      method: 'POST',
      path: '/api/v3/order',
      body: '{"symbol":"BTCUSDT","side":"BUY","type":"LIMIT","quantity":"0.001","price":"65000"}',
      timestamp: TS,
    });
    expect(res.contentType).toBe('application/json');
    expect(res.signature).toBe('513f3b73caf68491aaf67a79c88f7a02f1076e7c9aecfcf464357345b4f0f5a2');
  });
});

describe('extractMexcAssetRows', () => {
  it('reads per-coin assets and strictly ignores valuation balances/overviews blocks', () => {
    const payload = {
      balances: [{ currency: 'BTC', total: '999999' }],
      overviews: [{ currency: 'USDT', total: '999999999' }],
      assets: [
        { currency: 'BRL', available: '500.5', frozen: '0', total: '500.5', usdtValue: '87.12' },
        { currency: 'BTC', available: '0.01', frozen: '0.02', total: '0.03' },
        { currency: 'ZERO', total: '0' },
      ],
    };
    const res = extractMexcAssetRows(payload, 'assets');
    expect(res.foundCollection).toBe(true);
    expect(res.rows).toHaveLength(2);
    expect(res.rows[0].coin).toBe('BRL');
    expect(res.rows[0].total).toBeCloseTo(500.5, 6);
    expect(res.rows[0].fallbackPrice).toBeCloseTo(87.12 / 500.5, 6);
    expect(res.rows[1]).toMatchObject({ coin: 'BTC', free: 0.01, locked: 0.02, total: 0.03 });
  });

  it('returns empty when only a valuation block is present', () => {
    const res = extractMexcAssetRows({ balances: [{ currency: 'BTC', total: '123' }] }, 'assets');
    expect(res.foundCollection).toBe(false);
    expect(res.rows).toHaveLength(0);
  });

  it('parses wrapped overview.currencyAssets and earn positions with positionQuantity', () => {
    const overview = extractMexcAssetRows(
      {
        code: 0,
        data: {
          overviews: [{ currency: 'BTC', total: '100' }],
          currencyAssets: [{ currency: 'USDT', total: '250.25' }],
        },
      },
      'currencyAssets'
    );
    expect(overview.rows).toEqual([{ coin: 'USDT', free: 250.25, locked: 0, total: 250.25, fallbackPrice: undefined }]);

    const earn = extractMexcAssetRows(
      {
        positions: [{ currency: 'BTC', positionQuantity: '0.05', positionUsdtQuantity: '2250' }],
      },
      'positions',
      true
    );
    expect(earn.rows).toEqual([{ coin: 'BTC', free: 0, locked: 0.05, total: 0.05, fallbackPrice: 45000 }]);
  });
});
