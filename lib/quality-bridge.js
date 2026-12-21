import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { realpath } from 'node:fs/promises';

export async function loadQualityProxy(home) {
  const file = await realpath(join(home, 'profiles', 'desktop', 'node_modules', 'dsh-free-search', 'lib', 'proxy.js'));
  return import(pathToFileURL(file).href);
}

// Free Search 1.3.7 exposes one shared transport setting, not a request option.
// Queue provider calls; never write profile files or change the process dispatcher.
export function attachQuality(provider, api, route, report) {
  if (typeof provider?.fetch !== 'function' || typeof api.setConfiguredFetchProxy !== 'function' ||
      typeof api.readProxyEnv !== 'function' || typeof api.getConfiguredFetchProxy !== 'function' || typeof api.fetchProxyProblem !== 'function') {
    throw new Error('Free Search transport unavailable');
  }
  const original = provider.fetch;
  let tail = Promise.resolve(), live = true, restore;
  async function run(args) {
    args[1]?.throwIfAborted?.();
    if (!live) return original.apply(provider, args);
    const next = await route();
    args[1]?.throwIfAborted?.();
    if (!live) return original.apply(provider, args);
    if (api.fetchProxyProblem()) throw new Error('Check Free Search fetch proxy settings');
    const before = api.getConfiguredFetchProxy();
    if (!next && (api.readProxyEnv().http || api.readProxyEnv().https)) {
      throw new Error('Free Search inherits an environment proxy; direct mode unavailable');
    }
    api.setConfiguredFetchProxy(next);
    const applied = api.getConfiguredFetchProxy();
    restore = () => {
      if (api.getConfiguredFetchProxy() === applied && !api.fetchProxyProblem()) api.setConfiguredFetchProxy(before);
    };
    try {
      if (api.fetchProxyProblem() || (!!next !== !!applied)) throw new Error('Unsupported proxy URL');
      report(next ? 'forward' : 'direct');
      return await original.apply(provider, args);
    } finally {
      restore?.();
      restore = undefined;
    }
  }
  function wrapped(...args) {
    const result = tail.then(() => run(args));
    tail = result.catch(() => {});
    return result;
  }
  provider.fetch = wrapped;
  return () => {
    live = false;
    if (provider.fetch === wrapped) provider.fetch = original;
    restore?.();
    restore = undefined;
  };
}
