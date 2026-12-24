import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { copyTextToClipboard } from '../src/engine/clipboard';

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: vi.fn(),
    isPluginAvailable: vi.fn(),
    getPlatform: vi.fn(),
  },
}));

function makeFakeDoc(execImpl) {
  const created = [];
  const body = {
    appendChild: vi.fn((el) => {
      el.parentNode = body;
      created.push(el);
    }),
    removeChild: vi.fn((el) => {
      el.parentNode = null;
    }),
  };
  const doc = {
    activeElement: null,
    body,
    createElement: vi.fn(() => {
      const attrs = new Map();
      return {
        value: '',
        style: {},
        parentNode: null,
        setAttribute: vi.fn((k, v) => attrs.set(k, v)),
        removeAttribute: vi.fn((k) => attrs.delete(k)),
        hasAttribute: (k) => attrs.has(k),
        focus: vi.fn(),
        select: vi.fn(),
        setSelectionRange: vi.fn(),
      };
    }),
    execCommand: vi.fn(execImpl),
  };
  return { doc, created };
}

beforeEach(() => {
  Capacitor.isNativePlatform.mockReturnValue(false);
  Capacitor.isPluginAvailable.mockReturnValue(false);
  Capacitor.getPlatform.mockReturnValue('web');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('runs synchronous execCommand copy first on Android WebView when Clipboard API fails', async () => {
  Capacitor.isNativePlatform.mockReturnValue(true);
  Capacitor.getPlatform.mockReturnValue('android');
  const writeText = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
  const { doc, created } = makeFakeDoc(() => true);
  vi.stubGlobal('window', { isSecureContext: false });
  vi.stubGlobal('navigator', { userAgent: 'Android WebView', clipboard: { writeText } });
  vi.stubGlobal('document', doc);

  const ok = await copyTextToClipboard('【阵容码】#测试#12345');
  expect(ok).toBe(true);
  expect(doc.execCommand).toHaveBeenCalledWith('copy');
  expect(writeText).not.toHaveBeenCalled();
  expect(created[0].value).toBe('【阵容码】#测试#12345');
  expect(created[0].setSelectionRange).toHaveBeenCalledWith(0, '【阵容码】#测试#12345'.length);
});

it('retries without readonly attribute when OEM Android WebView rejects readonly copy', async () => {
  Capacitor.getPlatform.mockReturnValue('android');
  const { doc, created } = makeFakeDoc(() => {
    const ta = created[0];
    return !ta.hasAttribute('readonly');
  });
  vi.stubGlobal('window', { isSecureContext: true });
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Linux; Android 14)', clipboard: undefined });
  vi.stubGlobal('document', doc);

  const ok = await copyTextToClipboard('【阵容码】#疯狂水世界#ABC');
  expect(ok).toBe(true);
  expect(doc.execCommand).toHaveBeenCalledTimes(2);
  expect(created[0].removeAttribute).toHaveBeenCalledWith('readonly');
});

it('falls back to execCommand on desktop/iOS when navigator.clipboard.writeText rejects', async () => {
  const writeText = vi.fn().mockRejectedValue(new Error('denied'));
  const { doc } = makeFakeDoc(() => true);
  vi.stubGlobal('window', { isSecureContext: true });
  vi.stubGlobal('navigator', { userAgent: 'iPhone Safari', clipboard: { writeText } });
  vi.stubGlobal('document', doc);

  const ok = await copyTextToClipboard('https://jcc.74759809.xyz');
  expect(ok).toBe(true);
  expect(writeText).toHaveBeenCalledWith('https://jcc.74759809.xyz');
  expect(doc.execCommand).toHaveBeenCalledWith('copy');
});
