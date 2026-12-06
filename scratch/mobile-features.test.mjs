var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/@capacitor/core/dist/index.cjs.js
var require_index_cjs = __commonJS({
  "node_modules/@capacitor/core/dist/index.cjs.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.ExceptionCode = void 0;
    (function(ExceptionCode) {
      ExceptionCode["Unimplemented"] = "UNIMPLEMENTED";
      ExceptionCode["Unavailable"] = "UNAVAILABLE";
    })(exports.ExceptionCode || (exports.ExceptionCode = {}));
    var CapacitorException = class extends Error {
      constructor(message, code, data) {
        super(message);
        this.message = message;
        this.code = code;
        this.data = data;
      }
    };
    var getPlatformId = (win) => {
      var _a, _b;
      if (win === null || win === void 0 ? void 0 : win.androidBridge) {
        return "android";
      } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
        return "ios";
      } else {
        return "web";
      }
    };
    var createCapacitor = (win) => {
      const capCustomPlatform = win.CapacitorCustomPlatform || null;
      const cap = win.Capacitor || {};
      const Plugins = cap.Plugins = cap.Plugins || {};
      const getPlatform = () => {
        return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
      };
      const isNativePlatform = () => getPlatform() !== "web";
      const isPluginAvailable = (pluginName) => {
        const plugin = registeredPlugins.get(pluginName);
        if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
          return true;
        }
        if (getPluginHeader(pluginName)) {
          return true;
        }
        return false;
      };
      const getPluginHeader = (pluginName) => {
        var _a;
        return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
      };
      const handleError = (err) => win.console.error(err);
      const registeredPlugins = /* @__PURE__ */ new Map();
      const registerPlugin3 = (pluginName, jsImplementations = {}) => {
        const registeredPlugin = registeredPlugins.get(pluginName);
        if (registeredPlugin) {
          console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
          return registeredPlugin.proxy;
        }
        const platform = getPlatform();
        const pluginHeader = getPluginHeader(pluginName);
        let jsImplementation;
        const loadPluginImplementation = async () => {
          if (!jsImplementation && platform in jsImplementations) {
            jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
          } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
            jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
          }
          return jsImplementation;
        };
        const createPluginMethod = (impl, prop) => {
          var _a, _b;
          if (pluginHeader) {
            const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
            if (methodHeader) {
              if (methodHeader.rtype === "promise") {
                return (options) => cap.nativePromise(pluginName, prop.toString(), options);
              } else {
                return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
              }
            } else if (impl) {
              return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
            }
          } else if (impl) {
            return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
          } else {
            throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, exports.ExceptionCode.Unimplemented);
          }
        };
        const createPluginMethodWrapper = (prop) => {
          let remove;
          const wrapper = (...args) => {
            const p = loadPluginImplementation().then((impl) => {
              const fn = createPluginMethod(impl, prop);
              if (fn) {
                const p2 = fn(...args);
                remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                return p2;
              } else {
                throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, exports.ExceptionCode.Unimplemented);
              }
            });
            if (prop === "addListener") {
              p.remove = async () => remove();
            }
            return p;
          };
          wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
          Object.defineProperty(wrapper, "name", {
            value: prop,
            writable: false,
            configurable: false
          });
          return wrapper;
        };
        const addListener = createPluginMethodWrapper("addListener");
        const removeListener = createPluginMethodWrapper("removeListener");
        const addListenerNative = (eventName, callback) => {
          const call = addListener({ eventName }, callback);
          const remove = async () => {
            const callbackId = await call;
            removeListener({
              eventName,
              callbackId
            }, callback);
          };
          const p = new Promise((resolve) => call.then(() => resolve({ remove })));
          p.remove = async () => {
            console.warn(`Using addListener() without 'await' is deprecated.`);
            await remove();
          };
          return p;
        };
        const proxy = new Proxy({}, {
          get(_, prop) {
            switch (prop) {
              // https://github.com/facebook/react/issues/20030
              case "$$typeof":
                return void 0;
              case "toJSON":
                return () => ({});
              case "addListener":
                return pluginHeader ? addListenerNative : addListener;
              case "removeListener":
                return removeListener;
              default:
                return createPluginMethodWrapper(prop);
            }
          }
        });
        Plugins[pluginName] = proxy;
        registeredPlugins.set(pluginName, {
          name: pluginName,
          proxy,
          platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
        });
        return proxy;
      };
      if (!cap.convertFileSrc) {
        cap.convertFileSrc = (filePath) => filePath;
      }
      cap.getPlatform = getPlatform;
      cap.handleError = handleError;
      cap.isNativePlatform = isNativePlatform;
      cap.isPluginAvailable = isPluginAvailable;
      cap.registerPlugin = registerPlugin3;
      cap.Exception = CapacitorException;
      cap.DEBUG = !!cap.DEBUG;
      cap.isLoggingEnabled = !!cap.isLoggingEnabled;
      return cap;
    };
    var initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
    var Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
    var registerPlugin2 = Capacitor.registerPlugin;
    var WebPlugin = class {
      constructor() {
        this.listeners = {};
        this.retainedEventArguments = {};
        this.windowListeners = {};
      }
      addListener(eventName, listenerFunc) {
        let firstListener = false;
        const listeners = this.listeners[eventName];
        if (!listeners) {
          this.listeners[eventName] = [];
          firstListener = true;
        }
        this.listeners[eventName].push(listenerFunc);
        const windowListener = this.windowListeners[eventName];
        if (windowListener && !windowListener.registered) {
          this.addWindowListener(windowListener);
        }
        if (firstListener) {
          this.sendRetainedArgumentsForEvent(eventName);
        }
        const remove = async () => this.removeListener(eventName, listenerFunc);
        const p = Promise.resolve({ remove });
        return p;
      }
      async removeAllListeners() {
        this.listeners = {};
        for (const listener in this.windowListeners) {
          this.removeWindowListener(this.windowListeners[listener]);
        }
        this.windowListeners = {};
      }
      notifyListeners(eventName, data, retainUntilConsumed) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          if (retainUntilConsumed) {
            let args = this.retainedEventArguments[eventName];
            if (!args) {
              args = [];
            }
            args.push(data);
            this.retainedEventArguments[eventName] = args;
          }
          return;
        }
        listeners.forEach((listener) => listener(data));
      }
      hasListeners(eventName) {
        var _a;
        return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
      }
      registerWindowListener(windowEventName, pluginEventName) {
        this.windowListeners[pluginEventName] = {
          registered: false,
          windowEventName,
          pluginEventName,
          handler: (event) => {
            this.notifyListeners(pluginEventName, event);
          }
        };
      }
      unimplemented(msg = "not implemented") {
        return new Capacitor.Exception(msg, exports.ExceptionCode.Unimplemented);
      }
      unavailable(msg = "not available") {
        return new Capacitor.Exception(msg, exports.ExceptionCode.Unavailable);
      }
      async removeListener(eventName, listenerFunc) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          return;
        }
        const index = listeners.indexOf(listenerFunc);
        this.listeners[eventName].splice(index, 1);
        if (!this.listeners[eventName].length) {
          this.removeWindowListener(this.windowListeners[eventName]);
        }
      }
      addWindowListener(handle) {
        window.addEventListener(handle.windowEventName, handle.handler);
        handle.registered = true;
      }
      removeWindowListener(handle) {
        if (!handle) {
          return;
        }
        window.removeEventListener(handle.windowEventName, handle.handler);
        handle.registered = false;
      }
      sendRetainedArgumentsForEvent(eventName) {
        const args = this.retainedEventArguments[eventName];
        if (!args) {
          return;
        }
        delete this.retainedEventArguments[eventName];
        args.forEach((arg) => {
          this.notifyListeners(eventName, arg);
        });
      }
    };
    var WebView = /* @__PURE__ */ registerPlugin2("WebView");
    var encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
    var decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
    var CapacitorCookiesPluginWeb = class extends WebPlugin {
      async getCookies() {
        const cookies = document.cookie;
        const cookieMap = {};
        cookies.split(";").forEach((cookie) => {
          if (cookie.length <= 0)
            return;
          let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
          key = decode(key).trim();
          value = decode(value).trim();
          cookieMap[key] = value;
        });
        return cookieMap;
      }
      async setCookie(options) {
        try {
          const encodedKey = encode(options.key);
          const encodedValue = encode(options.value);
          const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
          const path = (options.path || "/").replace("path=", "");
          const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
          document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async deleteCookie(options) {
        try {
          document.cookie = `${options.key}=; Max-Age=0`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearCookies() {
        try {
          const cookies = document.cookie.split(";") || [];
          for (const cookie of cookies) {
            document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
          }
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearAllCookies() {
        try {
          await this.clearCookies();
        } catch (error) {
          return Promise.reject(error);
        }
      }
    };
    var CapacitorCookies = registerPlugin2("CapacitorCookies", {
      web: () => new CapacitorCookiesPluginWeb()
    });
    var readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = reader.result;
        resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(blob);
    });
    var normalizeHttpHeaders = (headers = {}) => {
      const originalKeys = Object.keys(headers);
      const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
      const normalized = loweredKeys.reduce((acc, key, index) => {
        acc[key] = headers[originalKeys[index]];
        return acc;
      }, {});
      return normalized;
    };
    var buildUrlParams = (params, shouldEncode = true) => {
      if (!params)
        return null;
      const output = Object.entries(params).reduce((accumulator, entry) => {
        const [key, value] = entry;
        let encodedValue;
        let item;
        if (Array.isArray(value)) {
          item = "";
          value.forEach((str) => {
            encodedValue = shouldEncode ? encodeURIComponent(str) : str;
            item += `${key}=${encodedValue}&`;
          });
          item.slice(0, -1);
        } else {
          encodedValue = shouldEncode ? encodeURIComponent(value) : value;
          item = `${key}=${encodedValue}`;
        }
        return `${accumulator}&${item}`;
      }, "");
      return output.substr(1);
    };
    var buildRequestInit = (options, extra = {}) => {
      const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
      const headers = normalizeHttpHeaders(options.headers);
      const type = headers["content-type"] || "";
      if (typeof options.data === "string") {
        output.body = options.data;
      } else if (type.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(options.data || {})) {
          params.set(key, value);
        }
        output.body = params.toString();
      } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
        const form = new FormData();
        if (options.data instanceof FormData) {
          options.data.forEach((value, key) => {
            form.append(key, value);
          });
        } else {
          for (const key of Object.keys(options.data)) {
            form.append(key, options.data[key]);
          }
        }
        output.body = form;
        const headers2 = new Headers(output.headers);
        headers2.delete("content-type");
        output.headers = headers2;
      } else if (type.includes("application/json") || typeof options.data === "object") {
        output.body = JSON.stringify(options.data);
      }
      return output;
    };
    var CapacitorHttpPluginWeb = class extends WebPlugin {
      /**
       * Perform an Http request given a set of options
       * @param options Options to build the HTTP request
       */
      async request(options) {
        const requestInit = buildRequestInit(options, options.webFetchExtra);
        const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
        const url = urlParams ? `${options.url}?${urlParams}` : options.url;
        const response = await fetch(url, requestInit);
        const contentType = response.headers.get("content-type") || "";
        let { responseType = "text" } = response.ok ? options : {};
        if (contentType.includes("application/json")) {
          responseType = "json";
        }
        let data;
        let blob;
        switch (responseType) {
          case "arraybuffer":
          case "blob":
            blob = await response.blob();
            data = await readBlobAsBase64(blob);
            break;
          case "json":
            data = await response.json();
            break;
          case "document":
          case "text":
          default:
            data = await response.text();
        }
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return {
          data,
          headers,
          status: response.status,
          url: response.url
        };
      }
      /**
       * Perform an Http GET request given a set of options
       * @param options Options to build the HTTP request
       */
      async get(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
      }
      /**
       * Perform an Http POST request given a set of options
       * @param options Options to build the HTTP request
       */
      async post(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
      }
      /**
       * Perform an Http PUT request given a set of options
       * @param options Options to build the HTTP request
       */
      async put(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
      }
      /**
       * Perform an Http PATCH request given a set of options
       * @param options Options to build the HTTP request
       */
      async patch(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
      }
      /**
       * Perform an Http DELETE request given a set of options
       * @param options Options to build the HTTP request
       */
      async delete(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
      }
    };
    var CapacitorHttp = registerPlugin2("CapacitorHttp", {
      web: () => new CapacitorHttpPluginWeb()
    });
    exports.SystemBarsStyle = void 0;
    (function(SystemBarsStyle) {
      SystemBarsStyle["Dark"] = "DARK";
      SystemBarsStyle["Light"] = "LIGHT";
      SystemBarsStyle["Default"] = "DEFAULT";
    })(exports.SystemBarsStyle || (exports.SystemBarsStyle = {}));
    exports.SystemBarType = void 0;
    (function(SystemBarType) {
      SystemBarType["StatusBar"] = "StatusBar";
      SystemBarType["NavigationBar"] = "NavigationBar";
    })(exports.SystemBarType || (exports.SystemBarType = {}));
    var SystemBarsPluginWeb = class extends WebPlugin {
      async setStyle() {
        this.unavailable("not available for web");
      }
      async setAnimation() {
        this.unavailable("not available for web");
      }
      async show() {
        this.unavailable("not available for web");
      }
      async hide() {
        this.unavailable("not available for web");
      }
    };
    var SystemBars = registerPlugin2("SystemBars", {
      web: () => new SystemBarsPluginWeb()
    });
    exports.Capacitor = Capacitor;
    exports.CapacitorCookies = CapacitorCookies;
    exports.CapacitorException = CapacitorException;
    exports.CapacitorHttp = CapacitorHttp;
    exports.SystemBars = SystemBars;
    exports.WebPlugin = WebPlugin;
    exports.WebView = WebView;
    exports.buildRequestInit = buildRequestInit;
    exports.registerPlugin = registerPlugin2;
  }
});

// node_modules/@capacitor/preferences/dist/plugin.cjs.js
var require_plugin_cjs = __commonJS({
  "node_modules/@capacitor/preferences/dist/plugin.cjs.js"(exports) {
    "use strict";
    var core = require_index_cjs();
    var Preferences2 = core.registerPlugin("Preferences", {
      web: () => Promise.resolve().then(function() {
        return web;
      }).then((m) => new m.PreferencesWeb())
    });
    var PreferencesWeb = class extends core.WebPlugin {
      constructor() {
        super(...arguments);
        this.group = "CapacitorStorage";
      }
      async configure({ group }) {
        if (typeof group === "string") {
          this.group = group;
        }
      }
      async get(options) {
        const value = this.impl.getItem(this.applyPrefix(options.key));
        return { value };
      }
      async set(options) {
        this.impl.setItem(this.applyPrefix(options.key), options.value);
      }
      async remove(options) {
        this.impl.removeItem(this.applyPrefix(options.key));
      }
      async keys() {
        const keys = this.rawKeys().map((k) => k.substring(this.prefix.length));
        return { keys };
      }
      async clear() {
        for (const key of this.rawKeys()) {
          this.impl.removeItem(key);
        }
      }
      async migrate() {
        var _a;
        const migrated = [];
        const existing = [];
        const oldprefix = "_cap_";
        const keys = Object.keys(this.impl).filter((k) => k.indexOf(oldprefix) === 0);
        for (const oldkey of keys) {
          const key = oldkey.substring(oldprefix.length);
          const value = (_a = this.impl.getItem(oldkey)) !== null && _a !== void 0 ? _a : "";
          const { value: currentValue } = await this.get({ key });
          if (typeof currentValue === "string") {
            existing.push(key);
          } else {
            await this.set({ key, value });
            migrated.push(key);
          }
        }
        return { migrated, existing };
      }
      async removeOld() {
        const oldprefix = "_cap_";
        const keys = Object.keys(this.impl).filter((k) => k.indexOf(oldprefix) === 0);
        for (const oldkey of keys) {
          this.impl.removeItem(oldkey);
        }
      }
      get impl() {
        return window.localStorage;
      }
      get prefix() {
        return this.group === "NativeStorage" ? "" : `${this.group}.`;
      }
      rawKeys() {
        return Object.keys(this.impl).filter((k) => k.indexOf(this.prefix) === 0);
      }
      applyPrefix(key) {
        return this.prefix + key;
      }
    };
    var web = /* @__PURE__ */ Object.freeze({
      __proto__: null,
      PreferencesWeb
    });
    exports.Preferences = Preferences2;
  }
});

// src/lib/storage-engine.ts
var import_preferences, storageEngine;
var init_storage_engine = __esm({
  "src/lib/storage-engine.ts"() {
    import_preferences = __toESM(require_plugin_cjs(), 1);
    storageEngine = {
      /**
       * Called once at app startup. Syncs all native preferences into memory (localStorage)
       * so the app can run completely synchronously without async loading states on every view.
       */
      async init() {
        try {
          const { keys } = await import_preferences.Preferences.keys();
          for (const key of keys) {
            if (key.startsWith("reimburse_") || key.startsWith("pixel_")) {
              const { value } = await import_preferences.Preferences.get({ key });
              if (value) localStorage.setItem(key, value);
            }
          }
          console.log("[Storage Engine] Native preferences synced to memory.");
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("storage-hydrated"));
          }
        } catch (e) {
          console.error("[Storage Engine] Failed to sync native preferences:", e);
        }
      },
      /**
       * Replaces localStorage.setItem.
       * Writes to memory immediately for fast UI, then writes asynchronously to native storage.
       */
      async set(key, value) {
        localStorage.setItem(key, value);
        try {
          await import_preferences.Preferences.set({ key, value });
        } catch (e) {
          console.error(`[Storage Engine] Failed to persist key ${key}:`, e);
        }
      },
      /**
       * Replaces localStorage.removeItem.
       */
      remove(key) {
        localStorage.removeItem(key);
        import_preferences.Preferences.remove({ key }).catch(
          (e) => console.error(`[Storage Engine] Failed to remove key ${key}:`, e)
        );
      },
      /**
       * Completely wipes all application data.
       */
      async clearAll() {
        localStorage.clear();
        await import_preferences.Preferences.clear();
      }
    };
  }
});

// src/lib/sync.ts
var QUEUE_KEY, SyncService, syncService;
var init_sync = __esm({
  "src/lib/sync.ts"() {
    init_storage_engine();
    QUEUE_KEY = "reimburse_sync_queue";
    SyncService = class {
      queue = [];
      constructor() {
        const stored = localStorage.getItem(QUEUE_KEY);
        if (stored) this.queue = JSON.parse(stored);
        window.addEventListener("online", () => this.processQueue());
        setInterval(() => this.processQueue(), 3e4);
      }
      saveQueue() {
        storageEngine.set(QUEUE_KEY, JSON.stringify(this.queue));
      }
      enqueue(type, id, payload) {
        this.queue.push({
          id,
          type,
          payload,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        });
        this.saveQueue();
        this.processQueue();
      }
      async processQueue() {
        if (!navigator.onLine || this.queue.length === 0) return;
        console.log(`[SyncService] Processing ${this.queue.length} actions...`);
        const actionsToSync = [...this.queue];
        for (const action of actionsToSync) {
          try {
            await new Promise((resolve) => setTimeout(resolve, 500));
            console.log(`[SyncService] Successfully synced ${action.type} for ${action.id}`);
            this.queue = this.queue.filter((a) => a !== action);
            this.saveQueue();
          } catch (e) {
            console.error(`[SyncService] Failed to sync ${action.id}`, e);
            break;
          }
        }
      }
      getPendingCount() {
        return this.queue.length;
      }
    };
    syncService = new SyncService();
  }
});

// src/lib/financial-notifications.ts
var financial_notifications_exports = {};
__export(financial_notifications_exports, {
  default: () => financial_notifications_default,
  syncCategoriesToNative: () => syncCategoriesToNative
});
var import_core, FinancialNotification, financial_notifications_default, syncCategoriesToNative;
var init_financial_notifications = __esm({
  "src/lib/financial-notifications.ts"() {
    import_core = __toESM(require_index_cjs(), 1);
    FinancialNotification = (0, import_core.registerPlugin)("FinancialNotification");
    financial_notifications_default = FinancialNotification;
    syncCategoriesToNative = async (categories) => {
      try {
        const { Capacitor } = await Promise.resolve().then(() => __toESM(require_index_cjs(), 1));
        if (!Capacitor.isNativePlatform()) return;
        await FinancialNotification.updateCategories({ categories });
      } catch (e) {
        console.error("Failed to sync categories to native", e);
      }
    };
  }
});

// src/lib/storage.ts
var storage_exports = {};
__export(storage_exports, {
  storageService: () => storageService
});
var STORAGE_KEY, storageService;
var init_storage = __esm({
  "src/lib/storage.ts"() {
    init_storage_engine();
    init_sync();
    STORAGE_KEY = "reimburse_expenses_v2";
    storageService = {
      getExpenses() {
        try {
          const stored = localStorage.getItem(STORAGE_KEY);
          return stored ? JSON.parse(stored) : [];
        } catch {
          return [];
        }
      },
      saveExpenses(expenses) {
        try {
          storageEngine.set(STORAGE_KEY, JSON.stringify(expenses));
          if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("expenses-updated"));
            Promise.resolve().then(() => __toESM(require_index_cjs(), 1)).then(({ Capacitor }) => {
              if (Capacitor.isNativePlatform()) {
                Promise.resolve().then(() => (init_financial_notifications(), financial_notifications_exports)).then(({ default: fn }) => {
                  fn.updateWidgets().catch((err) => console.error("Failed updating widgets:", err));
                });
              }
            });
          }
        } catch (error) {
          console.error("Error saving expenses:", error);
        }
        return expenses;
      },
      addExpense(expense) {
        const expenses = this.getExpenses();
        expenses.unshift(expense);
        syncService.enqueue("add", expense.id, expense);
        return this.saveExpenses(expenses);
      },
      updateExpense(expense) {
        const expenses = this.getExpenses();
        const index = expenses.findIndex((e) => e.id === expense.id);
        if (index !== -1) {
          expenses[index] = { ...expense, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
          syncService.enqueue("update", expense.id, expenses[index]);
          return this.saveExpenses(expenses);
        }
        return expenses;
      },
      batchUpdateStatus(ids, status) {
        const expenses = this.getExpenses();
        const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        ids.forEach((id) => {
          const index = expenses.findIndex((e) => e.id === id);
          if (index !== -1) {
            expenses[index] = { ...expenses[index], status, updatedAt };
            syncService.enqueue("update", id, expenses[index]);
          }
        });
        return this.saveExpenses(expenses);
      },
      deleteExpense(id) {
        const expenses = this.getExpenses();
        const updated = expenses.filter((e) => e.id !== id);
        syncService.enqueue("delete", id, null);
        return this.saveExpenses(updated);
      },
      batchDeleteExpenses(ids) {
        const expenses = this.getExpenses();
        const updated = expenses.filter((e) => !ids.includes(e.id));
        ids.forEach((id) => syncService.enqueue("delete", id, null));
        return this.saveExpenses(updated);
      },
      clearAll() {
        storageEngine.remove(STORAGE_KEY);
      },
      exportJSON() {
        return JSON.stringify(this.getExpenses(), null, 2);
      },
      importJSON(json) {
        const data = JSON.parse(json);
        const existing = this.getExpenses();
        const existingIds = new Set(existing.map((e) => e.id));
        const newOnes = data.filter((e) => !existingIds.has(e.id));
        this.saveExpenses([...newOnes, ...existing]);
      }
    };
  }
});

// src/lib/contact-service.ts
var CONTACTS_KEY, contactService;
var init_contact_service = __esm({
  "src/lib/contact-service.ts"() {
    init_storage_engine();
    CONTACTS_KEY = "reimburse_contacts";
    contactService = {
      getContacts() {
        try {
          const stored = localStorage.getItem(CONTACTS_KEY);
          return stored ? JSON.parse(stored) : [];
        } catch {
          return [];
        }
      },
      saveContacts(contacts) {
        storageEngine.set(CONTACTS_KEY, JSON.stringify(contacts));
      },
      addContact(contact) {
        const contacts = this.getContacts();
        const newContact = {
          ...contact,
          id: crypto.randomUUID(),
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        contacts.unshift(newContact);
        this.saveContacts(contacts);
        return newContact;
      },
      updateContact(contact) {
        const contacts = this.getContacts();
        const index = contacts.findIndex((c) => c.id === contact.id);
        if (index !== -1) {
          contacts[index] = contact;
          this.saveContacts(contacts);
        }
      },
      deleteContact(id) {
        const contacts = this.getContacts();
        const filtered = contacts.filter((c) => c.id !== id);
        this.saveContacts(filtered);
      }
    };
  }
});

// src/lib/mobile-loop-intelligence.ts
var mobile_loop_intelligence_exports = {};
__export(mobile_loop_intelligence_exports, {
  applySettlementMatch: () => applySettlementMatch,
  findDuplicateExpense: () => findDuplicateExpense,
  findMatchingSplitOrClaim: () => findMatchingSplitOrClaim
});
function findDuplicateExpense(candidate, existing) {
  if (!candidate.amount || candidate.amount <= 0) return null;
  const candTime = new Date(candidate.date).getTime();
  const oneDayMs = 864e5;
  return existing.find((e) => {
    if (candidate.id && e.id === candidate.id) return false;
    if (Math.abs(e.amount - candidate.amount) > 1) return false;
    const eTime = new Date(e.date).getTime();
    if (!isNaN(candTime) && !isNaN(eTime)) {
      return Math.abs(eTime - candTime) <= oneDayMs;
    }
    return e.date === candidate.date;
  }) || null;
}
function findMatchingSplitOrClaim(tx, expenses) {
  if (!tx.amount || tx.amount <= 0) return null;
  const merchantLower = (tx.merchant || "").toLowerCase();
  const contacts = contactService.getContacts();
  const nameById = new Map(contacts.map((c) => [c.id, c.name]));
  for (const exp of expenses) {
    if (!exp.split?.members?.length) continue;
    for (const m of exp.split.members) {
      if (!m.paid && Math.abs(m.amount - tx.amount) <= 1) {
        const name = nameById.get(m.contactId) || m.contactId;
        if (!merchantLower || merchantLower.includes(name.toLowerCase()) || name.toLowerCase().includes(merchantLower)) {
          return { expense: exp, kind: "split", contactId: m.contactId, participantName: name };
        }
      }
    }
  }
  for (const exp of expenses) {
    if (!exp.split?.members?.length) continue;
    const match = exp.split.members.find(
      (m) => !m.paid && Math.abs(m.amount - tx.amount) <= 0.5
    );
    if (match) {
      return {
        expense: exp,
        kind: "split",
        contactId: match.contactId,
        participantName: nameById.get(match.contactId) || match.contactId
      };
    }
  }
  if (tx.type === "credit") {
    const claim = expenses.find(
      (e) => e.isReimbursement && e.status === "approved" && Math.abs(e.amount - tx.amount) <= 1
    );
    if (claim) {
      return { expense: claim, kind: "reimbursement" };
    }
  }
  return null;
}
function applySettlementMatch(match) {
  if (match.kind === "reimbursement") {
    return storageService.updateExpense({
      ...match.expense,
      status: "reimbursed",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  if (match.kind === "split" && match.expense.split && match.contactId) {
    const updatedMembers = match.expense.split.members.map(
      (m) => m.contactId === match.contactId ? { ...m, paid: true } : m
    );
    return storageService.updateExpense({
      ...match.expense,
      split: {
        ...match.expense.split,
        members: updatedMembers
      },
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  return storageService.getExpenses();
}
var init_mobile_loop_intelligence = __esm({
  "src/lib/mobile-loop-intelligence.ts"() {
    init_storage();
    init_contact_service();
  }
});

// src/lib/vendor-utils.ts
function stripSmsNoiseFromVendor(raw) {
  if (!raw) return "";
  let s = raw.trim();
  s = s.replace(/^(?:vpa|upi\s+id)\s+/i, "");
  s = s.replace(/\s+\bfor\s+(?:rs\.?|inr|re\.?|rupees?|₹)\s*[\d,]*\.?\d*.*$/i, "");
  s = s.replace(/\s+\b(?:rs\.?|inr|re\.?|rupees?|₹)\s*[\d,]+\.?\d*$/i, "");
  s = s.replace(/\s+(?:ref|txn|upi|avl|bal)\b.*$/i, "");
  s = s.replace(/^[\s.,\-_*#]+|[\s.,\-_*#]+$/g, "").replace(/\s+/g, " ").trim();
  return s;
}
var init_vendor_utils = __esm({
  "src/lib/vendor-utils.ts"() {
  }
});

// src/lib/sms-parser.ts
var sms_parser_exports = {};
__export(sms_parser_exports, {
  customSmsRulesService: () => customSmsRulesService,
  smsParser: () => smsParser
});
function cleanMerchantCandidate(rawCandidate) {
  if (!rawCandidate) return "";
  let result = stripSmsNoiseFromVendor(rawCandidate);
  let lower = result.toLowerCase();
  if (lower.startsWith("vpa ")) result = result.substring(4).trim();
  else if (lower.startsWith("upi id ")) result = result.substring(7).trim();
  lower = result.toLowerCase();
  if (result.includes("@")) {
    const parts = result.split("@");
    const handle = parts[0].trim();
    if (handle.length >= 2 && !handle.toLowerCase().includes("debited") && !handle.toLowerCase().includes("account")) {
      const cleanHandle = handle.replace(/[._]/g, " ").trim();
      const invalidSet = ["JUST", "NOW", "FREE", "PACK", "RECHARGE", "OFFER", "PLAN", "UNKNOWN", "FOR", "GET", "UNKNOWN MERCHANT", "PURCHASE", "DEBITED", "CREDITED", "PAYMENT", "INFO", "TRANSFER", "YOUR A/C", "ACCOUNT", "BANK"];
      if (cleanHandle && !invalidSet.includes(cleanHandle.toUpperCase())) {
        return result.toUpperCase();
      }
    }
  }
  result = result.replace(/(?:\s*\b(?:ref|txn|id|no|num|on|via|using|bal|avl|avail|bal:)\b.*$)/i, "").trim();
  result = result.replace(/[.*#_-]+$/, "").trim();
  lower = result.toLowerCase();
  const invalidSentenceKeywords = [
    "debited",
    "credited",
    "deducted",
    "deduction",
    "account",
    "a/c",
    "acct",
    "balance",
    "available",
    "avl bal",
    "ref no",
    "txn id",
    "purchase of",
    "payment made",
    "your a/c",
    "bank a/c",
    "transferred",
    "withdrawn",
    "credited to",
    "debited for",
    "your bank",
    "immediately",
    "if not",
    "not done",
    "report",
    "helpline",
    "customer care",
    "toll free",
    "block card",
    "fraud",
    "unauthorized",
    "unauthorised",
    "sms block",
    "iob"
  ];
  if (invalidSentenceKeywords.some((kw) => lower.includes(kw))) {
    return "";
  }
  const invalidMerchants = ["JUST", "NOW", "FREE", "PACK", "RECHARGE", "OFFER", "PLAN", "UNKNOWN", "FOR", "GET", "UNKNOWN MERCHANT", "PURCHASE", "DEBITED", "CREDITED", "PAYMENT", "INFO", "TRANSFER", "YOUR A/C", "ACCOUNT", "BANK"];
  const upper = result.toUpperCase();
  if (invalidMerchants.includes(upper)) {
    return "";
  }
  if (result.length >= 2 && result.length <= 35) {
    return upper;
  }
  return "";
}
var CUSTOM_RULES_KEY, customSmsRulesService, smsParser;
var init_sms_parser = __esm({
  "src/lib/sms-parser.ts"() {
    init_vendor_utils();
    init_storage_engine();
    CUSTOM_RULES_KEY = "reimburse_custom_sms_rules_v1";
    customSmsRulesService = {
      getRules() {
        try {
          const raw = localStorage.getItem(CUSTOM_RULES_KEY);
          return raw ? JSON.parse(raw) : [];
        } catch {
          return [];
        }
      },
      addRule(keyword, defaultVendor) {
        const trimmed = keyword.trim();
        if (!trimmed) return this.getRules();
        const existing = this.getRules();
        if (existing.some((r) => r.keyword.toLowerCase() === trimmed.toLowerCase())) {
          return existing;
        }
        const next = [
          { id: crypto.randomUUID(), keyword: trimmed, defaultVendor: defaultVendor?.trim() || void 0, createdAt: (/* @__PURE__ */ new Date()).toISOString() },
          ...existing
        ];
        storageEngine.set(CUSTOM_RULES_KEY, JSON.stringify(next));
        return next;
      },
      removeRule(id) {
        const next = this.getRules().filter((r) => r.id !== id);
        storageEngine.set(CUSTOM_RULES_KEY, JSON.stringify(next));
        return next;
      }
    };
    smsParser = {
      /**
       * Parses common bank/transaction SMS and notification patterns
       * Examples:
       * "Rs.500.00 debited from A/c **1234 on 16-Aug-26 via UPI ref no 6228xxxxxxxx to VPA merchant@paytm (Avl Bal: Rs.14,500.00). Call 18002586161 if not done. -HDFC Bank"
       * "Sent Rs. 500.00 to merchant@paytm via UPI"
       * "HDFC Bank: Rs. 500.00 spent at AMAZON on 01-MAY-26. Info: POS"
       * "You have spent Rs 1,200.00 on your SBI Card at STARBUCKS"
       */
      parse(text) {
        if (!text) return null;
        const lowerText = text.toLowerCase();
        const promoKeywords = [
          "introducing",
          "pack!",
          "pack",
          "recharge",
          "ott",
          "otts",
          "30gb",
          "gb/day",
          "per day",
          "unlimited",
          "validity",
          "talktime",
          "data pack",
          "booster",
          "plan",
          "subscription",
          "recharge now",
          "buy now",
          "upgrade to",
          "free trial",
          "bundle",
          "offer",
          "discount",
          "coupon",
          "deal",
          "limited time",
          "save big",
          "all for just",
          "just rs",
          "for just",
          "cashback offer",
          "special price",
          "exclusive offer",
          "http://",
          "https://",
          "www.",
          "i.airtel",
          "bit.ly",
          "tinyurl",
          "t.co",
          "claim",
          "gift voucher",
          "congratulations",
          "win"
        ];
        if (promoKeywords.some((kw) => lowerText.includes(kw))) {
          return null;
        }
        const customRules = customSmsRulesService.getRules();
        const matchedCustomRule = customRules.find((r) => lowerText.includes(r.keyword.toLowerCase()));
        const actionVerbs = [
          "debited",
          "debit",
          "deducted",
          "deduction",
          "charged",
          "spent",
          "paid",
          "sent",
          "withdrawn",
          "withdrawal",
          "transferred",
          "credited",
          "credit",
          "refunded",
          "received",
          "auto-debited",
          "auto debited",
          "purchase",
          "payment made"
        ];
        const hasActionVerb = actionVerbs.some((kw) => lowerText.includes(kw));
        if (!hasActionVerb && !matchedCustomRule) return null;
        const cleanText = text.replace(/\(?\s*(?:avl|avail|available|net|total|clear|updated)?\s*bal(?:ance)?:?\s*(?:₹|rs\.?|inr|re\.?|rupees?)?\s*[\d,]+\.?\d*\)?/gi, "").replace(/(?:if\s+not\s+(?:done|you|authorized|authorised).*$|call\s+\d+.*$|report\s+(?:to|at)\s+your\s+bank.*$|sms\s+block.*$|to\s+block\s+.*$)/gi, "").trim();
        let amount = 0;
        let vendor = "";
        const payeeMatch = cleanText.match(/debited\s+for\s+payee\s*(.*?)\s*for\s+(?:rs\.?|inr|₹|re\.?)\s*([\d,]+\.?\d*)/i);
        if (payeeMatch) {
          vendor = payeeMatch[1].trim();
          amount = parseFloat(payeeMatch[2].replace(/,/g, ""));
        }
        if (!amount) {
          const forMatch = cleanText.match(/(?:inr|rs\.?|₹|re\.?)\s*([\d,]+\.?\d*)\s*debited\s+from.*?for:\s*(.+)/i);
          if (forMatch) {
            amount = parseFloat(forMatch[1].replace(/,/g, ""));
            vendor = forMatch[2].split(/\s+(?:on|ref|txn)/i)[0].trim();
          }
        }
        if (!amount) {
          const amountMatch = cleanText.match(/(?:rs\.?|inr|amt|debited|purchased|spent|paid|sent|withdrawal|re\.?|₹)\s*(?:of)?\s*([\d,]+\.?\d*)/i) || cleanText.match(/([\d,]+\.?\d*)\s*(?:rs\.?|inr|amt|debited|purchased|spent|paid|sent|withdrawal|re\.?|₹)/i);
          if (amountMatch) {
            const amountStr = amountMatch[1] || amountMatch[0].match(/[\d,]+\.?\d*/)?.[0];
            if (amountStr) {
              amount = parseFloat(amountStr.replace(/,/g, ""));
            }
          }
        }
        if (amount && !vendor) {
          const spentAtMatch = cleanText.match(/(?:spent|purchased|paid)\s+(?:at|on|to)\s+([A-Z0-9\s.&\-_@]+?)(?=\s+(?:for\s+(?:rs\.?|inr|₹|re\.?)|on|from|via|using|ref|txn|a\/c|with|bal|\.|,|$))/i);
          if (spentAtMatch && spentAtMatch[1]) {
            vendor = cleanMerchantCandidate(spentAtMatch[1]);
          }
          if (!vendor) {
            const infoMatch = cleanText.match(/info:\s*(?:pos|upi\/dr|upi)?\s*(?:\d+)?\s*([A-Z0-9\s.&\-_@]+?)(?=\s+(?:for\s+(?:rs\.?|inr|₹|re\.?)|on|via|ref|txn|a\/c|bal|\.|,|$))/i);
            if (infoMatch && infoMatch[1]) {
              vendor = cleanMerchantCandidate(infoMatch[1]);
            }
          }
          if (!vendor) {
            const vendorMatch = cleanText.match(/(?:to\s+vpa|to\s+upi\s+id|to\s+upi|paid\s+to|sent\s+to|transfer\s+to|trf\s+to|towards|at|(?<!report\s)to)\s+([A-Z0-9\s.*\-_@]+?)(?=\s+(?:\(avl|\(bal|avl|bal:|call|ref|txn|on|via|using|upi:|a\/c|from|to|for\s+(?:rs\.?|inr|₹|re\.?)|for|if\s+not|-|\.|$))/i);
            if (vendorMatch && vendorMatch[1]) {
              vendor = cleanMerchantCandidate(vendorMatch[1]);
            } else {
              const upperMatch = cleanText.match(/(?:spent|paid|sent|(?<!report\s)to)\s+([A-Z][A-Z0-9\s._@]+?)(?=\s+(?:for\s+(?:rs\.?|inr|₹|re\.?)|on|via|ref|txn|bal|if\s+not|$)|$)/);
              if (upperMatch && upperMatch[1]) {
                vendor = cleanMerchantCandidate(upperMatch[1]);
              }
            }
          }
        }
        if (!amount || isNaN(amount)) return null;
        vendor = cleanMerchantCandidate(vendor);
        if (!vendor) {
          vendor = matchedCustomRule?.defaultVendor || "Unknown Merchant";
        }
        let dateStr = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
        const dateMatch = text.match(/(\d{1,2}[-/](?:\d{1,2}|[a-zA-Z]{3})[-/]\d{2,4})/);
        if (dateMatch) {
          try {
            const parsedDate = new Date(dateMatch[1]);
            if (!isNaN(parsedDate.getTime())) {
              dateStr = parsedDate.toISOString().split("T")[0];
            }
          } catch (e) {
          }
        }
        return {
          amount,
          vendor: vendor.toUpperCase(),
          date: dateStr
        };
      }
    };
  }
});

// src/lib/account-balance-service.ts
var account_balance_service_exports = {};
__export(account_balance_service_exports, {
  accountBalanceService: () => accountBalanceService,
  extractAccountBalanceFromText: () => extractAccountBalanceFromText
});
function extractAccountBalanceFromText(rawText, fallbackBank, fallbackAccount) {
  if (!rawText) return null;
  const balRegex = /(?:avl|avail|available|net|total|clear|updated)?\s*bal(?:ance)?(?:\s*is)?\s*[:=-]?\s*(?:₹|rs\.?|inr|re\.?|rupees?)?\s*([\d,]+(?:\.\d{1,2})?)/i;
  const balMatch = rawText.match(balRegex);
  if (!balMatch || !balMatch[1]) return null;
  const balance = parseFloat(balMatch[1].replace(/,/g, ""));
  if (isNaN(balance) || balance < 0) return null;
  let digits = "";
  const accMatch = rawText.match(/(?:a\/c|acct|account|card)\s*(?:no\.?|number)?\s*(?:ending\s*(?:with|in)\s*)?[*xX]*(\d{3,4})/i) || rawText.match(/[*xX]{2,}(\d{3,4})/);
  if (accMatch && accMatch[1]) {
    digits = accMatch[1];
  } else if (fallbackAccount) {
    const fb = fallbackAccount.match(/(\d{3,4})$/);
    if (fb) digits = fb[1];
  }
  const accountMask = digits ? `\u2022\u2022${digits}` : "Primary";
  const upper = rawText.toUpperCase();
  const detectedBank = KNOWN_BANKS.find((b) => upper.includes(b));
  const bankName = detectedBank || (fallbackBank && fallbackBank !== "System" && fallbackBank !== "SMS" ? fallbackBank : "Bank");
  return { balance, bankName, accountMask };
}
var BALANCE_STORAGE_KEY, KNOWN_BANKS, accountBalanceService;
var init_account_balance_service = __esm({
  "src/lib/account-balance-service.ts"() {
    init_storage_engine();
    BALANCE_STORAGE_KEY = "reimburse_account_balances_v1";
    KNOWN_BANKS = [
      "HDFC",
      "ICICI",
      "SBI",
      "AXIS",
      "KOTAK",
      "IDFC",
      "YES BANK",
      "INDUSIND",
      "BOB",
      "PNB",
      "CANARA",
      "UNION",
      "FEDERAL",
      "RBL",
      "STANDARD CHARTERED",
      "CITIBANK",
      "HSBC",
      "AMEX",
      "PAYTM",
      "AIRTEL",
      "JIO"
    ];
    accountBalanceService = {
      getAll() {
        try {
          const raw = typeof localStorage !== "undefined" ? localStorage.getItem(BALANCE_STORAGE_KEY) : null;
          const list = raw ? JSON.parse(raw) : [];
          return list.sort(
            (a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime()
          );
        } catch {
          return [];
        }
      },
      saveAll(list) {
        storageEngine.set(BALANCE_STORAGE_KEY, JSON.stringify(list));
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("account-balances-updated"));
        }
      },
      recordFromText(rawText, fallbackBank, fallbackAccount, timestampMs) {
        const parsed = extractAccountBalanceFromText(rawText, fallbackBank, fallbackAccount);
        if (!parsed) return null;
        return this.upsert({
          bankName: parsed.bankName,
          accountMask: parsed.accountMask,
          balance: parsed.balance,
          currency: "INR",
          lastUpdated: new Date(timestampMs || Date.now()).toISOString(),
          sourceText: rawText
        });
      },
      upsert(entry) {
        const list = this.getAll();
        const id = entry.id || `${entry.bankName.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${entry.accountMask.replace(/[^a-zA-Z0-9]/g, "")}`;
        const record = {
          ...entry,
          id,
          lastUpdated: entry.lastUpdated || (/* @__PURE__ */ new Date()).toISOString()
        };
        const idx = list.findIndex((a) => a.id === id);
        if (idx !== -1) {
          const existingTime = new Date(list[idx].lastUpdated).getTime();
          const nextTime = new Date(record.lastUpdated).getTime();
          if (!entry.sourceText || nextTime >= existingTime) {
            list[idx] = record;
          }
        } else {
          list.unshift(record);
        }
        this.saveAll(list);
        return record;
      },
      remove(id) {
        const next = this.getAll().filter((a) => a.id !== id);
        this.saveAll(next);
      }
    };
  }
});

// src/lib/__tests__/mobile-features.test.ts
import test from "node:test";
import assert from "node:assert/strict";
var memStore = /* @__PURE__ */ new Map();
globalThis.localStorage = {
  getItem: (k) => memStore.get(k) ?? null,
  setItem: (k, v) => {
    memStore.set(k, String(v));
  },
  removeItem: (k) => {
    memStore.delete(k);
  },
  clear: () => memStore.clear()
};
if (typeof globalThis.window === "undefined") {
  globalThis.window = {
    addEventListener: () => {
    },
    removeEventListener: () => {
    },
    dispatchEvent: () => true,
    localStorage: globalThis.localStorage
  };
}
var origSetInterval = globalThis.setInterval;
globalThis.setInterval = ((fn, ms) => {
  const handle = origSetInterval(fn, ms);
  if (handle && typeof handle.unref === "function") {
    handle.unref();
  }
  return handle;
});
var {
  findDuplicateExpense: findDuplicateExpense2,
  findMatchingSplitOrClaim: findMatchingSplitOrClaim2,
  applySettlementMatch: applySettlementMatch2
} = await Promise.resolve().then(() => (init_mobile_loop_intelligence(), mobile_loop_intelligence_exports));
var { smsParser: smsParser2, customSmsRulesService: customSmsRulesService2 } = await Promise.resolve().then(() => (init_sms_parser(), sms_parser_exports));
var { storageService: storageService2 } = await Promise.resolve().then(() => (init_storage(), storage_exports));
var { accountBalanceService: accountBalanceService2 } = await Promise.resolve().then(() => (init_account_balance_service(), account_balance_service_exports));
test("findDuplicateExpense matches same amount within \xB11 day and ignores distant dates", () => {
  const existing = [
    {
      id: "e1",
      amount: 450,
      vendor: "STARBUCKS",
      date: "2026-12-05",
      category: "meals",
      description: "Coffee",
      status: "approved",
      isReimbursement: false,
      currency: "INR",
      createdAt: "2026-12-05T10:00:00Z",
      updatedAt: "2026-12-05T10:00:00Z"
    }
  ];
  const dup = findDuplicateExpense2({ amount: 450, date: "2026-12-06" }, existing);
  assert.equal(dup?.id, "e1");
  const notDupDate = findDuplicateExpense2({ amount: 450, date: "2026-12-10" }, existing);
  assert.equal(notDupDate, null);
  const notDupAmount = findDuplicateExpense2({ amount: 500, date: "2026-12-06" }, existing);
  assert.equal(notDupAmount, null);
});
test("findMatchingSplitOrClaim matches pending split member and approved reimbursement", () => {
  memStore.clear();
  localStorage.setItem(
    "reimburse_contacts",
    JSON.stringify([{ id: "c1", name: "Rahul", createdAt: "2026-12-01T00:00:00Z" }])
  );
  const expenses = [
    {
      id: "split1",
      amount: 900,
      vendor: "Dinner",
      date: "2026-12-05",
      category: "meals",
      description: "Team dinner",
      status: "approved",
      isReimbursement: false,
      currency: "INR",
      createdAt: "2026-12-05T10:00:00Z",
      updatedAt: "2026-12-05T10:00:00Z",
      split: {
        splitType: "equal",
        totalAmount: 900,
        userPaid: true,
        members: [
          { contactId: "c1", amount: 450, paid: false }
        ]
      }
    },
    {
      id: "claim1",
      amount: 1200,
      vendor: "Uber Airport",
      date: "2026-12-04",
      category: "travel",
      description: "Cab ride",
      status: "approved",
      isReimbursement: true,
      currency: "INR",
      createdAt: "2026-12-04T10:00:00Z",
      updatedAt: "2026-12-04T10:00:00Z"
    }
  ];
  const splitMatch = findMatchingSplitOrClaim2(
    { amount: 450, merchant: "RAHUL SHARMA", type: "credit" },
    expenses
  );
  assert.equal(splitMatch?.kind, "split");
  assert.equal(splitMatch?.participantName, "Rahul");
  const claimMatch = findMatchingSplitOrClaim2(
    { amount: 1200, merchant: "ACME CORP", type: "credit" },
    expenses
  );
  assert.equal(claimMatch?.kind, "reimbursement");
  assert.equal(claimMatch?.expense.id, "claim1");
  const debitNoClaim = findMatchingSplitOrClaim2(
    { amount: 1200, merchant: "ACME CORP", type: "debit" },
    expenses
  );
  assert.equal(debitNoClaim, null);
});
test("applySettlementMatch marks split member paid", () => {
  memStore.clear();
  const splitExpense = {
    id: "split1",
    amount: 900,
    vendor: "Dinner",
    date: "2026-12-05",
    category: "meals",
    description: "Team dinner",
    status: "approved",
    isReimbursement: false,
    currency: "INR",
    createdAt: "2026-12-05T10:00:00Z",
    updatedAt: "2026-12-05T10:00:00Z",
    split: {
      splitType: "equal",
      totalAmount: 900,
      userPaid: true,
      members: [{ contactId: "c1", amount: 450, paid: false }]
    }
  };
  storageService2.saveExpenses([splitExpense]);
  const updated = applySettlementMatch2({
    expense: splitExpense,
    kind: "split",
    contactId: "c1",
    participantName: "Rahul"
  });
  assert.equal(updated[0].split?.members[0].paid, true);
});
test("smsParser parses bank SMS and respects customSmsRulesService whitelist", () => {
  memStore.clear();
  const parsed = smsParser2.parse(
    "Rs.500.00 debited from A/c **1234 on 16-Aug-26 via UPI to VPA starbucks@paytm (Avl Bal: Rs.14,500.00)."
  );
  assert.equal(parsed?.amount, 500);
  assert.equal(parsed?.vendor, "STARBUCKS@PAYTM");
  const promo = smsParser2.parse("Exclusive offer! Recharge now for Rs. 299 unlimited pack");
  assert.equal(promo, null);
  const missed = smsParser2.parse("Metro Card topup Rs. 200 completed");
  assert.equal(missed, null);
  customSmsRulesService2.addRule("Metro Card", "BMRCL Metro");
  const trained = smsParser2.parse("Metro Card topup Rs. 200 completed");
  assert.equal(trained?.amount, 200);
  assert.equal(trained?.vendor, "BMRCL METRO");
});
test("accountBalanceService extracts and updates bank account balances from SMS text", () => {
  memStore.clear();
  const saved = accountBalanceService2.recordFromText(
    "Rs.500.00 debited from A/c **1234 on 16-Aug-26 via UPI (Avl Bal: Rs.14,500.00). -HDFC Bank",
    void 0,
    void 0,
    17e11
  );
  assert.equal(saved?.bankName, "HDFC");
  assert.equal(saved?.accountMask, "\u2022\u20221234");
  assert.equal(saved?.balance, 14500);
  accountBalanceService2.recordFromText(
    "Rs.200.00 debited from A/c **1234 (Avl Bal: Rs.14,300.00). -HDFC Bank",
    void 0,
    void 0,
    170000006e4
  );
  const all = accountBalanceService2.getAll();
  assert.equal(all.length, 1);
  assert.equal(all[0].balance, 14300);
});
/*! Bundled license information:

@capacitor/core/dist/index.cjs.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
