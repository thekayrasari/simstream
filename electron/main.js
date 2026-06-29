const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const Store = require('electron-store');

const store = new Store();

const isDev = !app.isPackaged;
const resourcesPath = isDev ? path.join(__dirname, '..') : process.resourcesPath;
const binPath = path.join(resourcesPath, 'bin');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 750,
    icon: path.join(__dirname, '../logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../src/index.html'));
  if (isDev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC handlers
ipcMain.handle('dialog:open', async (event, options) => {
  const electronOptions = {
    properties: [options.directory ? 'openDirectory' : 'openFile'],
  };
  if (options.filters) {
    electronOptions.filters = options.filters.map(f => ({ name: f.name, extensions: f.extensions }));
  }
  
  const result = await dialog.showOpenDialog(mainWindow, electronOptions);
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:message', async (event, msg, options) => {
  return dialog.showMessageBox(mainWindow, {
    message: msg,
    title: options?.title || 'Message',
    type: options?.kind === 'error' ? 'error' : 'info'
  });
});

ipcMain.handle('store:get', (event, key) => {
  return store.get(key);
});

ipcMain.handle('store:set', (event, key, value) => {
  store.set(key, value);
});

ipcMain.handle('shell:openUrl', (event, url) => {
  return shell.openExternal(url);
});

function cleanupTmpDirs(targetDir) {
  if (!fs.existsSync(targetDir)) return;
  const files = fs.readdirSync(targetDir);
  for (const file of files) {
    if (file.startsWith('.tmp_')) {
      fs.rmSync(path.join(targetDir, file), { recursive: true, force: true });
    }
  }
}

async function extractArchiveHelper(originalArchivePath, targetDir, password) {
  let currentArchivePath = originalArchivePath;
  const archiveName = path.parse(originalArchivePath).name;
  
  const allTmpDirs = [];
  let addonRoot = null;
  let depth = 0;
  
  let currentTmpDir = path.join(targetDir, `.tmp_${archiveName}`);

  while (depth <= 10) {
    fs.mkdirSync(currentTmpDir, { recursive: true });
    allTmpDirs.push(currentTmpDir);

    mainWindow.webContents.send('status', { payload: `Extracting ${path.basename(currentArchivePath)}...` });

    const extractionArgs = ['x', '-y', `-o${currentTmpDir}`];
    if (password) {
      extractionArgs.push(`-p${password}`);
    }
    extractionArgs.push(currentArchivePath);

    const _7zPath = path.join(binPath, '7z.exe');
    
    await new Promise((resolve, reject) => {
      const p = spawn(_7zPath, extractionArgs);
      
      let stderr = '';
      p.stderr.on('data', data => stderr += data.toString());
      
      p.on('close', code => {
        if (code === 0) resolve();
        else reject(new Error(`Extraction failed (code ${code}): ${stderr}`));
      });
      p.on('error', err => reject(err));
    });

    let foundManifest = false;
    let innerArchive = null;

    // Recursive search for manifest or nested archive
    function walkSync(dir) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const filepath = path.join(dir, file);
        const stat = fs.statSync(filepath);
        if (stat.isDirectory()) {
          walkSync(filepath);
        } else {
          const lowerName = file.toLowerCase();
          if (lowerName === 'manifest.json' || lowerName === 'layout.json') {
            addonRoot = path.dirname(filepath);
            foundManifest = true;
          } else if (!innerArchive && (lowerName.endsWith('.zip') || lowerName.endsWith('.rar') || lowerName.endsWith('.7z'))) {
            innerArchive = filepath;
          }
        }
      }
    }
    walkSync(currentTmpDir);

    if (foundManifest) {
      break;
    } else if (innerArchive) {
      currentArchivePath = innerArchive;
      depth++;
      const innerName = path.parse(innerArchive).name;
      currentTmpDir = path.join(targetDir, `.tmp_${innerName}_lvl${depth}`);
    } else {
      break;
    }
  }

  let finalDest;
  if (addonRoot) {
    const rootName = path.basename(addonRoot);
    const destName = allTmpDirs.includes(addonRoot) ? archiveName : rootName;
    finalDest = path.join(targetDir, destName);
    
    if (fs.existsSync(finalDest)) {
      fs.rmSync(finalDest, { recursive: true, force: true });
    }
    fs.renameSync(addonRoot, finalDest);
  } else {
    const entries = fs.readdirSync(currentTmpDir);
    let isSingleDir = false;
    let singleDirName = '';
    
    if (entries.length === 1) {
      const entryPath = path.join(currentTmpDir, entries[0]);
      if (fs.statSync(entryPath).isDirectory()) {
        isSingleDir = true;
        singleDirName = entries[0];
      }
    }

    if (isSingleDir) {
      const rootFolder = path.join(currentTmpDir, singleDirName);
      const destName = singleDirName === '' ? 'Extracted' : singleDirName;
      finalDest = path.join(targetDir, destName);
      if (fs.existsSync(finalDest)) {
        fs.rmSync(finalDest, { recursive: true, force: true });
      }
      fs.renameSync(rootFolder, finalDest);
    } else {
      finalDest = path.join(targetDir, archiveName);
      if (fs.existsSync(finalDest)) {
        fs.rmSync(finalDest, { recursive: true, force: true });
      }
      fs.renameSync(currentTmpDir, finalDest);
    }
  }

  for (const dir of allTmpDirs) {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  mainWindow.webContents.send('status', { payload: "Done!" });
  return finalDest;
}

ipcMain.handle('extract_local', async (event, args) => {
  const { filePath, password, targetDir, deleteArchive } = args;
  
  if (!fs.existsSync(filePath)) {
    throw new Error("File does not exist.");
  }

  cleanupTmpDirs(targetDir);

  const result = await extractArchiveHelper(filePath, targetDir, password);

  if (deleteArchive) {
    try { fs.unlinkSync(filePath); } catch (e) {}
  }

  return result;
});

ipcMain.handle('download_and_extract', async (event, args) => {
  const { url, password, targetDir, deleteArchive } = args;

  cleanupTmpDirs(targetDir);

  mainWindow.webContents.send('status', { payload: "Starting download..." });

  const ariaArgs = ['--seed-time=0', '-d', targetDir];
  if (!url.startsWith('magnet:') && !url.endsWith('.torrent')) {
    ariaArgs.push('-x', '16', '-s', '16');
  }
  ariaArgs.push(url);

  const aria2cPath = path.join(binPath, 'aria2c-x86_64-pc-windows-msvc.exe');

  await new Promise((resolve, reject) => {
    const p = spawn(aria2cPath, ariaArgs);
    
    p.stdout.on('data', data => {
      mainWindow.webContents.send('download-progress', { payload: data.toString() });
    });
    
    p.stderr.on('data', data => {
      mainWindow.webContents.send('download-progress', { payload: data.toString() });
    });

    p.on('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`Download failed with code ${code}`));
    });
    p.on('error', err => reject(err));
  });

  mainWindow.webContents.send('status', { payload: "Download complete. Finding archive..." });

  const files = fs.readdirSync(targetDir);
  let latestArchive = null;
  let latestModTime = 0;

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (ext === '.zip' || ext === '.7z' || ext === '.rar') {
      const fullPath = path.join(targetDir, file);
      const stat = fs.statSync(fullPath);
      if (stat.mtimeMs > latestModTime) {
        latestModTime = stat.mtimeMs;
        latestArchive = fullPath;
      }
    }
  }

  if (!latestArchive) {
    throw new Error("Download finished, but no archive found to extract.");
  }

  const result = await extractArchiveHelper(latestArchive, targetDir, password);

  if (deleteArchive) {
    try { fs.unlinkSync(latestArchive); } catch (e) {}
  }

  return result;
});
