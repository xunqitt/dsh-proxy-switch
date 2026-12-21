// Each invocation uses the companion's async context, never the shared proxy setter.
export function attachQuality(provider, route, report) {
  if (typeof provider?.fetch !== 'function' || typeof provider.withFetchRoute !== 'function') {
    throw new Error('Free Search 缺少请求隔离接口，请使用 1.3.7-xunqitt.1 兼容版。未改动原抓取器。');
  }
  const original = provider.fetch;
  let live = true;
  async function wrapped(...args) {
    args[1]?.throwIfAborted?.();
    const proxy = await route();
    args[1]?.throwIfAborted?.();
    if (!live) return original.apply(provider, args);
    return provider.withFetchRoute(proxy, mode => {
      if (live) report(mode, proxy ? 'forward' : 'direct');
    }, () => original.apply(provider, args));
  }
  provider.fetch = wrapped;
  const detach = () => {
    live = false;
    if (provider.fetch === wrapped) provider.fetch = original;
  };
  detach.current = () => provider.fetch === wrapped;
  return detach;
}
