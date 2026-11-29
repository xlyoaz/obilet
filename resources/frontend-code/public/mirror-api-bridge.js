(function () {
  'use strict';

  var UPSTREAM_HTTPS = 'https://www.obilet.com';
  var UPSTREAM_HOST = 'www.obilet.com';

  function rewriteUrl(url) {
    if (url == null || url === '') return url;
    if (typeof url !== 'string') return url;
    if (url.indexOf(UPSTREAM_HTTPS) === 0) {
      return window.location.origin + url.slice(UPSTREAM_HTTPS.length);
    }
    if (url.indexOf('//' + UPSTREAM_HOST + '/') === 0) {
      return window.location.protocol + '//' + window.location.host + url.slice(('//' + UPSTREAM_HOST).length);
    }
    return url;
  }

  function navUrl(url) {
    var l = typeof url === 'string' && window.__mirrorLocal && window.__mirrorLocal(url);
    return l || rewriteUrl(url);
  }

  var xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    var args = Array.prototype.slice.call(arguments);
    args[1] = rewriteUrl(url);
    return xhrOpen.apply(this, args);
  };

  if (typeof window.fetch === 'function') {
    var nativeFetch = window.fetch;
    window.fetch = function (input, init) {
      if (typeof input === 'string') {
        input = rewriteUrl(input);
      } else if (input && input.url) {
        input = new Request(rewriteUrl(input.url), input);
      }
      return nativeFetch.call(this, input, init);
    };
  }

  // Eski kod: location.replace('https://www.obilet.com/...')
  var proto = window.Location && window.Location.prototype;
  if (proto) {
    var hrefDesc = Object.getOwnPropertyDescriptor(proto, 'href');
    if (hrefDesc && hrefDesc.set) {
      Object.defineProperty(window.location, 'href', {
        configurable: true,
        enumerable: true,
        get: function () {
          return hrefDesc.get.call(window.location);
        },
        set: function (v) {
          hrefDesc.set.call(window.location, navUrl(v));
        },
      });
    }
    var nativeReplace = proto.replace;
    proto.replace = function (url) {
      return nativeReplace.call(this, navUrl(url));
    };
    var nativeAssign = proto.assign;
    proto.assign = function (url) {
      return nativeAssign.call(this, navUrl(url));
    };
  }
})();