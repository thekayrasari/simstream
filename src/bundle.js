(() => {
  // node_modules/@tauri-apps/api/external/tslib/tslib.es6.js
  function __classPrivateFieldGet(receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
  }
  function __classPrivateFieldSet(receiver, state, value, kind, f) {
    if (kind === "m") throw new TypeError("Private method is not writable");
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
    return kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value), value;
  }

  // node_modules/@tauri-apps/api/core.js
  var _Channel_onmessage;
  var _Channel_nextMessageIndex;
  var _Channel_pendingMessages;
  var _Channel_messageEndIndex;
  var _Resource_rid;
  var SERIALIZE_TO_IPC_FN = "__TAURI_TO_IPC_KEY__";
  function transformCallback(callback, once = false) {
    return window.__TAURI_INTERNALS__.transformCallback(callback, once);
  }
  var Channel = class {
    constructor(onmessage) {
      _Channel_onmessage.set(this, void 0);
      _Channel_nextMessageIndex.set(this, 0);
      _Channel_pendingMessages.set(this, []);
      _Channel_messageEndIndex.set(this, void 0);
      __classPrivateFieldSet(this, _Channel_onmessage, onmessage || (() => {
      }), "f");
      this.id = transformCallback((rawMessage) => {
        const index = rawMessage.index;
        if ("end" in rawMessage) {
          if (index == __classPrivateFieldGet(this, _Channel_nextMessageIndex, "f")) {
            this.cleanupCallback();
          } else {
            __classPrivateFieldSet(this, _Channel_messageEndIndex, index, "f");
          }
          return;
        }
        const message2 = rawMessage.message;
        if (index == __classPrivateFieldGet(this, _Channel_nextMessageIndex, "f")) {
          __classPrivateFieldGet(this, _Channel_onmessage, "f").call(this, message2);
          __classPrivateFieldSet(this, _Channel_nextMessageIndex, __classPrivateFieldGet(this, _Channel_nextMessageIndex, "f") + 1, "f");
          while (__classPrivateFieldGet(this, _Channel_nextMessageIndex, "f") in __classPrivateFieldGet(this, _Channel_pendingMessages, "f")) {
            const message3 = __classPrivateFieldGet(this, _Channel_pendingMessages, "f")[__classPrivateFieldGet(this, _Channel_nextMessageIndex, "f")];
            __classPrivateFieldGet(this, _Channel_onmessage, "f").call(this, message3);
            delete __classPrivateFieldGet(this, _Channel_pendingMessages, "f")[__classPrivateFieldGet(this, _Channel_nextMessageIndex, "f")];
            __classPrivateFieldSet(this, _Channel_nextMessageIndex, __classPrivateFieldGet(this, _Channel_nextMessageIndex, "f") + 1, "f");
          }
          if (__classPrivateFieldGet(this, _Channel_nextMessageIndex, "f") === __classPrivateFieldGet(this, _Channel_messageEndIndex, "f")) {
            this.cleanupCallback();
          }
        } else {
          __classPrivateFieldGet(this, _Channel_pendingMessages, "f")[index] = message2;
        }
      });
    }
    cleanupCallback() {
      window.__TAURI_INTERNALS__.unregisterCallback(this.id);
    }
    set onmessage(handler) {
      __classPrivateFieldSet(this, _Channel_onmessage, handler, "f");
    }
    get onmessage() {
      return __classPrivateFieldGet(this, _Channel_onmessage, "f");
    }
    [(_Channel_onmessage = /* @__PURE__ */ new WeakMap(), _Channel_nextMessageIndex = /* @__PURE__ */ new WeakMap(), _Channel_pendingMessages = /* @__PURE__ */ new WeakMap(), _Channel_messageEndIndex = /* @__PURE__ */ new WeakMap(), SERIALIZE_TO_IPC_FN)]() {
      return `__CHANNEL__:${this.id}`;
    }
    toJSON() {
      return this[SERIALIZE_TO_IPC_FN]();
    }
  };
  async function invoke(cmd, args = {}, options) {
    return window.__TAURI_INTERNALS__.invoke(cmd, args, options);
  }
  var Resource = class {
    get rid() {
      return __classPrivateFieldGet(this, _Resource_rid, "f");
    }
    constructor(rid) {
      _Resource_rid.set(this, void 0);
      __classPrivateFieldSet(this, _Resource_rid, rid, "f");
    }
    /**
     * Destroys and cleans up this resource from memory.
     * **You should not call any method on this object anymore and should drop any reference to it.**
     */
    async close() {
      return invoke("plugin:resources|close", {
        rid: this.rid
      });
    }
  };
  _Resource_rid = /* @__PURE__ */ new WeakMap();

  // node_modules/@tauri-apps/api/event.js
  var TauriEvent;
  (function(TauriEvent2) {
    TauriEvent2["WINDOW_RESIZED"] = "tauri://resize";
    TauriEvent2["WINDOW_MOVED"] = "tauri://move";
    TauriEvent2["WINDOW_CLOSE_REQUESTED"] = "tauri://close-requested";
    TauriEvent2["WINDOW_DESTROYED"] = "tauri://destroyed";
    TauriEvent2["WINDOW_FOCUS"] = "tauri://focus";
    TauriEvent2["WINDOW_BLUR"] = "tauri://blur";
    TauriEvent2["WINDOW_SCALE_FACTOR_CHANGED"] = "tauri://scale-change";
    TauriEvent2["WINDOW_THEME_CHANGED"] = "tauri://theme-changed";
    TauriEvent2["WINDOW_CREATED"] = "tauri://window-created";
    TauriEvent2["WINDOW_SUSPENDED"] = "tauri://suspended";
    TauriEvent2["WINDOW_RESUMED"] = "tauri://resumed";
    TauriEvent2["WEBVIEW_CREATED"] = "tauri://webview-created";
    TauriEvent2["DRAG_ENTER"] = "tauri://drag-enter";
    TauriEvent2["DRAG_OVER"] = "tauri://drag-over";
    TauriEvent2["DRAG_DROP"] = "tauri://drag-drop";
    TauriEvent2["DRAG_LEAVE"] = "tauri://drag-leave";
  })(TauriEvent || (TauriEvent = {}));
  async function _unlisten(event, eventId) {
    window.__TAURI_EVENT_PLUGIN_INTERNALS__.unregisterListener(event, eventId);
    await invoke("plugin:event|unlisten", {
      event,
      eventId
    });
  }
  async function listen(event, handler, options) {
    var _a;
    const target = typeof (options === null || options === void 0 ? void 0 : options.target) === "string" ? { kind: "AnyLabel", label: options.target } : (_a = options === null || options === void 0 ? void 0 : options.target) !== null && _a !== void 0 ? _a : { kind: "Any" };
    return invoke("plugin:event|listen", {
      event,
      target,
      handler: transformCallback(handler)
    }).then((eventId) => {
      return async () => _unlisten(event, eventId);
    });
  }

  // node_modules/@tauri-apps/plugin-dialog/dist-js/index.js
  function buttonsToRust(buttons) {
    if (buttons === void 0) {
      return void 0;
    }
    if (typeof buttons === "string") {
      return buttons;
    } else if ("ok" in buttons && "cancel" in buttons) {
      return { OkCancelCustom: [buttons.ok, buttons.cancel] };
    } else if ("yes" in buttons && "no" in buttons && "cancel" in buttons) {
      return {
        YesNoCancelCustom: [buttons.yes, buttons.no, buttons.cancel]
      };
    } else if ("ok" in buttons) {
      return { OkCustom: buttons.ok };
    }
    return void 0;
  }
  async function open(options = {}) {
    if (typeof options === "object") {
      Object.freeze(options);
    }
    return await invoke("plugin:dialog|open", { options });
  }
  async function messageCommand(message2, options) {
    return await invoke("plugin:dialog|message", {
      message: message2,
      title: options?.title,
      kind: options?.kind,
      buttons: buttonsToRust(options?.buttons)
    });
  }
  async function message(message2, options) {
    const opts = typeof options === "string" ? { title: options } : options;
    if (opts && !opts.buttons && opts.okLabel) {
      opts.buttons = { ok: opts.okLabel };
    }
    return messageCommand(message2, opts);
  }

  // node_modules/@tauri-apps/plugin-store/dist-js/index.js
  async function load(path, options) {
    return await Store.load(path, options);
  }
  var Store = class _Store extends Resource {
    constructor(rid) {
      super(rid);
    }
    /**
     * Create a new Store or load the existing store with the path.
     *
     * @example
     * ```typescript
     * import { Store } from '@tauri-apps/api/store';
     * const store = await Store.load('store.json');
     * ```
     *
     * @param path Path to save the store in `app_data_dir`
     * @param options Store configuration options
     */
    static async load(path, options) {
      const rid = await invoke("plugin:store|load", {
        path,
        options
      });
      return new _Store(rid);
    }
    /**
     * Gets an already loaded store.
     *
     * If the store is not loaded, returns `null`. In this case you must {@link Store.load load} it.
     *
     * This function is more useful when you already know the store is loaded
     * and just need to access its instance. Prefer {@link Store.load} otherwise.
     *
     * @example
     * ```typescript
     * import { Store } from '@tauri-apps/api/store';
     * let store = await Store.get('store.json');
     * if (!store) {
     *   store = await Store.load('store.json');
     * }
     * ```
     *
     * @param path Path of the store.
     */
    static async get(path) {
      return await invoke("plugin:store|get_store", { path }).then((rid) => rid ? new _Store(rid) : null);
    }
    async set(key, value) {
      await invoke("plugin:store|set", {
        rid: this.rid,
        key,
        value
      });
    }
    async get(key) {
      const [value, exists] = await invoke("plugin:store|get", {
        rid: this.rid,
        key
      });
      return exists ? value : void 0;
    }
    async has(key) {
      return await invoke("plugin:store|has", {
        rid: this.rid,
        key
      });
    }
    async delete(key) {
      return await invoke("plugin:store|delete", {
        rid: this.rid,
        key
      });
    }
    async clear() {
      await invoke("plugin:store|clear", { rid: this.rid });
    }
    async reset() {
      await invoke("plugin:store|reset", { rid: this.rid });
    }
    async keys() {
      return await invoke("plugin:store|keys", { rid: this.rid });
    }
    async values() {
      return await invoke("plugin:store|values", { rid: this.rid });
    }
    async entries() {
      return await invoke("plugin:store|entries", { rid: this.rid });
    }
    async length() {
      return await invoke("plugin:store|length", { rid: this.rid });
    }
    async reload(options) {
      await invoke("plugin:store|reload", { rid: this.rid, ...options });
    }
    async save() {
      await invoke("plugin:store|save", { rid: this.rid });
    }
    async onKeyChange(key, cb) {
      return await listen("store://change", (event) => {
        if (event.payload.resourceId === this.rid && event.payload.key === key) {
          cb(event.payload.exists ? event.payload.value : void 0);
        }
      });
    }
    async onChange(cb) {
      return await listen("store://change", (event) => {
        if (event.payload.resourceId === this.rid) {
          cb(event.payload.key, event.payload.exists ? event.payload.value : void 0);
        }
      });
    }
  };

  // node_modules/@tauri-apps/plugin-shell/dist-js/index.js
  async function open2(path, openWith) {
    await invoke("plugin:shell|open", {
      path,
      with: openWith
    });
  }

  // src/main.js
  var urlInputEl;
  var selectFileBtn;
  var passwordInputEl;
  var deleteArchiveCb;
  var dirDisplayEl;
  var selectDirBtn;
  var pinnedDirsSelect;
  var pinDirBtn;
  var startBtn;
  var statusTextEl;
  var progressBarContainer;
  var progressBar;
  var terminalOutput;
  var store;
  var isLocalFile = false;
  var pinnedDirs = [];
  async function initStore() {
    try {
      store = await load("store.bin", { autoSave: false });
      const savedDir = await store.get("targetDir");
      if (savedDir) {
        dirDisplayEl.value = savedDir;
      }
      pinnedDirs = await store.get("pinnedDirs") || [];
      renderPinnedDirs();
    } catch (err) {
      console.error("Store load failed:", err);
    }
  }
  function renderPinnedDirs() {
    pinnedDirsSelect.innerHTML = '<option value="" disabled selected>-- Pinned Folders --</option>';
    pinnedDirs.forEach((dir) => {
      const opt = document.createElement("option");
      opt.value = dir;
      opt.textContent = dir;
      pinnedDirsSelect.appendChild(opt);
    });
  }
  async function selectLocalFile() {
    try {
      const selected = await open({
        directory: false,
        multiple: false,
        filters: [{
          name: "Archives",
          extensions: ["zip", "rar", "7z", "torrent"]
        }]
      });
      if (selected) {
        urlInputEl.value = selected;
        isLocalFile = !selected.endsWith(".torrent");
      }
    } catch (err) {
      console.error("File dialog failed:", err);
    }
  }
  async function selectDirectory() {
    try {
      const selected = await open({
        directory: true,
        multiple: false
      });
      if (selected) {
        dirDisplayEl.value = selected;
        if (store) {
          await store.set("targetDir", selected);
          await store.save();
        }
      }
    } catch (err) {
      console.error("Dialog failed:", err);
    }
  }
  async function pinCurrentDirectory() {
    const dir = dirDisplayEl.value.trim();
    if (dir && !pinnedDirs.includes(dir)) {
      pinnedDirs.push(dir);
      if (store) {
        await store.set("pinnedDirs", pinnedDirs);
        await store.save();
      }
      renderPinnedDirs();
    }
  }
  function appendTerminal(text) {
    terminalOutput.textContent += text + "\n";
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
    const percentMatch = text.match(/\((\d+)%\)/);
    if (percentMatch && percentMatch[1]) {
      progressBar.style.width = `${percentMatch[1]}%`;
    }
  }
  function setUiState(disabled) {
    [startBtn, urlInputEl, selectFileBtn, passwordInputEl, deleteArchiveCb, selectDirBtn, pinDirBtn, pinnedDirsSelect, dirDisplayEl].forEach((el) => {
      if (el) el.disabled = disabled;
    });
  }
  async function startDownloadAndExtract() {
    const url = urlInputEl.value.trim();
    const password = passwordInputEl.value.trim() || "";
    const targetDir = dirDisplayEl.value.trim();
    if (!url) {
      statusTextEl.textContent = "Please enter a URL or Local File path.";
      return;
    }
    if (!targetDir) {
      statusTextEl.textContent = "Please select an extraction directory.";
      return;
    }
    if (!isLocalFile && !url.startsWith("http") && !url.startsWith("magnet") && !url.endsWith(".torrent")) {
      isLocalFile = true;
    }
    setUiState(true);
    progressBarContainer.classList.remove("hidden");
    progressBar.style.width = "0%";
    terminalOutput.textContent = "";
    statusTextEl.textContent = "Starting...";
    try {
      let finalPath;
      if (isLocalFile) {
        finalPath = await invoke("extract_local", {
          filePath: url,
          password,
          targetDir,
          deleteArchive: deleteArchiveCb ? deleteArchiveCb.checked : true
        });
      } else {
        finalPath = await invoke("download_and_extract", {
          url,
          password,
          targetDir,
          deleteArchive: deleteArchiveCb ? deleteArchiveCb.checked : true
        });
      }
      statusTextEl.textContent = `Success! Saved to ${finalPath}`;
      progressBar.style.width = "100%";
      progressBar.style.backgroundColor = "var(--success)";
      await message(`Process completed successfully.
Saved to: ${finalPath}`, { title: "Success", kind: "info" });
    } catch (error) {
      console.error(error);
      statusTextEl.textContent = "Error occurred.";
      appendTerminal(`ERROR: ${error}`);
      progressBar.style.backgroundColor = "var(--error)";
      await message(`An error occurred:
${error}`, { title: "Error", kind: "error" });
    } finally {
      setUiState(false);
    }
  }
  window.addEventListener("DOMContentLoaded", () => {
    try {
      const openFlightsimBtn = document.getElementById("open-flightsim-btn");
      if (openFlightsimBtn) {
        openFlightsimBtn.addEventListener("click", () => {
          open2("https://flightsim.to");
        });
      }
      urlInputEl = document.getElementById("url-input");
      selectFileBtn = document.getElementById("select-file-btn");
      passwordInputEl = document.getElementById("password-input");
      deleteArchiveCb = document.getElementById("delete-archive-cb");
      dirDisplayEl = document.getElementById("dir-display");
      selectDirBtn = document.getElementById("select-dir-btn");
      pinnedDirsSelect = document.getElementById("pinned-dirs");
      pinDirBtn = document.getElementById("pin-dir-btn");
      startBtn = document.getElementById("start-btn");
      statusTextEl = document.getElementById("status-text");
      progressBarContainer = document.getElementById("progress-bar-container");
      progressBar = document.getElementById("progress-bar");
      terminalOutput = document.getElementById("terminal-output");
      selectFileBtn.addEventListener("click", selectLocalFile);
      selectDirBtn.addEventListener("click", selectDirectory);
      pinDirBtn.addEventListener("click", pinCurrentDirectory);
      pinnedDirsSelect.addEventListener("change", () => {
        if (pinnedDirsSelect.value) {
          dirDisplayEl.value = pinnedDirsSelect.value;
        }
      });
      urlInputEl.addEventListener("input", () => {
        isLocalFile = false;
      });
      startBtn.addEventListener("click", startDownloadAndExtract);
      listen("status", (event) => {
        statusTextEl.textContent = event.payload;
      });
      listen("download-progress", (event) => {
        appendTerminal(event.payload);
      });
      initStore();
    } catch (e) {
      console.error("Initialization error:", e);
      if (statusTextEl) statusTextEl.textContent = "UI Init Error: " + e;
    }
  });
})();
