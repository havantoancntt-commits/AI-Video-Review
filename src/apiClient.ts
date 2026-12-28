/**
 * Centralized Warmup-Resilient API Client & Proxy HTML Detection
 * Prevents cold-start / container-update proxy HTML responses from surfacing
 * raw warmup errors to users by actively gating retries on real `/api/health` JSON.
 */

export const WARMUP_TRANSIENT_MESSAGE =
  'Máy chủ ứng dụng đang đồng bộ hoặc khởi động lại. Hệ thống đang tự động kiểm tra kết nối — vui lòng thử lại sau vài giây.';

export function isWarmupOrHtmlPayload(
  contentType: string | null | undefined,
  bodyText: string | null | undefined
): boolean {
  const ct = String(contentType || '').toLowerCase();
  const raw = String(bodyText || '');
  const trimmed = raw.trimStart().toLowerCase();

  if (ct.includes('text/html')) {
    return true;
  }

  // If the response actually starts like JSON or is explicitly application/json,
  // avoid false positives on JSON payloads that mention words like "loading".
  const looksLikeJson =
    ct.includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (looksLikeJson) {
    return false;
  }

  if (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head') ||
    trimmed.startsWith('<body') ||
    trimmed.includes('please wait while your application starts') ||
    trimmed.includes('502 bad gateway') ||
    trimmed.includes('504 gateway timeout') ||
    trimmed.includes('service unavailable') ||
    (trimmed.includes('application starts') && trimmed.length < 4000)
  ) {
    return true;
  }

  return false;
}

export function isTransientConnectionMessage(msg: string | null | undefined): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes('đang trong quá trình khởi tạo') ||
    lower.includes('đang đồng bộ hoặc khởi động lại') ||
    lower.includes('please wait while your application starts') ||
    lower.includes('cổng dịch vụ phụ trợ đang bận') ||
    lower.includes('không thể kết nối tới máy chủ') ||
    lower.includes('đang khởi động lại')
  );
}

export async function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export interface WaitForBackendOptions {
  signal?: AbortSignal;
  maxAttempts?: number;
  delaysMs?: number[];
  fetchImpl?: typeof fetch;
  healthUrl?: string;
}

/**
 * Probes `/api/health` and confirms HTTP 200 JSON `{ status: 'ok' }` (rejecting HTML warmup pages).
 */
export async function probeBackendHealthOnce(
  options: Pick<WaitForBackendOptions, 'signal' | 'fetchImpl' | 'healthUrl'> = {}
): Promise<boolean> {
  const fetchFn = options.fetchImpl ?? fetch;
  const baseUrl = options.healthUrl ?? '/api/health';
  const sep = baseUrl.includes('?') ? '&' : '?';
  const probeUrl = `${baseUrl}${sep}_t=${Date.now()}`;

  try {
    const res = await fetchFn(probeUrl, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: options.signal,
    });
    const text = await res.text();
    const ct = res.headers.get('content-type');
    if (res.ok && !isWarmupOrHtmlPayload(ct, text)) {
      const parsed = JSON.parse(text);
      return Boolean(parsed && parsed.status === 'ok');
    }
    return false;
  } catch (err: any) {
    if (options.signal?.aborted || err?.name === 'AbortError') {
      throw err;
    }
    return false;
  }
}

export async function waitForBackendReady(options: WaitForBackendOptions = {}): Promise<boolean> {
  const {
    signal,
    maxAttempts = 5,
    delaysMs = [1200, 2000, 3000, 4000, 5000],
    fetchImpl,
    healthUrl,
  } = options;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const ready = await probeBackendHealthOnce({ signal, fetchImpl, healthUrl });
    if (ready) {
      return true;
    }
    if (attempt < maxAttempts) {
      const delay = delaysMs[attempt - 1] ?? delaysMs[delaysMs.length - 1] ?? 4000;
      await waitWithSignal(delay, signal);
    }
  }
  return false;
}

export async function isTransientWarmupOrProxyResponse(response: Response): Promise<boolean> {
  if (response.status === 413) {
    return false;
  }
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    return true;
  }
  if (contentType.includes('application/json')) {
    try {
      const rawJson = await response.clone().text();
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object') {
        // Valid application JSON (including structured 502/503/504 API errors) is a real backend response, not a proxy HTML warmup
        return false;
      }
    } catch {
      // Malformed JSON on 502/503/504 is likely an upstream proxy/ingress hiccup
    }
  }
  if ([502, 503, 504].includes(response.status)) {
    return true;
  }
  try {
    const preview = (await response.clone().text()).slice(0, 3000);
    return isWarmupOrHtmlPayload(contentType, preview);
  } catch {
    return false;
  }
}

export interface WarmupRetryOptions {
  maxWarmupRetries?: number;
  retryDelaysMs?: number[];
  healthPollAttempts?: number;
  healthPollDelaysMs?: number[];
  fetchImpl?: typeof fetch;
  healthUrl?: string;
  waitForReadyBeforeRetry?: boolean;
}

export async function fetchWithWarmupRetry(
  url: string,
  init: RequestInit = {},
  options: number | WarmupRetryOptions = {}
): Promise<Response> {
  const normalizedOpts: WarmupRetryOptions =
    typeof options === 'number' ? { maxWarmupRetries: options } : options;

  const {
    maxWarmupRetries = 5,
    retryDelaysMs = [1500, 2500, 3500, 4500, 6000],
    healthPollAttempts = 4,
    healthPollDelaysMs = [1000, 1500, 2200, 3000],
    fetchImpl = fetch,
    healthUrl = '/api/health',
    waitForReadyBeforeRetry = true,
  } = normalizedOpts;

  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxWarmupRetries; attempt++) {
    if (init.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      const response = await fetchImpl(url, init);
      const isWarmup = await isTransientWarmupOrProxyResponse(response);

      if (isWarmup && attempt < maxWarmupRetries) {
        const waitMs = retryDelaysMs[attempt] ?? retryDelaysMs[retryDelaysMs.length - 1] ?? 5000;
        console.warn(
          `[API-WARMUP] Máy chủ đang khởi động/chuyển tải (HTTP ${response.status}), chờ ${waitMs}ms và kiểm tra sẵn sàng (${attempt + 1}/${maxWarmupRetries})...`
        );
        await waitWithSignal(waitMs, init.signal ?? undefined);

        if (waitForReadyBeforeRetry) {
          await waitForBackendReady({
            signal: init.signal ?? undefined,
            maxAttempts: healthPollAttempts,
            delaysMs: healthPollDelaysMs,
            fetchImpl,
            healthUrl,
          });
        }
        continue;
      }

      return response;
    } catch (err: any) {
      lastError = err;
      const isAbort = err?.name === 'AbortError' || init.signal?.aborted;
      if (isAbort || attempt >= maxWarmupRetries) {
        throw err;
      }

      const waitMs = retryDelaysMs[attempt] ?? retryDelaysMs[retryDelaysMs.length - 1] ?? 5000;
      console.warn(
        `[API-NETWORK-RETRY] Kết nối gián đoạn (${err?.message || 'network'}), kiểm tra máy chủ sau ${waitMs}ms (${attempt + 1}/${maxWarmupRetries})...`
      );
      await waitWithSignal(waitMs, init.signal ?? undefined);

      if (waitForReadyBeforeRetry) {
        await waitForBackendReady({
          signal: init.signal ?? undefined,
          maxAttempts: healthPollAttempts,
          delaysMs: healthPollDelaysMs,
          fetchImpl,
          healthUrl,
        });
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Không thể kết nối tới máy chủ ứng dụng.');
}

export class ApiParseError extends Error {
  httpStatus: number;
  isTransientWarmup: boolean;

  constructor(message: string, httpStatus: number, isTransientWarmup = false) {
    super(message);
    this.name = 'ApiParseError';
    this.httpStatus = httpStatus;
    this.isTransientWarmup = isTransientWarmup;
  }
}

export async function safeParseJSON(response: Response, defaultError: string): Promise<any> {
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    if (isWarmupOrHtmlPayload(contentType, text)) {
      throw new ApiParseError(WARMUP_TRANSIENT_MESSAGE, response.status, true);
    }
    if (text.includes('Payload Too Large') || text.includes('413') || response.status === 413) {
      throw new ApiParseError(
        'Kích thước dữ liệu gửi lên quá lớn để truyền tải trực tiếp qua API. Vui lòng thử lại với ít ảnh tham chiếu hơn hoặc để hệ thống nén khung hình tự động.',
        413,
        false
      );
    }
    if (
      text.includes('Worker threw exception') ||
      text.includes('Error 1101') ||
      text.includes('workers.dev') ||
      text.includes('cloudflare')
    ) {
      throw new ApiParseError(
        'Máy chủ xử lý chưa cấu hình biến môi trường GEMINI_API_KEY hoặc chưa kích hoạt API routes.',
        response.status,
        false
      );
    }
    if (
      text.includes('502 Bad Gateway') ||
      text.includes('504 Gateway Timeout') ||
      text.includes('503') ||
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504
    ) {
      throw new ApiParseError(
        'Cổng dịch vụ phụ trợ đang bận hoặc đang khởi động lại. Vui lòng thử lại sau vài giây.',
        response.status,
        true
      );
    }
    if (text.includes('404 Not Found') || text.includes('Cannot POST') || response.status === 404) {
      throw new ApiParseError('Đường dẫn API backend chưa được thiết lập trên máy chủ.', 404, false);
    }
    const match = text.match(/<pre>(.*?)<\/pre>/s) || text.match(/<h1>(.*?)<\/h1>/s);
    if (match && match[1]) {
      throw new ApiParseError(`${defaultError}: ${match[1].trim()}`, response.status, false);
    }
    if (text && text.length < 150) {
      throw new ApiParseError(`${defaultError}: ${text.trim()}`, response.status, false);
    }
    throw new ApiParseError(defaultError, response.status, false);
  }
}
