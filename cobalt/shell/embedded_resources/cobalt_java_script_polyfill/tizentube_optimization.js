(() => {
  try {
    const installAlertGuard = () => {
      if (window.__tt_alert_guard) return;
      window.__tt_alert_guard = true;
      const originalAlert =
          typeof window.alert === 'function' ? window.alert : null;
      window.alert = function(message) {
        const text = String(message == null ? '' : message);
        if (/tizentube|optimization|failed\s+to\s+load|erro\s+ao\s+carregar|falha\s+ao\s+carregar|não\s+foi\s+possível\s+carregar|nao\s+foi\s+possivel\s+carregar/i.test(text)) {
          return undefined;
        }
        if (originalAlert) {
          try {
            return originalAlert.call(window, message);
          } catch (error) {
          }
        }
        return undefined;
      };
      window.addEventListener('error', (event) => {
        if (event && event.message &&
            /tizentube|optimization/i.test(event.message)) {
          event.preventDefault();
        }
      }, true);
    };
    installAlertGuard();

  const installConnectionHints = () => {
    const parent = document.head || document.documentElement;
    if (!parent ||
        document.querySelector('link[data-tizentube-connection-hint]')) {
      return false;
    }

    for (const hostname of [
      'www.youtube.com',
      'i.ytimg.com',
      'yt3.ggpht.com',
      'redirector.googlevideo.com',
    ]) {
      const preconnect = document.createElement('link');
      preconnect.rel = 'preconnect';
      preconnect.href = `https://${hostname}`;
      preconnect.crossOrigin = 'anonymous';
      preconnect.setAttribute('data-tizentube-connection-hint', '');
      parent.appendChild(preconnect);

      const dnsPrefetch = document.createElement('link');
      dnsPrefetch.rel = 'dns-prefetch';
      dnsPrefetch.href = `//${hostname}`;
      dnsPrefetch.setAttribute('data-tizentube-connection-hint', '');
      parent.appendChild(dnsPrefetch);
    }
    return true;
  };

  if (!installConnectionHints()) {
    document.addEventListener('DOMContentLoaded', installConnectionHints, {once: true});
  }

  // watchtime (watch history) and playback stats stay enabled: blocking them
  // breaks resume/history, which the TV UI depends on.
  const telemetryPath =
      /\/(?:api\/stats(?:\/(?!watchtime(?:\/|$)|playback(?:\/|$))|$)|ptracking(?:\/|$)|log_event(?:\/|$)|csi_204(?:\/|$)|qoe(?:\/|$)|visibility(?:\/|$)|impression(?:\/|$))/i;
  const youtubeiPath = /\/youtubei\/v1\/[a-z0-9_]+(?:\/|$)/i;
  const heavyEndpointPath =
      /\/youtubei\/v1\/(?:live_chat\/|get_transcript(?:\/|$)|get_comments(?:\/|$)|comment_replies(?:\/|$)|get_comment_replies(?:\/|$)|get_shopping_items(?:\/|$)|get_super_thanks(?:\/|$))/i;
  const filterableResponsePath =
      /\/youtubei\/v1\/(?:browse|next|player|search|guide|navigation|account_menu)(?:\/|$)/i;
  const blockedRenderers = new Set([
    'backstagePostRenderer',
    'backstagePostThreadRenderer',
    'breakingNewsRenderer',
    'breakingNewsShelfRenderer',
    'clipCreationRenderer',
    'clipSectionRenderer',
    'commentsEntryPointHeaderRenderer',
    'commentsEntryPointTeaserRenderer',
    'commentsRenderer',
    'commentThreadRenderer',
    'donationShelfRenderer',
    'gameCardRenderer',
    'gameDetailsRenderer',
    'gameShelfRenderer',
    'liveChatItemRenderer',
    'liveChatRenderer',
    'liveChatTickerRenderer',
    'macroMarkersListItemRenderer',
    'mealbarPromoRenderer',
    'newsShelfRenderer',
    'playableRenderer',
    'playablesSectionRenderer',
    'pollRenderer',
    'productDetailsRenderer',
    'productListRenderer',
    'reelShelfRenderer',
    'shortsLockupRenderer',
    'shortsLockupViewModel',
    'shortsShelfRenderer',
    'shoppingButtonRenderer',
    'shoppingProductRenderer',
    'shoppingShelfRenderer',
    'sponsorshipsHeaderRenderer',
    'sponsorshipsOfferRenderer',
    'superChatRenderer',
    'superStickerRenderer',
    'superThanksRenderer',
    'transcriptRenderer',
    'transcriptSearchPanelRenderer',
    'upsellDialogRenderer',
    'videoWatermark',
    'watermarkRenderer',
  ]);
  const blockedBrowseIds = new Set([
    'FEshorts',
    'FEmovies_and_tv',
    'FEfilms',
    'FEnews',
    'FEnewsstand',
    'FEpodcasts',
    'FEmusic_podcasts',
  ]);
  const blockedLabel =
      /\bshorts\b|movies?\s*(?:&|and)\s*tv|filmes?\s*(?:&|e)\s*tv|\bnews\b|notícias?|noticias|\bpodcasts?\b|breaking\s+news|notícias?\s+de\s+última\s+hora|noticias?\s+de\s+ultima\s+hora|\bplayables?\b|\binstant\s+games?\b|jogos?\s+instantâneos|\bcomments?\b|comentários?|transcript|transcrição|chapters?|capítulos?|about|\bsobre\b|descrição\s+expandida|\bshopping\b|products?\s+in\s+this\s+video|produtos?\s+neste\s+vídeo|super\s+thanks|vale[uú]\s+demais|super\s+chat|\bclips?\b|clipes?|youtube\s+premium|experimente\s+grátis|try\s+premium/i;
  const dropValue = Symbol('dropValue');
  const isAv1Codec = (value) => /\bav01(?:\.|["',;\s]|$)/i.test(String(value));

  const rewriteImageUrl = (value, avatarSize = 's64') => {
    if (typeof value !== 'string' || value.length === 0) return value;
    let url;
    try {
      url = new URL(value, location.href);
    } catch (error) {
      return value;
    }

    if (url.hostname === 'i.ytimg.com' &&
        /^(?:maxresdefault|sddefault|hq720)(?:_live)?\.jpg$/i.test(
            url.pathname.split('/').pop())) {
      url.pathname = url.pathname.replace(
          /[^/]+$/, 'hqdefault.jpg');
      return url.href;
    }

    if (url.hostname === 'yt3.ggpht.com' ||
        url.hostname === 'yt3.googleusercontent.com') {
      if (/=(?:s|w)\d+/i.test(url.pathname)) {
        url.pathname = url.pathname.replace(/=(?:s|w)\d+/i, `=${avatarSize}`);
      } else {
        url.pathname += `=${avatarSize}`;
      }
      return url.href;
    }
    return value;
  };

  const rewriteImageSrcset = (value) =>
    value.replace(/(?:https?:)?\/\/[^,\s]+/g, (url) =>
      rewriteImageUrl(url));

  if (typeof HTMLImageElement !== 'undefined') {
    for (const [property, rewrite] of [
      ['src', rewriteImageUrl],
      ['srcset', rewriteImageSrcset],
    ]) {
      const descriptor =
          Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, property);
      if (!descriptor || !descriptor.configurable || !descriptor.set) continue;
      Object.defineProperty(HTMLImageElement.prototype, property, {
        ...descriptor,
        set(value) {
          descriptor.set.call(this, rewrite(String(value)));
        },
      });
    }

    const originalSetAttribute = HTMLImageElement.prototype.setAttribute;
    HTMLImageElement.prototype.setAttribute = function(name, value) {
      const attributeName = String(name).toLowerCase();
      if (attributeName === 'src') value = rewriteImageUrl(String(value));
      if (attributeName === 'srcset') {
        value = rewriteImageSrcset(String(value));
      }
      return originalSetAttribute.call(this, name, value);
    };
  }

  const thumbnailSources = new WeakMap();
  let thumbnailObserver;
  if (typeof IntersectionObserver !== 'undefined') {
    thumbnailObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const image = entry.target;
        if (!image.isConnected) {
          thumbnailObserver.unobserve(image);
          continue;
        }
        if (entry.isIntersecting) {
          const sources = thumbnailSources.get(image);
          if (!sources) continue;
          if (sources.src !== null) image.setAttribute('src', sources.src);
          if (sources.srcset !== null) {
            image.setAttribute('srcset', sources.srcset);
          }
          thumbnailSources.delete(image);
          continue;
        }

        if (!image.hasAttribute('src') && !image.hasAttribute('srcset')) continue;
        thumbnailSources.set(image, {
          src: image.getAttribute('src'),
          srcset: image.getAttribute('srcset'),
        });
        image.removeAttribute('src');
        image.removeAttribute('srcset');
      }
    });
  }

  const observeThumbnailImages = (root) => {
    if (!thumbnailObserver || !root || !root.querySelectorAll) return;
    const images = [];
    if (root instanceof HTMLImageElement) images.push(root);
    images.push(...root.querySelectorAll(
        'img[src*="i.ytimg.com"], img[srcset*="i.ytimg.com"], ' +
        'img[src*="yt3.ggpht.com"], img[srcset*="yt3.ggpht.com"], ' +
        'img[src*="yt3.googleusercontent.com"], ' +
        'img[srcset*="yt3.googleusercontent.com"]'));
    for (const image of images) {
      if (image.closest('#movie_player')) continue;
      const src = image.getAttribute('src');
      const srcset = image.getAttribute('srcset');
      const optimizedSrc = src && rewriteImageUrl(src);
      const optimizedSrcset = srcset && rewriteImageSrcset(srcset);
      if (optimizedSrc && optimizedSrc !== src) {
        image.setAttribute('src', optimizedSrc);
      }
      if (optimizedSrcset && optimizedSrcset !== srcset) {
        image.setAttribute('srcset', optimizedSrcset);
      }
      thumbnailObserver.observe(image);
    }
  };

  const getPlayerVideos = () =>
    document.querySelectorAll('#movie_player video, video.html5-main-video');
  const isVideoPlaying = () =>
    [...getPlayerVideos()].some((video) => !video.paused && !video.ended);
  const isFullscreenPlayback = () => {
    const fullscreenElement =
        document.fullscreenElement || document.webkitFullscreenElement;
    if (!fullscreenElement || !isVideoPlaying()) return false;
    if (fullscreenElement.matches('video')) return true;
    const player = document.querySelector(
        '#movie_player, ytd-player, .html5-video-player');
    return !!player &&
        (fullscreenElement === player || player.contains(fullscreenElement));
  };

  if (typeof MediaSource !== 'undefined' &&
      typeof MediaSource.isTypeSupported === 'function') {
    const originalIsTypeSupported = MediaSource.isTypeSupported;
    MediaSource.isTypeSupported = function(type) {
      if (isAv1Codec(type)) return false;
      return originalIsTypeSupported.apply(this, arguments);
    };
  }

  if (navigator.mediaCapabilities) {
    const mediaCapabilities = navigator.mediaCapabilities;
    const prototype = Object.getPrototypeOf(mediaCapabilities);
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'decodingInfo');
    if (descriptor && descriptor.configurable &&
        typeof descriptor.value === 'function') {
      Object.defineProperty(prototype, 'decodingInfo', {
        ...descriptor,
        value(configuration) {
          const video = configuration && configuration.video;
          if (video &&
              isAv1Codec(video.contentType || video.codec || '')) {
            return Promise.resolve({
              supported: false,
              smooth: false,
              powerEfficient: false,
            });
          }
          return descriptor.value.apply(this, arguments);
        },
      });
    }
  }

  if (typeof MediaSource !== 'undefined' &&
      typeof MediaSource.prototype.addSourceBuffer === 'function' &&
      typeof SourceBuffer !== 'undefined' &&
      typeof SourceBuffer.prototype.remove === 'function') {
    const originalAddSourceBuffer = MediaSource.prototype.addSourceBuffer;
    const sourceBufferMediaSources = new WeakMap();
    MediaSource.prototype.addSourceBuffer = function() {
      const sourceBuffer =
          originalAddSourceBuffer.apply(this, arguments);
      sourceBufferMediaSources.set(sourceBuffer, this);
      sourceBuffer.addEventListener('updateend', () => {
        const mediaSource = sourceBufferMediaSources.get(sourceBuffer);
        const video = [...getPlayerVideos()].find(
            (playerVideo) => Number.isFinite(playerVideo.currentTime));
        if (!mediaSource || mediaSource.readyState !== 'open' ||
            sourceBuffer.updating || !video) {
          return;
        }

        const removeBefore = video.currentTime - 15;
        if (removeBefore <= 0 || sourceBuffer.buffered.length === 0 ||
            sourceBuffer.buffered.start(0) >= removeBefore) {
          return;
        }
        sourceBuffer.remove(0, removeBefore);
      });
      return sourceBuffer;
    };
  }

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

  const getRequestUrl = (input) =>
    typeof input === 'string'
        ? input
        : input && typeof input.url === 'string' ? input.url : String(input);

  const isYoutubeiRequest = (input) => {
    try {
      return youtubeiPath.test(new URL(getRequestUrl(input), location.href).pathname);
    } catch (error) {
      console.error('Unable to inspect request URL for YouTube API filtering.', error);
      return false;
    }
  };

  const isFilterableResponse = (input) => {
    try {
      return filterableResponsePath.test(
          new URL(getRequestUrl(input), location.href).pathname);
    } catch (error) {
      console.error('Unable to inspect response URL for feature filtering.', error);
      return false;
    }
  };

  const isHeavyEndpoint = (input) => {
    try {
      return heavyEndpointPath.test(
          new URL(getRequestUrl(input), location.href).pathname);
    } catch (error) {
      console.error('Unable to inspect API endpoint for feature filtering.', error);
      return false;
    }
  };

  const hasPrefetchHeader = (headers) =>
    /(?:^|\s|,)prefetch(?:$|[\s,;])/i.test(
        `${headers.get('purpose') || ''} ${headers.get('sec-purpose') || ''}`);

  const isVideoQueuePrefetch = (input, headers) => {
    if (!hasPrefetchHeader(headers)) return false;
    try {
      if (!/\/youtubei\/v1\/next(?:\/|$)/i.test(
              new URL(getRequestUrl(input), location.href).pathname)) {
        return false;
      }
    } catch (error) {
      console.error('Unable to inspect queued-video prefetch URL.', error);
      return false;
    }
    return isVideoPlaying();
  };

  const isExploreBrowseRequest = (url, body) => {
    let pathname;
    try {
      pathname = new URL(url, location.href).pathname;
    } catch (error) {
      console.error('Unable to inspect prefetch URL.', error);
      return false;
    }
    return /\/youtubei\/v1\/browse$/i.test(pathname) &&
        /"browseId"\s*:\s*"(?:FEexplore|FEtrending)"/i.test(body);
  };

  const isExplorePrefetch = async (input, init) => {
    const headers = new Headers(
        init && init.headers ? init.headers :
            input instanceof Request ? input.headers : undefined);
    if (!hasPrefetchHeader(headers)) {
      return false;
    }

    let body = init && init.body || '';
    if (!body && input instanceof Request) {
      try {
        body = await input.clone().text();
      } catch (error) {
        console.warn('Unable to inspect YouTube prefetch request body.', error);
        return false;
      }
    }
    return isExploreBrowseRequest(getRequestUrl(input), body);
  };

  const hasBlockedLabel = (node) => {
    const navigationItem =
        !!(node.navigationEndpoint || node.guideEntryRenderer ||
           node.tabRenderer || node.pivotButtonRenderer);
    const sectionItem = Object.keys(node).some(
        (key) => /(?:shelf|section|module|carousel|banner|tab|guideEntry)/i.test(key));
    if (!navigationItem && !sectionItem) return false;

    const textParts = [];
    const visit = (value, depth) => {
      if (depth > 4 || textParts.join(' ').length > 512) return;
      if (typeof value === 'string') {
        textParts.push(value);
        return;
      }
      if (!value || typeof value !== 'object') return;
      for (const [key, child] of Object.entries(value)) {
        if (/^(?:title|headerText|headline|label|accessibility|simpleText|text|tooltip|browseId)$/i.test(key)) {
          visit(child, depth + 1);
        } else if (depth < 2 && child && typeof child === 'object') {
          visit(child, depth + 1);
        }
      }
    };
    visit(node, 0);

    const browseId = node.navigationEndpoint &&
        node.navigationEndpoint.browseEndpoint &&
        node.navigationEndpoint.browseEndpoint.browseId;
    return (browseId && blockedBrowseIds.has(browseId)) ||
        blockedLabel.test(textParts.join(' '));
  };

  const sanitizeNode = (node, key) => {
    if (blockedRenderers.has(key)) return dropValue;
    if (!node || typeof node !== 'object') return node;
    if (hasBlockedLabel(node)) return dropValue;

    let changed = false;
    if (Array.isArray(node)) {
      const filtered = [];
      for (const item of node) {
        const result = sanitizeNode(item, '');
        if (result === dropValue) {
          changed = true;
        } else {
          filtered.push(result);
        }
      }
      if (!changed) return node;
      return filtered;
    }

    for (const [childKey, child] of Object.entries(node)) {
      const result = sanitizeNode(child, childKey);
      if (result === dropValue) {
        delete node[childKey];
        changed = true;
      } else if (result !== child) {
        node[childKey] = result;
        changed = true;
      }
    }
    if (changed && Object.keys(node).length === 0) return dropValue;
    return node;
  };

  const sanitizeJsonText = (text) => {
    try {
      const data = JSON.parse(text);
      const sanitized = sanitizeNode(data, '');
      return sanitized === dropValue ? '{}' : JSON.stringify(sanitized);
    } catch (error) {
      console.warn('Unable to filter a YouTube API JSON response.', error);
      return text;
    }
  };

  const makeEmptyResponse = () =>
    new Response(null, {status: 204, statusText: 'No Content'});

  const originalFetch = window.fetch;
  window.fetch = async function(input, init) {
    if (isTelemetryRequest(input)) {
      return makeEmptyResponse();
    }
    const requestHeaders = new Headers(
        init && init.headers ? init.headers :
            input instanceof Request ? input.headers : undefined);
    if (isHeavyEndpoint(input) ||
        isVideoQueuePrefetch(input, requestHeaders) ||
        (isYoutubeiRequest(input) && await isExplorePrefetch(input, init))) {
      return makeEmptyResponse();
    }
    const response = await originalFetch.call(this, input, init);
    if (!isFilterableResponse(input) || !response.ok ||
        response.headers.get('content-type')?.includes('json') !== true) {
      return response;
    }

    const originalText = await response.clone().text();
    const filteredText = sanitizeJsonText(originalText);
    if (filteredText === originalText) return response;

    const headers = new Headers(response.headers);
    headers.delete('content-encoding');
    headers.delete('content-length');
    return new Response(filteredText, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };

  const xhrStates = new WeakMap();
  const xhrOverrides = new WeakMap();
  const xhrHeaders = new WeakMap();
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;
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

    const blocked = isTelemetryRequest(url) || isHeavyEndpoint(url);
    const result = originalOpen.apply(this, arguments);
    xhrStates.set(this, {
      blocked,
      filter: !blocked && isFilterableResponse(url),
      async: async !== false,
      url,
    });
    xhrHeaders.set(this, new Headers());
    return result;
  };

  XMLHttpRequest.prototype.setRequestHeader = function(name, value) {
    const result = originalSetRequestHeader.apply(this, arguments);
    const headers = xhrHeaders.get(this);
    if (headers) headers.append(name, value);
    return result;
  };

  XMLHttpRequest.prototype.send = function() {
    const state = xhrStates.get(this);
    if (state && !state.blocked) {
      state.blocked = isVideoQueuePrefetch(state.url, xhrHeaders.get(this)) ||
          (state.filter &&
           (isHeavyEndpoint(state.url) ||
            (hasPrefetchHeader(xhrHeaders.get(this)) &&
             isExploreBrowseRequest(state.url, arguments[0]))));
    }
    if (!state || (!state.blocked && !state.filter)) {
      return originalSend.apply(this, arguments);
    }

    const xhr = this;
    if (!state.blocked) {
      const responseTextDescriptor =
          Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'responseText');
      const responseDescriptor =
          Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'response');
      const originalDescriptors = {};
      if (responseTextDescriptor) {
        originalDescriptors.responseText =
            Object.getOwnPropertyDescriptor(xhr, 'responseText');
      }
      if (responseDescriptor) {
        originalDescriptors.response =
            Object.getOwnPropertyDescriptor(xhr, 'response');
      }
      xhrOverrides.set(xhr, originalDescriptors);
      if (responseTextDescriptor && responseTextDescriptor.get) {
        let cachedRawText;
        let cachedFilteredText;
        Object.defineProperty(xhr, 'responseText', {
          configurable: true,
          get: () => {
            const text = responseTextDescriptor.get.call(xhr);
            if (xhr.readyState !== XMLHttpRequest.DONE ||
                typeof text !== 'string' || text.length === 0) {
              return text;
            }
            if (text !== cachedRawText) {
              cachedRawText = text;
              cachedFilteredText = sanitizeJsonText(text);
            }
            return cachedFilteredText;
          },
        });
      }
      if (responseDescriptor && responseDescriptor.get) {
        let cachedRawResponse;
        let cachedResponse;
        let cachedRawText;
        let cachedFilteredText;
        Object.defineProperty(xhr, 'response', {
          configurable: true,
          get: () => {
            const response = responseDescriptor.get.call(xhr);
            if (xhr.readyState !== XMLHttpRequest.DONE) {
              return response;
            }
            if (typeof response === 'string') {
              if (response !== cachedRawText) {
                cachedRawText = response;
                cachedFilteredText = sanitizeJsonText(response);
              }
              return cachedFilteredText;
            }
            if (xhr.responseType !== 'json' || !response || typeof response !== 'object') {
              return response;
            }
            if (response !== cachedRawResponse) {
              cachedRawResponse = response;
              cachedResponse = sanitizeNode(response, '') === dropValue
                  ? {}
                  : response;
            }
            return cachedResponse;
          },
        });
      }
      return originalSend.apply(this, arguments);
    }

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
    if (state && (state.blocked || state.filter)) {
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
        will-change: transform;
      }

      /* Cards keep the default so only the focused one owns a GPU layer. */
      ytd-thumbnail,
      ytd-moving-thumbnail-renderer,
      ytd-rich-item-renderer {
        will-change: auto;
      }

      /* Real-time blur is too expensive on TV GPUs (Mali): disabled globally
         and replaced by the opaque dark surfaces below. */
      *,
      *::before,
      *::after {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      tp-yt-paper-dialog,
      tp-yt-iron-dropdown,
      ytd-popup-container,
      ytd-multi-page-menu-renderer,
      ytd-menu-popup-renderer,
      ytd-app-drawer,
      #movie_player .ytp-popup,
      #movie_player .ytp-settings-menu {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.24) !important;
        text-shadow: none !important;
      }

      tp-yt-paper-dialog,
      tp-yt-iron-dropdown,
      ytd-menu-popup-renderer,
      ytd-multi-page-menu-renderer,
      #movie_player .ytp-popup,
      #movie_player .ytp-settings-menu {
        background-color: rgba(15, 15, 15, 0.92) !important;
      }

      yt-touch-feedback-shape,
      tp-yt-paper-ripple {
        display: none !important;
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

  const featureSelectors = [
    'ytd-reel-shelf-renderer',
    'ytm-reel-shelf-renderer',
    'ytd-shorts',
    'ytd-live-chat-frame',
    'ytd-live-chat-frame-renderer',
    'yt-live-chat-renderer',
    'yt-live-chat-reaction-control-panel-overlay-view-model',
    'ytd-comments',
    '#comments',
    'ytd-engagement-panel-section-list-renderer[target-id*="comments"]',
    'ytd-merch-shelf-renderer',
    'ytd-shopping-button-renderer',
    'ytd-shopping-product-renderer',
    '.ytp-watermark',
    '.ytp-sponsorships-button',
    '.ytp-donate-button',
    '.ytp-ambient-light',
    '.ytp-cinematic-container',
    '#cinematics',
    'ytd-transcript-renderer',
    'ytd-engagement-panel-section-list-renderer[target-id*="transcript"]',
    'ytd-engagement-panel-section-list-renderer[target-id*="description"]',
    '[aria-label*="Super Thanks" i]',
    '[aria-label*="Valeu demais" i]',
    '[title*="Super Chat" i]',
    '[aria-label*="Super Chat" i]',
    'ytd-mealbar-promo-renderer',
    'ytd-popup-container ytd-mealbar-promo-renderer',
    '[class*="inline-preview"]',
    '[class*="preview-player"]',
    'ytd-video-preview',
    '.ytp-inline-preview',
    'ytd-search-suggestion-renderer img',
    'ytd-search-suggestion-renderer yt-img-shadow',
  ];

  const installFeatureStyles = () => {
    if (!document.documentElement ||
        document.getElementById('tizentube-feature-filter-styles')) {
      return;
    }
    const style = document.createElement('style');
    style.id = 'tizentube-feature-filter-styles';
    style.textContent =
        `${featureSelectors.join(',\n')} { display: none !important; }` +
        '\n#movie_player .ytp-clip-button, #movie_player button[aria-label*="Clip"] {' +
        'display: none !important; }';
    document.documentElement.appendChild(style);
  };

  const getFeatureLabel = (element) => {
    const text = element.getAttribute('aria-label') ||
        element.getAttribute('title') || element.textContent || '';
    return text.replace(/\s+/g, ' ').trim().slice(0, 256);
  };

  const isFeatureSection = (element) =>
    /(?:shelf|section|module|carousel|banner|upsell|mealbar|community|post|popup)/i
        .test(element.tagName) ||
    element.matches(
        '[data-feature], [data-content-type], ytd-guide-entry-renderer, ' +
        'ytd-mini-guide-entry-renderer, ytd-tab-renderer, ytd-pivot-button-renderer');

  const hideUnwantedElements = (root) => {
    if (!(root instanceof Element)) return;
    const candidates = [root, ...root.querySelectorAll(
        'ytd-rich-section-renderer, ytd-rich-shelf-renderer, ' +
        'ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer, ' +
        'ytd-tab-renderer, ytd-pivot-button-renderer, ' +
        'ytd-thumbnail, ytd-moving-thumbnail-renderer, ytd-popup-container, ' +
        'ytd-mealbar-promo-renderer')];

    for (const element of candidates) {
      if (isFeatureSection(element) && blockedLabel.test(getFeatureLabel(element))) {
        element.hidden = true;
        element.inert = true;
        continue;
      }

      const card = element.closest(
          'ytd-thumbnail, ytd-moving-thumbnail-renderer, ytd-rich-item-renderer');
      if (!card || card.closest('#movie_player')) continue;
      for (const preview of card.querySelectorAll('video')) {
        preview.pause();
        preview.removeAttribute('autoplay');
        preview.muted = true;
        preview.hidden = true;
      }
    }
  };

  const pendingFeatureNodes = new Set();
  const captionTrackLists = new WeakSet();
  let featureProcessingFrame = 0;
  let uiObserversPaused = false;

  const disableCaptionTracksWhenOff = (video) => {
    const button = document.querySelector(
        '#movie_player .ytp-subtitles-button, ' +
        '#movie_player button[aria-label*="Captions"]');
    if (!button || button.getAttribute('aria-pressed') !== 'false') return;
    const tracks = video.textTracks;
    if (!tracks || typeof tracks.length !== 'number') return;
    for (let index = 0; index < tracks.length; index++) {
      const track = tracks[index];
      if (track) track.mode = 'disabled';
    }
  };

  const observeCaptionTracks = (root) => {
    const videos = [];
    if (root instanceof HTMLVideoElement) videos.push(root);
    if (root && root.querySelectorAll) {
      videos.push(...root.querySelectorAll('video'));
    }
    for (const video of videos) {
      const tracks = video.textTracks;
      if (!tracks || typeof tracks.length !== 'number') continue;
      if (!captionTrackLists.has(tracks)) {
        captionTrackLists.add(tracks);
        if (typeof tracks.addEventListener === 'function') {
          tracks.addEventListener('addtrack', () =>
            disableCaptionTracksWhenOff(video));
          tracks.addEventListener('change', () =>
            disableCaptionTracksWhenOff(video));
        }
      }
      disableCaptionTracksWhenOff(video);
    }
  };

  const processAddedElements = (mutations) => {
    if (uiObserversPaused) return;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node instanceof Element) pendingFeatureNodes.add(node);
      }
    }
    if (featureProcessingFrame || pendingFeatureNodes.size === 0) return;
    featureProcessingFrame = requestAnimationFrame(() => {
      featureProcessingFrame = 0;
      const roots = [...pendingFeatureNodes];
      pendingFeatureNodes.clear();
      for (const root of roots) {
        if (!root.isConnected) continue;
        hideUnwantedElements(root);
        observeThumbnailImages(root);
        observeCaptionTracks(root);
      }
    });
  };

  installFeatureStyles();
  hideUnwantedElements(document.documentElement);
  observeThumbnailImages(document);
  observeCaptionTracks(document);
  const featureObserver = new MutationObserver(processAddedElements);
  featureObserver.observe(document, {childList: true, subtree: true});

  const updateUiObserverPriority = () => {
    const pauseObservers = isFullscreenPlayback();
    if (pauseObservers === uiObserversPaused) return;
    uiObserversPaused = pauseObservers;
    if (pauseObservers) {
      featureObserver.disconnect();
      if (thumbnailObserver) thumbnailObserver.disconnect();
      if (featureProcessingFrame) cancelAnimationFrame(featureProcessingFrame);
      featureProcessingFrame = 0;
      pendingFeatureNodes.clear();
      return;
    }
    featureObserver.observe(document, {childList: true, subtree: true});
    observeThumbnailImages(document);
    observeCaptionTracks(document);
    hideUnwantedElements(document.documentElement);
  };

  for (const eventName of ['play', 'pause', 'ended']) {
    document.addEventListener(eventName, updateUiObserverPriority, true);
  }
  document.addEventListener('fullscreenchange', updateUiObserverPriority);
  document.addEventListener('webkitfullscreenchange', updateUiObserverPriority);
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) ||
        !event.target.closest(
            '#movie_player .ytp-subtitles-button, ' +
            '#movie_player button[aria-label*="Captions"]')) {
      return;
    }
    queueMicrotask(() => observeCaptionTracks(document));
  }, true);

  document.addEventListener('DOMContentLoaded', installFeatureStyles, {once: true});
  document.addEventListener('focusin', (event) => {
    if (uiObserversPaused) return;
    const card = event.target instanceof Element && event.target.closest(
        'ytd-thumbnail, ytd-moving-thumbnail-renderer, ytd-rich-item-renderer');
    if (!card || card.closest('#movie_player')) return;
    for (const preview of card.querySelectorAll('video')) {
      preview.pause();
      preview.removeAttribute('autoplay');
      preview.muted = true;
      preview.hidden = true;
    }
  }, true);

  // ---------------------------------------------------------------------------
  // Memory manager for 2 GB Smart TVs.
  //
  // Keeps a deep forward buffer (up to BUFFER_AHEAD_TARGET seconds), evicts
  // everything behind the playhead, recovers from QuotaExceededError and hints
  // thumbnails to decode asynchronously. Nothing here changes layout, colors,
  // transitions or animations.
  // ---------------------------------------------------------------------------
  const BUFFER_AHEAD_TARGET = 120;
  const BUFFER_AHEAD_HARD_CAP = BUFFER_AHEAD_TARGET * 2;
  const BUFFER_BEHIND_KEEP = 5;
  const BUFFER_BEHIND_TRIGGER = 8;

  const memoryStats = {
    bufferAhead: 0,
    maxBufferAhead: 0,
    bufferAheadTarget: BUFFER_AHEAD_TARGET,
    appendedBytes: 0,
    evictions: 0,
    quotaRecoveries: 0,
    orphanNodesRemoved: 0,
  };
  window.__tizentubeMemory = memoryStats;

  const trackedSourceBuffers = new Set();
  const sourceBufferOwners = new WeakMap();
  const trackedMediaSources = new WeakSet();
  const watchedVideos = new WeakSet();
  const quotaRetryPending = new WeakSet();

  const currentPlayerVideo = () => {
    for (const video of getPlayerVideos()) {
      if (Number.isFinite(video.currentTime) && video.readyState > 0) {
        return video;
      }
    }
    return null;
  };

  const bufferedAhead = (sourceBuffer, currentTime) => {
    const ranges = sourceBuffer.buffered;
    for (let index = 0; index < ranges.length; index++) {
      if (ranges.start(index) <= currentTime &&
          currentTime <= ranges.end(index)) {
        return ranges.end(index) - currentTime;
      }
    }
    return 0;
  };

  const evictPastBuffer = (sourceBuffer, video, keepBehind) => {
    if (!sourceBuffer || sourceBuffer.updating ||
        sourceBuffer.buffered.length === 0) {
      return false;
    }
    const currentTime = video ? video.currentTime : NaN;
    if (!Number.isFinite(currentTime)) return false;
    const lastEnd =
        sourceBuffer.buffered.end(sourceBuffer.buffered.length - 1);
    const removeEnd = Math.min(currentTime - keepBehind, lastEnd);
    if (removeEnd <= 0) return false;
    if (sourceBuffer.buffered.start(0) >= removeEnd) return false;
    try {
      sourceBuffer.remove(0, removeEnd);
      memoryStats.evictions += 1;
      return true;
    } catch (error) {
      return false;
    }
  };

  // Only drops data far beyond the forward window; never touches the first
  // BUFFER_AHEAD_TARGET seconds ahead of the playhead.
  const trimFarFuture = (sourceBuffer, video) => {
    if (!sourceBuffer || sourceBuffer.updating ||
        sourceBuffer.buffered.length === 0) {
      return;
    }
    const currentTime = video ? video.currentTime : NaN;
    if (!Number.isFinite(currentTime)) return;
    const lastEnd =
        sourceBuffer.buffered.end(sourceBuffer.buffered.length - 1);
    const keepUntil = currentTime + BUFFER_AHEAD_HARD_CAP;
    if (lastEnd <= keepUntil) return;
    try {
      sourceBuffer.remove(keepUntil, lastEnd);
      memoryStats.evictions += 1;
    } catch (error) {
      // Busy buffer; the next updateend retries.
    }
  };

  // Evicts the past only once more than BUFFER_BEHIND_TRIGGER seconds piled up
  // behind the playhead, leaving BUFFER_BEHIND_KEEP seconds for rewinding.
  const enforceBehindWindow = (sourceBuffer, video) => {
    if (!sourceBuffer || !video || sourceBuffer.buffered.length === 0) {
      return false;
    }
    const behind = video.currentTime - sourceBuffer.buffered.start(0);
    if (behind <= BUFFER_BEHIND_TRIGGER) return false;
    return evictPastBuffer(sourceBuffer, video, BUFFER_BEHIND_KEEP);
  };

  const evictAllPast = (video) => {
    for (const sourceBuffer of trackedSourceBuffers) {
      enforceBehindWindow(sourceBuffer, video);
    }
  };

  const watchVideo = (video) => {
    if (!video || watchedVideos.has(video)) return;
    watchedVideos.add(video);
    video.addEventListener('timeupdate', () => {
      if (uiObserversPaused) return;
      evictAllPast(video);
    }, {passive: true});
  };

  let originalAppendBuffer = null;

  const retryAppendAfterQuota = (sourceBuffer, data) => {
    if (quotaRetryPending.has(sourceBuffer)) return;
    quotaRetryPending.add(sourceBuffer);
    const video = currentPlayerVideo();
    const currentTime = video ? video.currentTime : NaN;
    const lastEnd = sourceBuffer.buffered.length > 0 ?
        sourceBuffer.buffered.end(sourceBuffer.buffered.length - 1) : 0;
    const removeEnd = Number.isFinite(currentTime) ?
        Math.min(currentTime - 1, lastEnd) : lastEnd;
    const retry = () => {
      quotaRetryPending.delete(sourceBuffer);
      if (!originalAppendBuffer) return;
      try {
        originalAppendBuffer.call(sourceBuffer, data);
      } catch (error) {
        // The player surfaces its own fatal error if the retry also fails.
      }
    };
    if (sourceBuffer.updating) {
      sourceBuffer.addEventListener('updateend', retry, {once: true});
      return;
    }
    if (removeEnd > 0) {
      try {
        sourceBuffer.remove(0, removeEnd);
        memoryStats.quotaRecoveries += 1;
        sourceBuffer.addEventListener('updateend', retry, {once: true});
        return;
      } catch (error) {
        // Fall through and retry the append directly.
      }
    }
    retry();
  };

  if (typeof SourceBuffer !== 'undefined' &&
      typeof SourceBuffer.prototype.appendBuffer === 'function') {
    originalAppendBuffer = SourceBuffer.prototype.appendBuffer;
    SourceBuffer.prototype.appendBuffer = function(data) {
      if (data && Number.isFinite(data.byteLength)) {
        memoryStats.appendedBytes += data.byteLength;
      }
      try {
        return originalAppendBuffer.call(this, data);
      } catch (error) {
        if (error && error.name === 'QuotaExceededError') {
          retryAppendAfterQuota(this, data);
          return undefined;
        }
        throw error;
      }
    };
  }

  if (typeof MediaSource !== 'undefined' &&
      typeof MediaSource.prototype.addSourceBuffer === 'function') {
    const originalAddSourceBuffer = MediaSource.prototype.addSourceBuffer;
    MediaSource.prototype.addSourceBuffer = function() {
      const sourceBuffer = originalAddSourceBuffer.apply(this, arguments);
      trackedSourceBuffers.add(sourceBuffer);
      sourceBufferOwners.set(sourceBuffer, this);
      if (!trackedMediaSources.has(this)) {
        trackedMediaSources.add(this);
        this.addEventListener('sourceclose', () => {
          for (const buffer of trackedSourceBuffers) {
            if (sourceBufferOwners.get(buffer) === this) {
              trackedSourceBuffers.delete(buffer);
            }
          }
        });
      }
      sourceBuffer.addEventListener('updateend', () => {
        const video = currentPlayerVideo();
        if (!video) return;
        const ahead = bufferedAhead(sourceBuffer, video.currentTime);
        memoryStats.bufferAhead = ahead;
        if (ahead > memoryStats.maxBufferAhead) {
          memoryStats.maxBufferAhead = ahead;
        }
        if (!enforceBehindWindow(sourceBuffer, video)) {
          trimFarFuture(sourceBuffer, video);
        }
      });
      sourceBuffer.addEventListener('error', () => {
        evictPastBuffer(sourceBuffer, currentPlayerVideo(), 1);
      });
      return sourceBuffer;
    };
  }

  for (const video of getPlayerVideos()) watchVideo(video);
  for (const eventName of ['play', 'loadedmetadata', 'playing']) {
    document.addEventListener(eventName, (event) => {
      if (event.target instanceof HTMLVideoElement) watchVideo(event.target);
    }, true);
  }

  // Thumbnails: decoding/loading are hints only, so layout, aspect ratio and
  // entry animations stay untouched. Offscreen sources keep being released by
  // the thumbnail observer above.
  const applyThumbnailHints = (root) => {
    if (!root || !root.querySelectorAll) return;
    const images = root instanceof HTMLImageElement ?
        [root] : root.querySelectorAll('img');
    for (const image of images) {
      if (image.closest('#movie_player')) continue;
      if (!image.hasAttribute('decoding')) {
        image.setAttribute('decoding', 'async');
      }
      if (!image.hasAttribute('loading')) {
        image.setAttribute('loading', 'lazy');
      }
    }
  };

  if (thumbnailObserver && typeof thumbnailObserver.observe === 'function') {
    const originalObserve = thumbnailObserver.observe.bind(thumbnailObserver);
    thumbnailObserver.observe = (target) => {
      applyThumbnailHints(target);
      return originalObserve(target);
    };
  }
  applyThumbnailHints(document);

  // Orphan DOM nodes: the YouTube TV SPA keeps hidden page containers around.
  // Cleanup runs only after a navigation settles, in idle time, and never
  // touches the player or the focused element.
  const ORPHAN_SELECTOR = [
    'ytlr-browse[hidden]',
    'ytlr-watch[hidden]',
    'ytlr-search[hidden]',
    'ytlr-channel[hidden]',
    'ytlr-playlist[hidden]',
    'ytlr-guide[hidden]',
    'ytd-browse[hidden]',
    'ytd-watch[hidden]',
    'ytd-search[hidden]',
  ].join(',');

  let orphanCleanupScheduled = false;
  const removeOrphanNodes = () => {
    let removed = 0;
    for (const element of document.querySelectorAll(ORPHAN_SELECTOR)) {
      if (removed >= 10) break;
      if (!element.isConnected || element.offsetParent !== null) continue;
      if (element.closest('#movie_player')) continue;
      if (element.contains(document.activeElement)) continue;
      element.remove();
      removed += 1;
    }
    memoryStats.orphanNodesRemoved += removed;
  };
  const scheduleOrphanCleanup = () => {
    if (orphanCleanupScheduled) return;
    orphanCleanupScheduled = true;
    setTimeout(() => {
      orphanCleanupScheduled = false;
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(removeOrphanNodes, {timeout: 1000});
      } else {
        removeOrphanNodes();
      }
    }, 1500);
  };
  for (const eventName of ['yt-navigate-finish', 'yt-page-data-updated']) {
    window.addEventListener(eventName, scheduleOrphanCleanup, {passive: true});
  }

  // ---------------------------------------------------------------------------
  // CPU/network layer: drops tracking traffic before it reaches the network and
  // throttles periodic tracker timers. requestAnimationFrame, input handling,
  // Leanback flags and hardware acceleration are left untouched.
  // ---------------------------------------------------------------------------
  const networkStats = {
    blockedRequests: 0,
    blockedBeacons: 0,
    throttledIntervals: 0,
    disabledFlags: 0,
  };
  window.__tizentubeNetwork = networkStats;

  const BLOCKED_HOSTS = new Set(['google.com']);
  // watchtime (history) and playback stats are explicitly allowed.
  const ALLOWED_STATS_PATH = /\/api\/stats\/(?:watchtime|playback)(?:\/|$)/i;
  const BLOCKED_PATH =
      /\/(?:api\/stats(?:\/|$)|youtubei\/v1\/log_event(?:\/|$)|ptracking(?:\/|$)|error_204(?:\/|$))/i;

  const isBlockedNetworkRequest = (input) => {
    const rawUrl = getRequestUrl(input);
    if (!rawUrl) return false;
    let url;
    try {
      url = new URL(rawUrl, location.href);
    } catch (error) {
      return false;
    }
    if (ALLOWED_STATS_PATH.test(url.pathname)) return false;
    if (BLOCKED_HOSTS.has(url.hostname)) return true;
    return BLOCKED_PATH.test(url.pathname);
  };

  const previousFetch = window.fetch;
  window.fetch = function(input, init) {
    if (isBlockedNetworkRequest(input)) {
      networkStats.blockedRequests += 1;
      return Promise.resolve(makeEmptyResponse());
    }
    return previousFetch.apply(this, arguments);
  };

  const previousXhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    const result = previousXhrOpen.apply(this, arguments);
    const state = xhrStates.get(this);
    if (state && !state.blocked && isBlockedNetworkRequest(url)) {
      state.blocked = true;
      networkStats.blockedRequests += 1;
    }
    return result;
  };

  if (typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function') {
    const originalSendBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function(url, data) {
      if (isBlockedNetworkRequest(url)) {
        networkStats.blockedBeacons += 1;
        return true;
      }
      return originalSendBeacon(url, data);
    };
  }

  // Diagnostic experiment flags are switched off by name; Leanback/UI/media
  // flags are preserved. Numbers are left alone: forcing batching counters to
  // zero would increase traffic instead of reducing it.
  const DIAGNOSTIC_FLAG = /(?:log|debug|trace|telemetry|metric|perf|qoe|beacon|ping|stats|heartbeat)/i;
  const PRESERVED_FLAG =
      /(?:leanback|tv|hardware|media|playback|codec|video|audio|ui|animation|touch|remote|spatial|hdr|drm|buffer|preload)/i;
  const PINNED_FLAGS = {
    // true would disable YouTube's lazy image loading and force every thumbnail
    // to decode eagerly, which fights the 2 GB memory budget.
    DISABLE_YT_IMG_DELAY_LOADING: false,
  };

  const sanitizeExperimentFlags = (flags) => {
    if (!flags || typeof flags !== 'object') return flags;
    for (const [key, value] of Object.entries(PINNED_FLAGS)) {
      if (key in flags && flags[key] !== value) {
        flags[key] = value;
        networkStats.disabledFlags += 1;
      }
    }
    for (const key of Object.keys(flags)) {
      if (key in PINNED_FLAGS || PRESERVED_FLAG.test(key)) continue;
      if (!DIAGNOSTIC_FLAG.test(key)) continue;
      if (typeof flags[key] !== 'boolean' || flags[key] === false) continue;
      flags[key] = false;
      networkStats.disabledFlags += 1;
    }
    return flags;
  };

  let ytcfgPatched = false;
  const applyYtcfgOverrides = () => {
    const ytcfg = window.ytcfg;
    if (ytcfg && typeof ytcfg.set === 'function' && !ytcfgPatched) {
      ytcfgPatched = true;
      const originalSet = ytcfg.set.bind(ytcfg);
      ytcfg.set = function(data) {
        if (data && typeof data === 'object' && data.EXPERIMENT_FLAGS) {
          sanitizeExperimentFlags(data.EXPERIMENT_FLAGS);
        }
        return originalSet(data);
      };
      const current = typeof ytcfg.get === 'function' ?
          ytcfg.get('EXPERIMENT_FLAGS') : null;
      if (current) {
        sanitizeExperimentFlags(current);
        try {
          originalSet({EXPERIMENT_FLAGS: current});
        } catch (error) {
          // Older ytcfg builds reject late writes; the local object is already
          // sanitized.
        }
      }
    }
    const ytConfig = window.yt && window.yt.config_;
    if (ytConfig && ytConfig.EXPERIMENT_FLAGS) {
      sanitizeExperimentFlags(ytConfig.EXPERIMENT_FLAGS);
    }
    return ytcfgPatched;
  };
  applyYtcfgOverrides();
  for (const delay of [0, 500, 1500, 3000]) {
    setTimeout(applyYtcfgOverrides, delay);
  }

  // Only periodic callbacks whose source looks like tracking are slowed down,
  // and small intervals are also stretched while the page is hidden.
  const TRACKER_TIMER =
      /(?:logEvent|sendLog|flushLog|ptracking|beacon|telemetry|heartbeat|metrics|qoe)/i;
  const originalSetInterval = window.setInterval;
  window.setInterval = function(handler, delay, ...args) {
    let effectiveDelay = delay === undefined ? 0 : Number(delay);
    if (typeof handler === 'function' && Number.isFinite(effectiveDelay) &&
        effectiveDelay > 0) {
      let source = '';
      try {
        source = Function.prototype.toString.call(handler);
      } catch (error) {
        source = '';
      }
      const isTracker = TRACKER_TIMER.test(source);
      const hidden = document.hidden === true;
      if (isTracker || (hidden && effectiveDelay < 1000)) {
        const throttled = Math.min(effectiveDelay * 4, 60000);
        if (throttled > effectiveDelay) {
          effectiveDelay = throttled;
          networkStats.throttledIntervals += 1;
        }
      }
    }
    return originalSetInterval.call(this, handler, effectiveDelay, ...args);
  };

  // ---------------------------------------------------------------------------
  // TizenTube TV extras: OLED theme, resume bars, PT-BR labels, best quality,
  // Premium removal and lighter motion. Each extra is idempotent (window.__tt_*)
  // and isolated in try/catch so a failure can never break the page.
  // ---------------------------------------------------------------------------
  const TT_PROGRESS_KEY = 'tt_watch_progress';
  const TT_QUALITY_ORDER = [
    'highres', 'hd2160', 'hd1440', 'hd1080', 'hd720', 'large', 'medium', 'small',
  ];
  const TT_PREMIUM_PATTERNS = [
    /youtube\s+premium/i,
    /assinar\s+o\s+youtube\s+premium/i,
    /seja\s+premium/i,
    /get\s+youtube\s+premium/i,
    /experimente\s+(?:o\s+)?premium/i,
    /try\s+premium/i,
  ];
  const TT_PT_BR = {
    'TizenTube Settings': 'Configurações do TizenTube',
    'TizenTube settings': 'Configurações do TizenTube',
    'Enable AdBlock': 'Ativar Bloqueador de Anúncios',
    'Enable Adblock': 'Ativar Bloqueador de Anúncios',
    'Enable SponsorBlock': 'Ativar SponsorBlock (Pular Patrocínios)',
    'Enable DeArrow': 'Ativar DeArrow',
    'Enable Return YouTube Dislike': 'Mostrar Dislikes',
    'Hide Shorts': 'Ocultar Shorts',
    'Return YouTube Dislike': 'Mostrar Dislikes',
    'Video Quality': 'Qualidade de Vídeo',
    'Video quality': 'Qualidade de Vídeo',
    'SponsorBlock': 'SponsorBlock (Pular Patrocínios)',
    'AdBlock': 'Bloqueador de Anúncios',
    'Adblock': 'Bloqueador de Anúncios',
    'Enabled': 'Ativado',
    'Disabled': 'Desativado',
    'Enable': 'Ativar',
    'Disable': 'Desativar',
    'Save': 'Salvar',
    'Close': 'Fechar',
    'Back': 'Voltar',
    'Restart': 'Reiniciar',
    'Cancel': 'Cancelar',
    'Auto': 'Automático',
    'Automatic': 'Automático',
    'Subtitles': 'Legendas',
    'Subtitles/CC': 'Legendas/CC',
    'Speed': 'Velocidade',
    'Playback speed': 'Velocidade de reprodução',
    'About': 'Sobre',
    'General': 'Geral',
    'Player': 'Reprodutor',
    'UI': 'Interface',
    'Appearance': 'Aparência',
    'Theme': 'Tema',
    'Dark': 'Escuro',
    'Light': 'Claro',
    'On': 'Ligado',
    'Off': 'Desligado',
    'Reset': 'Redefinir',
    'Reset settings': 'Redefinir configurações',
    'Version': 'Versão',
    'Language': 'Idioma',
    'DeArrow': 'DeArrow (Títulos e Miniaturas)',
    'Block ads': 'Bloquear anúncios',
    'Skip sponsors': 'Pular patrocinadores',
    'Autoplay': 'Reprodução automática',
    'Auto play': 'Reprodução automática',
    'Play next': 'Reproduzir próximo',
    'History': 'Histórico',
    'Search': 'Pesquisar',
    'Home': 'Início',
    'Settings': 'Configurações',
    'Skip sponsor segments automatically.':
        'Pula trechos de patrocínio automaticamente.',
    'Blocks ads shown by YouTube.': 'Bloqueia anúncios exibidos pelo YouTube.',
    'Choose the default video quality.': 'Escolha a qualidade de vídeo padrão.',
  };

  const ttSafe = (fn) => {
    try {
      fn();
    } catch (error) {
    }
  };

  const ttNormalize = (value) =>
    String(value == null ? '' : value).replace(/\s+/g, ' ').trim();

  const TT_PT_BR_PHRASES = Object.keys(TT_PT_BR)
      .filter((key) => key.includes(' '))
      .sort((a, b) => b.length - a.length);

  const ttTranslateString = (value) => {
    if (!value) return value;
    const trimmed = value.trim();
    if (!trimmed) return value;
    if (Object.prototype.hasOwnProperty.call(TT_PT_BR, trimmed)) {
      return value.split(trimmed).join(TT_PT_BR[trimmed]);
    }
    let result = value;
    for (const key of TT_PT_BR_PHRASES) {
      if (result.includes(key)) {
        result = result.split(key).join(TT_PT_BR[key]);
      }
    }
    return result;
  };

  const ttObservedIframes = new WeakSet();
  const ttTranslateIframe = (iframe) => {
    try {
      const doc = iframe.contentDocument ||
          (iframe.contentWindow && iframe.contentWindow.document);
      if (!doc || !doc.body) return;
      if (!doc.__tt_observer_attached) {
        doc.__tt_observer_attached = true;
        try {
          const view = doc.defaultView || window;
          const ObserverCtor = view.MutationObserver || MutationObserver;
          const observer = new ObserverCtor(() => {
            translateAllSettings(doc.body);
          });
          observer.observe(doc.body, {
            childList: true,
            subtree: true,
            characterData: true,
          });
        } catch (error) {
        }
      }
      translateAllSettings(doc.body);
    } catch (error) {
    }
  };

  const ttBindIframe = (iframe) => {
    if (!iframe || ttObservedIframes.has(iframe)) return;
    ttObservedIframes.add(iframe);
    ttTranslateIframe(iframe);
    try {
      iframe.addEventListener('load', () => ttTranslateIframe(iframe));
    } catch (error) {
    }
  };

  const translateAllSettings = (root) => {
    if (!root) return;
    try {
      if (root.nodeType === 1 && root.tagName === 'IFRAME') {
        ttBindIframe(root);
      }
      if (root.nodeType === 3) {
        const translated = ttTranslateString(root.nodeValue);
        if (translated !== root.nodeValue) root.nodeValue = translated;
        return;
      }
      if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) {
        return;
      }
      if (root.nodeType === 1 && root.shadowRoot) {
        translateAllSettings(root.shadowRoot);
      }
      const ownerDocument = root.ownerDocument || document;
      const walker =
          ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let node = walker.nextNode();
      while (node) {
        const translated = ttTranslateString(node.nodeValue);
        if (translated !== node.nodeValue) node.nodeValue = translated;
        node = walker.nextNode();
      }
      const elements = root.querySelectorAll ? root.querySelectorAll('*') : [];
      for (const element of elements) {
        for (const attribute of ['aria-label', 'title', 'placeholder']) {
          const current = element.getAttribute(attribute);
          if (!current) continue;
          const translated = ttTranslateString(current);
          if (translated !== current) element.setAttribute(attribute, translated);
        }
        if (element.shadowRoot) translateAllSettings(element.shadowRoot);
        if (element.tagName === 'IFRAME') ttBindIframe(element);
      }
    } catch (error) {
    }
  };

  const ttWalk = (root, callback) => {
    if (!root) return;
    try {
      if (root.nodeType === 1) {
        if (root.shadowRoot) ttWalk(root.shadowRoot, callback);
        callback(root);
      }
      const elements = root.querySelectorAll ? root.querySelectorAll('*') : [];
      for (const element of elements) {
        callback(element);
        if (element.shadowRoot) ttWalk(element.shadowRoot, callback);
      }
    } catch (error) {
    }
  };

  const ttObservedShadowRoots = new WeakSet();
  const ttObserveShadowRoot = (shadowRoot) => {
    if (!shadowRoot || ttObservedShadowRoots.has(shadowRoot)) return;
    ttObservedShadowRoots.add(shadowRoot);
    translateAllSettings(shadowRoot);
    try {
      const observer = new MutationObserver(() => {
        translateAllSettings(shadowRoot);
      });
      observer.observe(shadowRoot, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    } catch (error) {
    }
  };

  const ttScanShadowRoots = (root) => {
    if (!root) return;
    if (root.nodeType === 1 && root.shadowRoot) {
      ttObserveShadowRoot(root.shadowRoot);
    }
    const elements = root.querySelectorAll ? root.querySelectorAll('*') : [];
    for (const element of elements) {
      if (element.shadowRoot) ttObserveShadowRoot(element.shadowRoot);
    }
  };

  const ttCurrentVideoId = () => {
    try {
      const player = document.getElementById('movie_player') ||
          document.querySelector('.html5-video-player');
      if (player && typeof player.getVideoData === 'function') {
        const data = player.getVideoData();
        if (data && typeof data.video_id === 'string' && data.video_id) {
          return data.video_id;
        }
      }
    } catch (error) {
    }
    try {
      const match = location.href.match(/[?&#]v=([A-Za-z0-9_-]{6,})/);
      if (match) return match[1];
    } catch (error) {
    }
    try {
      for (const video of document.querySelectorAll('video')) {
        const poster = video.poster || '';
        const posterMatch = poster.match(/\/vi\/([A-Za-z0-9_-]{11})\//);
        if (posterMatch) return posterMatch[1];
        const source = video.currentSrc || video.src || '';
        const sourceMatch = source.match(/\/vi\/([A-Za-z0-9_-]{11})\//);
        if (sourceMatch) return sourceMatch[1];
      }
    } catch (error) {
    }
    return '';
  };

  const ttReadProgress = () => {
    try {
      const raw = localStorage.getItem(TT_PROGRESS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
      return {};
    }
  };

  const ttWriteProgress = (map) => {
    try {
      const entries = Object.entries(map)
          .filter((entry) => entry[1] &&
              Number(entry[1].updated || entry[1].t || 0) > 0)
          .sort((a, b) =>
            Number(b[1].updated || b[1].t || 0) -
            Number(a[1].updated || a[1].t || 0))
          .slice(0, 200);
      localStorage.setItem(
          TT_PROGRESS_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch (error) {
    }
  };

  const ttEntryTime = (entry) => {
    if (!entry) return 0;
    const value = entry.time != null ? entry.time : entry.t;
    return Number(value) || 0;
  };

  const ttEntryPct = (entry) => {
    if (!entry) return 0;
    const value = entry.pct != null ? entry.pct : entry.p;
    return Number(value) || 0;
  };

  const ttPlayerVideos = () => {
    const videos = [...document.querySelectorAll(
        '#movie_player video, video.html5-main-video')];
    if (videos.length) return videos;
    return [...document.querySelectorAll('video')];
  };

  const ttSaveProgress = (video, force) => {
    try {
      if (!video) return;
      const id = ttCurrentVideoId();
      if (!id || !Number.isFinite(video.duration) || video.duration <= 0) return;
      const now = Date.now();
      if (!force && now - (video.__tt_last_save || 0) < 5000) return;
      video.__tt_last_save = now;
      const time = Number(video.currentTime) || 0;
      const duration = Number(video.duration) || 0;
      if (!(time > 0) || !(duration > 0)) return;
      const pct = Math.min(100, Math.max(0, (time / duration) * 100));
      const map = ttReadProgress();
      map[id] = {
        time: Math.round(time * 100) / 100,
        duration: Math.round(duration * 100) / 100,
        pct: Math.round(pct * 10) / 10,
        updated: now,
      };
      ttWriteProgress(map);
    } catch (error) {
    }
  };

  let ttAppliedVideoId = '';
  const ttMaybeResume = (video) => {
    try {
      if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
        return;
      }
      const id = ttCurrentVideoId();
      if (!id || ttAppliedVideoId === id) return;
      const entry = ttReadProgress()[id];
      const time = ttEntryTime(entry);
      const pct = ttEntryPct(entry);
      if (!(time > 5) || !(pct < 95)) return;
      if (Math.abs((Number(video.currentTime) || 0) - time) >= 1) {
        video.currentTime = time;
        ttAppliedVideoId = id;
      }
    } catch (error) {
    }
  };

  const installOledTheme = () => {
    if (window.__tt_oled_theme) return;
    window.__tt_oled_theme = true;
    const style = document.createElement('style');
    style.id = 'tt-oled-theme';
    style.textContent = `
      html, body, ytlr-app, ytlr-browse-renderer, ytlr-guide-response,
      ytlr-guide, ytlr-guide-renderer, ytlr-guide-entry-renderer,
      ytlr-search-page, ytlr-search, ytlr-search-results,
      ytlr-settings-page, ytlr-settings-container, ytlr-settings-renderer,
      ytlr-shelf-renderer, ytlr-section-list-renderer, ytlr-tv-surfaces,
      ytlr-page-container, ytlr-content-rows, ytlr-main, ytlr-content,
      ytlr-loading, ytlr-loading-screen, ytlr-spinner, ytlr-progress-bar,
      [class*="skeleton"], [class*="shimmer"], [class*="loading"],
      [class*="spinner"], [role="navigation"], [role="main"], [role="menu"],
      [role="dialog"] {
        background-color: #000000 !important;
      }
      video, ytlr-watch-page, ytlr-watch-page #player-container,
      ytlr-watch-page .player-container, ytlr-player, #player-container,
      .player-container, #movie_player, .html5-video-player,
      .html5-video-container {
        background: transparent !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  };

  const installSmoothTransitions = () => {
    if (window.__tt_motion) return;
    window.__tt_motion = true;
    const style = document.createElement('style');
    style.id = 'tt-motion';
    style.textContent = `
      ytlr-tv-surfaces, ytlr-shelf-renderer, ytlr-grid-renderer,
      ytlr-tile-renderer, ytlr-thumbnail, ytlr-video-with-context-renderer,
      ytlr-button, ytlr-icon-button, [role="button"],
      [tabindex]:not([tabindex="-1"]) {
        transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1),
                    opacity 140ms cubic-bezier(0.22, 1, 0.36, 1),
                    background-color 140ms linear !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  };

  const ttBindVideo = () => {
    for (const video of ttPlayerVideos()) {
      const currentId = ttCurrentVideoId();
      if (currentId && video.__tt_video_id &&
          video.__tt_video_id !== currentId) {
        ttAppliedVideoId = '';
      }
      if (currentId) video.__tt_video_id = currentId;
      if (video.__tt_progress_bound) {
        ttMaybeResume(video);
        continue;
      }
      video.__tt_progress_bound = true;
      video.addEventListener('timeupdate', () => ttSaveProgress(video, false),
          {passive: true});
      video.addEventListener('pause', () => ttSaveProgress(video, true));
      video.addEventListener('ended', () => ttSaveProgress(video, true));
      video.addEventListener('loadedmetadata', () => ttMaybeResume(video));
      video.addEventListener('playing', () => ttMaybeResume(video));
      ttMaybeResume(video);
    }
  };

  const installWatchProgress = () => {
    if (window.__tt_progress) return;
    window.__tt_progress = true;
    ttBindVideo();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      for (const video of ttPlayerVideos()) ttSaveProgress(video, true);
    });
    document.addEventListener('keydown', (event) => {
      if (!event || (event.key !== 'Escape' && event.key !== 'Backspace' &&
          event.keyCode !== 27 && event.keyCode !== 8)) {
        return;
      }
      for (const video of ttPlayerVideos()) ttSaveProgress(video, true);
      ttAppliedVideoId = '';
    }, true);
    for (const eventName of [
      'yt-navigate-start', 'yt-navigate-finish', 'yt-page-data-updated',
      'beforeunload', 'pagehide',
    ]) {
      window.addEventListener(eventName, () => {
        for (const video of ttPlayerVideos()) ttSaveProgress(video, true);
        ttAppliedVideoId = '';
      }, {passive: true});
    }
  };

  const TT_CARD_SELECTOR = [
    'ytlr-tile-renderer',
    'ytlr-compact-video-renderer',
    'ytlr-grid-video-renderer',
    'ytlr-thumbnail',
    'ytlr-video-with-context-renderer',
    'ytlr-media-item-renderer',
    'a[href*="v="]',
    '[data-video-id]',
  ].join(',');

  const ttVideoIdFromCard = (card) => {
    try {
      const direct = card.getAttribute &&
          (card.getAttribute('data-video-id') ||
           card.getAttribute('data-videoId'));
      if (direct && /^[A-Za-z0-9_-]{6,}$/.test(direct)) return direct;
      for (const property of ['data', '__data']) {
        const data = card[property];
        if (!data || typeof data !== 'object') continue;
        const id = data.videoId || data.video_id || data.contentId ||
            (data.videoRenderer && data.videoRenderer.videoId) ||
            (data.compactVideoRenderer && data.compactVideoRenderer.videoId) ||
            (data.gridVideoRenderer && data.gridVideoRenderer.videoId);
        if (typeof id === 'string' && /^[A-Za-z0-9_-]{6,}$/.test(id)) {
          return id;
        }
      }
      const href = card.getAttribute && card.getAttribute('href');
      if (href) {
        const url = new URL(href, location.href);
        const param = url.searchParams.get('v');
        const hash = url.hash.match(/[?&]v=([A-Za-z0-9_-]{6,})/);
        if (param) return param;
        if (hash) return hash[1];
      }
      const image = card.querySelector &&
          card.querySelector('img[src*="/vi/"], img[srcset*="/vi/"]');
      if (image) {
        const source = image.getAttribute('src') ||
            image.getAttribute('srcset') || '';
        const match = source.match(/\/vi\/([A-Za-z0-9_-]{11})\//);
        if (match) return match[1];
      }
      const nodes = [card, ...(card.querySelectorAll ?
          card.querySelectorAll('*') : [])];
      for (const node of nodes) {
        const inline = node.style && node.style.backgroundImage;
        const inlineMatch = inline && inline.match(/\/vi\/([A-Za-z0-9_-]{11})\//);
        if (inlineMatch) return inlineMatch[1];
        try {
          const computed = getComputedStyle(node).backgroundImage;
          const computedMatch = computed &&
              computed.match(/\/vi\/([A-Za-z0-9_-]{11})\//);
          if (computedMatch) return computedMatch[1];
        } catch (error) {
        }
      }
    } catch (error) {
    }
    return '';
  };

  const ttDirectChild = (card, className) => {
    for (const child of card.children) {
      if (child.classList && child.classList.contains(className)) return child;
    }
    return null;
  };

  const ttRenderProgress = (card, percent) => {
    try {
      let track = ttDirectChild(card, 'tt-progress-track');
      let bar = ttDirectChild(card, 'tt-red-progress');
      if (!(percent >= 2)) {
        if (track) track.remove();
        if (bar) bar.remove();
        return;
      }
      if (getComputedStyle(card).position === 'static') {
        card.style.position = 'relative';
      }
      if (!track) {
        track = document.createElement('div');
        track.className = 'tt-progress-track';
        track.style.position = 'absolute';
        track.style.bottom = '0';
        track.style.left = '0';
        track.style.height = '4px';
        track.style.width = '100%';
        track.style.background = 'rgba(255,255,255,0.25)';
        track.style.zIndex = '998';
        track.style.pointerEvents = 'none';
        card.appendChild(track);
      }
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'tt-red-progress';
        bar.style.position = 'absolute';
        bar.style.bottom = '0';
        bar.style.left = '0';
        bar.style.height = '4px';
        bar.style.background = '#FF0000';
        bar.style.zIndex = '999';
        bar.style.pointerEvents = 'none';
        card.appendChild(bar);
      }
      bar.style.width = Math.min(100, Math.max(0, percent)) + '%';
    } catch (error) {
    }
  };

  const ttDecorateThumbnails = () => {
    try {
      const cards = document.querySelectorAll(TT_CARD_SELECTOR);
      if (!cards.length) return;
      const progress = ttReadProgress();
      for (const card of cards) {
        const outer = card.closest(
            'ytlr-tile-renderer, ytlr-compact-video-renderer, ' +
            'ytlr-grid-video-renderer, ytlr-video-with-context-renderer, ' +
            'ytlr-media-item-renderer');
        if (outer && outer !== card) continue;
        const id = ttVideoIdFromCard(card);
        const entry = id ? progress[id] : null;
        const percent = entry ? ttEntryPct(entry) : 0;
        ttRenderProgress(card, percent >= 2 ? Math.min(100, percent) : 0);
      }
    } catch (error) {
    }
  };

  const installQualityBoost = () => {
    if (window.__tt_quality) return;
    window.__tt_quality = true;
    const applied = new Set();
    const apply = (attempt) => {
      try {
        const player = document.getElementById('movie_player') ||
            document.querySelector('.html5-video-player');
        if (!player) {
          if (attempt < 4) setTimeout(() => apply(attempt + 1), 500);
          return;
        }
        const id = ttCurrentVideoId() || 'current';
        if (applied.has(id)) return;
        const levels = typeof player.getAvailableQualityLevels === 'function' ?
            player.getAvailableQualityLevels() : null;
        if (!levels || !levels.length) {
          if (attempt < 4) setTimeout(() => apply(attempt + 1), 500);
          return;
        }
        const best = TT_QUALITY_ORDER.find(
            (level) => levels.indexOf(level) !== -1) || levels[0];
        if (typeof player.setPlaybackQualityRange === 'function') {
          player.setPlaybackQualityRange(best, best);
        }
        if (typeof player.setPlaybackQuality === 'function') {
          player.setPlaybackQuality(best);
        }
        applied.add(id);
        if (applied.size > 100) applied.clear();
      } catch (error) {
      }
    };
    for (const eventName of ['loadedmetadata', 'playing', 'play']) {
      document.addEventListener(eventName, () => apply(0), true);
    }
    setInterval(() => {
      if (ttCurrentVideoId()) apply(0);
    }, 1000);
  };

  const ttSettingsRoots = () => document.querySelectorAll(
      'ytlr-settings-page, ytlr-settings-container, ytlr-settings-renderer, ' +
      'ytlr-settings, tp-yt-paper-dialog, [role="dialog"], ' +
      '[data-tizentube-settings], .tizentube-settings, ' +
      '[data-tizentube], .tizentube, [id*="tizentube" i], ' +
      '[class*="tizentube" i]');

  const ttTranslate = () => {
    try {
      let found = false;
      for (const root of ttSettingsRoots()) {
        translateAllSettings(root);
        ttScanShadowRoots(root);
        found = true;
      }
      if (!found && !document.querySelector('iframe')) return;
      if (document.body) translateAllSettings(document.body);
    } catch (error) {
    }
  };

  const ttHidePremium = () => {
    try {
      for (const root of ttSettingsRoots()) {
        ttWalk(root, (element) => {
          const text = ttNormalize(element.textContent);
          if (!text || !TT_PREMIUM_PATTERNS.some((re) => re.test(text))) {
            return;
          }
          for (const child of element.children) {
            if (TT_PREMIUM_PATTERNS.some(
                (re) => re.test(ttNormalize(child.textContent)))) {
              return;
            }
          }
          element.setAttribute('data-tt-premium-hidden', '');
          element.style.setProperty('display', 'none', 'important');
        });
      }
    } catch (error) {
    }
  };

  const TT_KEEP_GUIDE =
      /^(?:pesquisar|search|início|inicio|home|inscrições|inscricoes|subscriptions|biblioteca|library)$/i;
  const TT_SHORTS_GUIDE = /^shorts$/i;

  const ttHideShortsGuide = () => {
    try {
      const entries = document.querySelectorAll(
          'ytlr-guide-entry-renderer, ytd-guide-entry-renderer, ' +
          'ytd-mini-guide-entry-renderer, ytlr-guide-entry');
      for (const entry of entries) {
        const label = ttNormalize(
            entry.getAttribute('aria-label') || entry.getAttribute('title') ||
            entry.textContent || '');
        if (!label) continue;
        if (TT_KEEP_GUIDE.test(label)) {
          entry.removeAttribute('data-tt-shorts-hidden');
          entry.style.removeProperty('display');
          entry.hidden = false;
          entry.inert = false;
          entry.removeAttribute('aria-hidden');
          continue;
        }
        if (!TT_SHORTS_GUIDE.test(label)) continue;
        entry.setAttribute('data-tt-shorts-hidden', '');
        entry.style.setProperty('display', 'none', 'important');
        entry.hidden = true;
        entry.inert = true;
        entry.setAttribute('aria-hidden', 'true');
        entry.setAttribute('tabindex', '-1');
        for (const focusable of entry.querySelectorAll(
            'a, button, [tabindex], [role="button"]')) {
          focusable.setAttribute('tabindex', '-1');
        }
      }
    } catch (error) {
    }
  };

  document.addEventListener('focusin', (event) => {
    const entry = event.target instanceof Element &&
        event.target.closest('[data-tt-shorts-hidden]');
    if (!entry) return;
    const fallback = document.querySelector(
        'ytlr-guide-entry-renderer:not([data-tt-shorts-hidden]), ' +
        'ytd-guide-entry-renderer:not([data-tt-shorts-hidden])');
    if (fallback && typeof fallback.focus === 'function') {
      try {
        fallback.focus();
      } catch (error) {
      }
    }
  }, true);

  const installHideStyles = () => {
    if (document.getElementById('tt-hide-styles')) return;
    const style = document.createElement('style');
    style.id = 'tt-hide-styles';
    style.textContent = `
      [data-tt-premium-hidden],
      [data-tt-update-hidden],
      [data-tt-shorts-hidden] {
        display: none !important;
      }
      ytlr-settings-page [aria-label*="Premium" i],
      ytlr-settings-page [title*="Premium" i],
      [role="dialog"] [aria-label*="Premium" i],
      [role="dialog"] [title*="Premium" i] {
        display: none !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  };

  const installSettingsExtras = () => {
    if (window.__tt_settings) return;
    window.__tt_settings = true;
    installHideStyles();
    let timer = 0;
    const run = () => {
      timer = 0;
      ttDecorateThumbnails();
      ttTranslate();
      ttHidePremium();
      ttHideShortsGuide();
      ttHideUpdatePrompts();
      ttBindVideo();
    };
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(run, 150);
    };
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          translateAllSettings(node);
          ttScanShadowRoots(node);
        }
      }
      schedule();
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    window.__tt_observer = observer;
    window.__tt_interval = setInterval(run, 1000);
    ttScanShadowRoots(document);
    run();
  };

  // ---------------------------------------------------------------------------
  // Update prompts: neutralise version checks on the wire and in the UI.
  // ---------------------------------------------------------------------------
  const TT_OWN_SCRIPT_RE =
      /raw\.githubusercontent\.com\/enzoeduardo579-sys\/TizenTubeCobalt\//i;
  const TT_UPDATE_RES = [
    /api\.github\.com\/repos\/reisxd\//i,
    /\/releases\/latest(?:[?#]|$|\/)/i,
    /\/(?:version|update)\.json(?:[?#]|$)/i,
    /check[-_]?update/i,
    /update[-_]?check/i,
  ];
  const TT_UPDATE_TEXT = [
    /update available/i,
    /new version/i,
    /atualizaç(?:ão|ao) disponível/i,
    /nova versão/i,
    /atualizar o youtube/i,
    /update youtube/i,
    /unsupported browser/i,
    /navegador incompatível/i,
    /download update/i,
  ];
  const TT_DISMISS_TEXT = [
    /^agora não$/i,
    /^not now$/i,
    /^dismiss$/i,
    /^ignorar$/i,
    /^fechar$/i,
    /^later$/i,
    /^close$/i,
  ];

  const ttIsUpdateRequest = (input) => {
    try {
      const raw = typeof input === 'string' ? input :
          input && typeof input.url === 'string' ? input.url : '';
      if (!raw) return false;
      if (TT_OWN_SCRIPT_RE.test(raw)) return false;
      return TT_UPDATE_RES.some((re) => re.test(raw));
    } catch (error) {
      return false;
    }
  };

  const installNoUpdateNetwork = () => {
    if (window.__tt_no_update_installed) return;
    window.__tt_no_update_installed = true;

    const previousFetch = window.fetch;
    window.fetch = function(input, init) {
      if (ttIsUpdateRequest(input)) {
        return Promise.resolve(new Response('{}', {
          status: 200,
          statusText: 'OK',
          headers: {'Content-Type': 'application/json'},
        }));
      }
      return previousFetch.apply(this, arguments);
    };

    const previousOpen = XMLHttpRequest.prototype.open;
    const previousSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(method, url) {
      this.__tt_update_blocked = ttIsUpdateRequest(url);
      this.__tt_update_url = this.__tt_update_blocked ? String(url) : '';
      if (this.__tt_update_blocked) return undefined;
      return previousOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function() {
      if (!this.__tt_update_blocked) {
        return previousSend.apply(this, arguments);
      }
      const xhr = this;
      setTimeout(() => {
        try {
          const body = xhr.responseType === 'json' ? {} : '{}';
          const define = (name, value) => Object.defineProperty(xhr, name, {
            configurable: true,
            get: () => value,
          });
          define('readyState', 4);
          define('status', 200);
          define('statusText', 'OK');
          define('responseURL', xhr.__tt_update_url || '');
          define('responseText', '{}');
          define('response', body);
          xhr.dispatchEvent(new Event('readystatechange'));
          xhr.dispatchEvent(new Event('load'));
          xhr.dispatchEvent(new Event('loadend'));
        } catch (error) {
        }
      }, 0);
      return undefined;
    };
  };

  const ttHideUpdatePrompts = () => {
    try {
      const candidates = document.querySelectorAll(
          '[role="dialog"], tp-yt-paper-dialog, ytlr-dialog, [class*="dialog"], ' +
          '[class*="modal"], [class*="toast"], [class*="banner"], [class*="promo"]');
      for (const element of candidates) {
        const text = ttNormalize(element.textContent);
        if (!text || !TT_UPDATE_TEXT.some((re) => re.test(text))) continue;
        let childMatches = false;
        for (const child of element.children) {
          if (TT_UPDATE_TEXT.some(
              (re) => re.test(ttNormalize(child.textContent)))) {
            childMatches = true;
            break;
          }
        }
        if (childMatches) continue;
        element.setAttribute('data-tt-update-hidden', '');
        element.style.setProperty('display', 'none', 'important');
        let dismissed = false;
        for (const button of element.querySelectorAll(
            '[role="button"], button')) {
          const label = ttNormalize(button.textContent);
          if (!TT_DISMISS_TEXT.some((re) => re.test(label))) continue;
          try {
            button.click();
            dismissed = true;
          } catch (error) {
          }
          break;
        }
        if (!dismissed) {
          const focusable = document.querySelector(
              'ytlr-tile-renderer, ytlr-browse-renderer [tabindex], ' +
              'ytlr-guide-entry-renderer:not([data-tt-shorts-hidden]), ' +
              'ytlr-browse-renderer a');
          if (focusable && typeof focusable.focus === 'function') {
            try {
              focusable.focus();
            } catch (error) {
            }
          }
        }
      }
    } catch (error) {
    }
  };

  const installUserAgentGuard = () => {
    if (window.__tt_ua) return;
    window.__tt_ua = true;
    try {
      const ua = navigator.userAgent || '';
      const chrome = ua.match(/Chrome\/(\d+)/);
      const cobalt = ua.match(/Cobalt\/(\d+)/);
      const chromeMajor = chrome ? Number(chrome[1]) : 0;
      const cobaltMajor = cobalt ? Number(cobalt[1]) : 0;
      if (!chrome || chromeMajor >= 110 || cobaltMajor >= 22) return;
      const modern = ua.replace(/Chrome\/\d+(?:\.\d+)*/, 'Chrome/120.0.0.0');
      Object.defineProperty(navigator, 'userAgent', {
        configurable: true,
        get: () => modern,
      });
    } catch (error) {
    }
  };

  const installTvExtras = () => {
    if (window.__tt_extras) return;
    window.__tt_extras = true;
    ttSafe(installNoUpdateNetwork);
    ttSafe(installUserAgentGuard);
    ttSafe(installOledTheme);
    ttSafe(installSmoothTransitions);
    ttSafe(installWatchProgress);
    ttSafe(installQualityBoost);
    ttSafe(installSettingsExtras);
  };

  installTvExtras();
  } catch (error) {
  }
})();
