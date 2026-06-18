import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open, message } from "@tauri-apps/plugin-dialog";
import { load } from "@tauri-apps/plugin-store";
import { open as openUrl } from "@tauri-apps/plugin-shell";

let urlInputEl;
let selectFileBtn;
let passwordInputEl;
let deleteArchiveCb;
let dirDisplayEl;
let selectDirBtn;
let pinnedDirsSelect;
let pinDirBtn;
let startBtn;
let statusTextEl;
let progressBarContainer;
let progressBar;
let terminalOutput;
let store;

let isLocalFile = false;
let pinnedDirs = [];

async function initStore() {
  try {
    store = await load("store.bin", { autoSave: false });
    const savedDir = await store.get("targetDir");
    if (savedDir) {
      dirDisplayEl.value = savedDir;
    }
    
    pinnedDirs = (await store.get("pinnedDirs")) || [];
    renderPinnedDirs();
  } catch(err) {
    console.error("Store load failed:", err);
  }
}

function renderPinnedDirs() {
  pinnedDirsSelect.innerHTML = '<option value="" disabled selected>-- Pinned Folders --</option>';
  pinnedDirs.forEach(dir => {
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
        name: 'Archives',
        extensions: ['zip', 'rar', '7z', 'torrent']
      }]
    });
    if (selected) {
      urlInputEl.value = selected;
      isLocalFile = !selected.endsWith(".torrent"); 
    }
  } catch(err) {
    console.error("File dialog failed:", err);
  }
}

async function selectDirectory() {
  try {
    const selected = await open({
      directory: true,
      multiple: false,
    });
    if (selected) {
      dirDisplayEl.value = selected;
      if (store) {
        await store.set("targetDir", selected);
        await store.save();
      }
    }
  } catch(err) {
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
  [startBtn, urlInputEl, selectFileBtn, passwordInputEl, deleteArchiveCb, selectDirBtn, pinDirBtn, pinnedDirsSelect, dirDisplayEl].forEach(el => {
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

  // Fallback to auto-detect if the user manually typed a local path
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
        password: password,
        targetDir: targetDir,
        deleteArchive: deleteArchiveCb ? deleteArchiveCb.checked : true,
      });
    } else {
      finalPath = await invoke("download_and_extract", {
        url: url,
        password: password,
        targetDir: targetDir,
        deleteArchive: deleteArchiveCb ? deleteArchiveCb.checked : true,
      });
    }
    
    statusTextEl.textContent = `Success! Saved to ${finalPath}`;
    progressBar.style.width = "100%";
    progressBar.style.backgroundColor = "var(--success)";
    await message(`Process completed successfully.\nSaved to: ${finalPath}`, { title: 'Success', kind: 'info' });
  } catch (error) {
    console.error(error);
    statusTextEl.textContent = "Error occurred.";
    appendTerminal(`ERROR: ${error}`);
    progressBar.style.backgroundColor = "var(--error)";
    await message(`An error occurred:\n${error}`, { title: 'Error', kind: 'error' });
  } finally {
    setUiState(false);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  try {
    const openFlightsimBtn = document.getElementById("open-flightsim-btn");
    if (openFlightsimBtn) {
      openFlightsimBtn.addEventListener("click", () => {
        openUrl("https://flightsim.to");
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
      isLocalFile = false; // reset when typing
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
    if(statusTextEl) statusTextEl.textContent = "UI Init Error: " + e;
  }
});
