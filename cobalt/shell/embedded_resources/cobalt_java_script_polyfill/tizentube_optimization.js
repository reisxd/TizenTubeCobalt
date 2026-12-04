(() => {
  const telemetryPath =
      /\/(?:api\/stats(?:\/|$)|ptracking(?:\/|$)|log_event(?:\/|$)|csi_204(?:\/|$)|qoe(?:\/|$))/i;

  const isTelemetryRequest = (input) => {
    const requestUrl =
        typeof input === 'string'
            ? input
            : input && typeof input.url === 'string' ? input.url : String(input);
    if (!requestUrl) return false;

    try {
      return telemetryPath.test(new URL(requestUrl, location.href).pathname);
    } catch (error) {
      console.error('Unable to inspect request URL for telemetry filtering.', error);
      return false;
    }
  };

  const originalFetch = window.fetch;
  window.fetch = function(input, init) {
    if (isTelemetryRequest(input)) {
      return Promise.resolve(new Response(null, {status: 204, statusText: 'No Content'}));
    }
    return originalFetch.call(this, input, init);
  };

  const xhrStates = new WeakMap();
  const xhrOverrides = new WeakMap();
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const originalAbort = XMLHttpRequest.prototype.abort;
  const xhrOverrideNames = [
    'readyState',
    'status',
    'statusText',
    'responseURL',
    'responseText',
    'response',
    'getAllResponseHeaders',
    'getResponseHeader',
  ];

  const restoreXhrOverrides = (xhr) => {
    const descriptors = xhrOverrides.get(xhr);
    if (!descriptors) return;

    for (const [name, descriptor] of Object.entries(descriptors)) {
      if (descriptor) {
        Object.defineProperty(xhr, name, descriptor);
      } else {
        delete xhr[name];
      }
    }
    xhrOverrides.delete(xhr);
  };

  XMLHttpRequest.prototype.open = function(method, url, async) {
    const previousState = xhrStates.get(this);
    if (previousState && previousState.timer) clearTimeout(previousState.timer);
    restoreXhrOverrides(this);

    const blocked = isTelemetryRequest(url);
    const result = originalOpen.apply(this, arguments);
    xhrStates.set(this, {
      blocked,
      async: async !== false,
    });
    return result;
  };

  XMLHttpRequest.prototype.send = function() {
    const state = xhrStates.get(this);
    if (!state || !state.blocked) {
      return originalSend.apply(this, arguments);
    }

    const xhr = this;
    const originalDescriptors = {};
    for (const name of xhrOverrideNames) {
      originalDescriptors[name] = Object.getOwnPropertyDescriptor(xhr, name);
    }
    xhrOverrides.set(xhr, originalDescriptors);
    let responseValue;
    Object.defineProperties(xhr, {
      readyState: {configurable: true, get: () => XMLHttpRequest.DONE},
      status: {configurable: true, get: () => 204},
      statusText: {configurable: true, get: () => 'No Content'},
      responseURL: {configurable: true, get: () => ''},
      responseText: {
        configurable: true,
        get: () => {
          if (xhr.responseType && xhr.responseType !== 'text') {
            throw new DOMException(
                'responseText is unavailable for this responseType.',
                'InvalidStateError');
          }
          return '';
        },
      },
      response: {
        configurable: true,
        get: () => {
          switch (xhr.responseType) {
            case 'arraybuffer':
              responseValue = responseValue || new ArrayBuffer(0);
              break;
            case 'blob':
              responseValue = responseValue || new Blob([]);
              break;
            case 'json':
            case 'document':
              responseValue = null;
              break;
            default:
              responseValue = '';
          }
          return responseValue;
        },
      },
      getAllResponseHeaders: {
        configurable: true,
        value: () => '',
      },
      getResponseHeader: {
        configurable: true,
        value: () => null,
      },
    });

    const dispatchCompletion = () => {
      if (xhrStates.get(xhr) !== state || state.cancelled) return;
      state.timer = null;
      xhr.dispatchEvent(new Event('readystatechange'));
      xhr.dispatchEvent(new Event('load'));
      xhr.dispatchEvent(new Event('loadend'));
    };
    if (state.async) {
      state.timer = setTimeout(dispatchCompletion, 0);
    } else {
      dispatchCompletion();
    }
  };

  XMLHttpRequest.prototype.abort = function() {
    const state = xhrStates.get(this);
    if (state && state.timer) clearTimeout(state.timer);
    if (state && state.blocked) {
      state.cancelled = true;
      restoreXhrOverrides(this);
      xhrStates.delete(this);
    }
    return originalAbort.apply(this, arguments);
  };

  const installAnimationHints = () => {
    if (!document.documentElement) return false;

    const style = document.createElement('style');
    style.textContent = `
      ytd-app,
      ytd-browse,
      ytd-watch-flexy,
      ytd-rich-grid-renderer,
      #player {
        transform: translateZ(0);
        backface-visibility: hidden;
      }

      [focused],
      .focused,
      :focus {
        will-change: transform, opacity;
      }
    `;
    document.documentElement.appendChild(style);
    return true;
  };

  if (!installAnimationHints()) {
    const observer = new MutationObserver(() => {
      if (installAnimationHints()) observer.disconnect();
    });
    observer.observe(document, {childList: true, subtree: true});
  }
})();
