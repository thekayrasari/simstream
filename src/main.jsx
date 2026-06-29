import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Folder, FileArchive, Download, Plane, Trash2, Pin } from 'lucide-react';

const { invoke, listen, openDialog, showMessage, storeGet, storeSet, openUrl } = window.electronAPI;

function App() {
  const [url, setUrl] = useState('');
  const [password, setPassword] = useState('');
  const [targetDir, setTargetDir] = useState('');
  const [deleteArchive, setDeleteArchive] = useState(true);
  const [pinnedDirs, setPinnedDirs] = useState([]);
  const [isLocalFile, setIsLocalFile] = useState(false);
  
  const [status, setStatus] = useState('Ready');
  const [terminalOutput, setTerminalOutput] = useState('');
  const [progress, setProgress] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const terminalRef = useRef(null);

  useEffect(() => {
    async function init() {
      const savedDir = await storeGet("targetDir");
      if (savedDir) setTargetDir(savedDir);
      const savedPinned = await storeGet("pinnedDirs");
      if (savedPinned) setPinnedDirs(savedPinned);
    }
    init();

    const unsubStatus = listen("status", (data) => setStatus(data.payload));
    const unsubProgress = listen("download-progress", (data) => {
      setTerminalOutput(prev => prev + data.payload + '\n');
      const match = data.payload.match(/\((\d+)%\)/);
      if (match && match[1]) {
        setProgress(parseInt(match[1]));
      }
    });

    return () => {
      unsubStatus.then(f => f());
      unsubProgress.then(f => f());
    };
  }, []);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [terminalOutput]);

  const handleBrowseFile = async () => {
    const selected = await openDialog({
      directory: false,
      filters: [{ name: 'Archives', extensions: ['zip', 'rar', '7z', 'torrent'] }]
    });
    if (selected) {
      setUrl(selected);
      setIsLocalFile(!selected.endsWith(".torrent"));
    }
  };

  const handleBrowseDir = async () => {
    const selected = await openDialog({ directory: true });
    if (selected) {
      setTargetDir(selected);
      await storeSet("targetDir", selected);
    }
  };

  const handlePinDir = async () => {
    if (targetDir && !pinnedDirs.includes(targetDir)) {
      const newDirs = [...pinnedDirs, targetDir];
      setPinnedDirs(newDirs);
      await storeSet("pinnedDirs", newDirs);
    }
  };

  const startProcess = async () => {
    if (!url) { setStatus("Please enter a URL or Local File path."); return; }
    if (!targetDir) { setStatus("Please select an extraction directory."); return; }

    setIsProcessing(true);
    setProgress(0);
    setTerminalOutput('');
    setStatus("Starting...");

    let localFlag = isLocalFile;
    if (!isLocalFile && !url.startsWith("http") && !url.startsWith("magnet") && !url.endsWith(".torrent")) {
      localFlag = true;
      setIsLocalFile(true);
    }

    try {
      const command = localFlag ? "extract_local" : "download_and_extract";
      const finalPath = await invoke(command, {
        filePath: url,
        url: url,
        password,
        targetDir,
        deleteArchive
      });
      
      setStatus(`Success! Saved to ${finalPath}`);
      setProgress(100);
      await showMessage(`Process completed successfully.\nSaved to: ${finalPath}`, { title: 'Success', kind: 'info' });
    } catch (error) {
      console.error(error);
      setStatus("Error occurred.");
      setTerminalOutput(prev => prev + `ERROR: ${error.message || error}\n`);
      await showMessage(`An error occurred:\n${error.message || error}`, { title: 'Error', kind: 'error' });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col overflow-hidden relative p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-blue/10 border border-accent-blue/20 flex items-center justify-center shadow-lg shadow-accent-blue/20">
            <Plane className="w-5 h-5 text-accent-blue" />
          </div>
          SimStream
        </h1>
        <button 
          onClick={() => openUrl("https://flightsim.to")}
          className="glass-button px-4 py-2 text-sm font-semibold text-accent-red border-accent-red/20 hover:bg-accent-red/10"
        >
          Browse flightsim.to
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pb-6 pr-2">
        {/* Source Panel */}
        <div className="glass-panel p-6 space-y-4 relative mt-3">
          <h2 className="label-text absolute -top-2 left-6 bg-[#0f1115] px-2 rounded-full border border-white/5">Source</h2>
          <div className="flex gap-3">
            <div className="flex-1 bg-black/20 rounded-xl border border-white/5 flex items-center px-4 py-2 focus-within:border-accent-blue/50 transition-colors">
              <FileArchive className="w-4 h-4 text-text-secondary mr-3" />
              <input 
                type="text" 
                className="bg-transparent w-full outline-none text-sm text-text-primary placeholder:text-text-secondary/50"
                placeholder="https://..., magnet:?..., or select a file"
                value={url}
                onChange={e => { setUrl(e.target.value); setIsLocalFile(false); }}
                disabled={isProcessing}
              />
            </div>
            <button onClick={handleBrowseFile} disabled={isProcessing} className="glass-button px-4 py-2 w-32 text-sm text-accent-blue hover:text-accent-blue/80 font-bold tracking-wide">
              BROWSE FILE
            </button>
          </div>
          
          <div className="flex gap-3">
            <div className="flex-1 bg-black/20 rounded-xl border border-white/5 flex items-center px-4 py-2 focus-within:border-accent-blue/50 transition-colors">
              <input 
                type="text" 
                className="bg-transparent w-full outline-none text-sm text-text-primary placeholder:text-text-secondary/50"
                placeholder="Archive Password (Optional)"
                value={password}
                onChange={e => setPassword(e.target.value)}
                disabled={isProcessing}
              />
            </div>
          </div>
        </div>

        {/* Destination Panel */}
        <div className="glass-panel p-6 space-y-4 relative mt-3">
          <h2 className="label-text absolute -top-2 left-6 bg-[#0f1115] px-2 rounded-full border border-white/5">Destination</h2>
          <div className="flex gap-3">
            <div className="flex-1 bg-black/20 rounded-xl border border-white/5 flex items-center px-4 py-2 focus-within:border-accent-green/50 transition-colors">
              <Folder className="w-4 h-4 text-text-secondary mr-3" />
              <input 
                type="text" 
                className="bg-transparent w-full outline-none text-sm text-text-primary placeholder:text-text-secondary/50"
                placeholder="Select extraction folder..."
                value={targetDir}
                onChange={e => setTargetDir(e.target.value)}
                disabled={isProcessing}
              />
            </div>
            <button onClick={handleBrowseDir} disabled={isProcessing} className="glass-button px-4 py-2 w-32 text-sm text-accent-green hover:text-accent-green/80 font-bold tracking-wide">
              BROWSE DIR
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 bg-black/10 rounded-xl p-3 border border-white/5">
            <div className="flex items-center gap-2">
              <Pin className="w-4 h-4 text-accent-green/70" />
              <select 
                className="bg-transparent outline-none text-sm text-text-primary cursor-pointer w-48"
                value=""
                onChange={e => setTargetDir(e.target.value)}
                disabled={isProcessing}
              >
                <option value="" disabled>-- Pinned Folders --</option>
                {pinnedDirs.map((dir, i) => (
                  <option key={i} value={dir} className="bg-[#0f1115]">{dir}</option>
                ))}
              </select>
            </div>
            <button onClick={handlePinDir} disabled={isProcessing} className="text-[10px] font-bold tracking-widest text-text-secondary hover:text-white px-3 py-1 rounded bg-white/5 hover:bg-white/10 transition-colors uppercase">
              Pin Current
            </button>
          </div>
        </div>

        {/* Settings Panel */}
        <div className="glass-panel p-4 flex items-center gap-3">
          <Trash2 className="w-4 h-4 text-accent-orange/70 ml-2" />
          <label className="text-sm text-text-primary flex items-center gap-3 cursor-pointer">
            <input 
              type="checkbox" 
              checked={deleteArchive}
              onChange={e => setDeleteArchive(e.target.checked)}
              disabled={isProcessing}
              className="w-4 h-4 rounded border-white/10 bg-black/20 text-accent-blue focus:ring-accent-blue/50 focus:ring-offset-0"
            />
            Auto-delete archive after extraction
          </label>
        </div>
      </div>

      {/* Footer / Action */}
      <div className="pt-4 border-t border-white/5 flex flex-col gap-4">
        {isProcessing && (
          <div className="glass-panel p-4 flex gap-4 items-start relative overflow-hidden">
            <div className="absolute inset-0 bg-accent-blue/5 pointer-events-none" />
            <div className="relative shrink-0 z-10">
              <div className="w-12 h-12 rounded-xl bg-accent-blue/10 border border-accent-blue/20 flex items-center justify-center">
                <Download className="w-6 h-6 text-accent-blue" />
              </div>
              <div className="absolute inset-0 rounded-xl border-2 border-accent-blue/30 animate-ping" />
            </div>
            <div className="flex-1 min-w-0 z-10">
              <div className="flex justify-between items-end mb-2">
                <span className="text-sm font-semibold text-accent-blue truncate">{status}</span>
                <span className="text-xs font-bold text-accent-blue">{progress}%</span>
              </div>
              <div className="w-full h-1.5 bg-black/40 rounded-full overflow-hidden border border-white/5">
                <div className="h-full bg-accent-blue transition-all duration-300 ease-out shadow-[0_0_10px_rgba(59,130,246,0.5)]" style={{ width: `${progress}%` }} />
              </div>
              <div 
                ref={terminalRef}
                className="mt-3 text-[10px] font-mono text-text-secondary/70 h-16 overflow-y-auto whitespace-pre-wrap break-all bg-black/20 p-2 rounded border border-white/5"
              >
                {terminalOutput}
              </div>
            </div>
          </div>
        )}

        <button 
          onClick={startProcess}
          disabled={isProcessing}
          className="w-full py-4 rounded-[1.5rem] bg-accent-blue hover:bg-blue-400 text-white font-bold tracking-widest transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2 shadow-lg shadow-accent-blue/20 uppercase"
        >
          {isProcessing ? 'Processing...' : 'Download & Extract'}
        </button>
      </div>
    </div>
  );
}

const container = document.getElementById('root');
const root = createRoot(container);
root.render(<App />);
