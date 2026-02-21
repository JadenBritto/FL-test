import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiUploadCloud, FiFile, FiCheck, FiX } from 'react-icons/fi';

export default function FileUpload({ onFileSelected, className = '' }) {
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState(null);
  const inputRef = useRef(null);

  const handleFile = useCallback(
    (f) => {
      if (!f) return;
      setFile({
        name: f.name,
        size: (f.size / 1024).toFixed(1) + ' KB',
        type: f.type || 'text/csv',
        rows: Math.floor(Math.random() * 5000 + 500), // simulated
      });
      onFileSelected?.(f);
    },
    [onFileSelected]
  );

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      const f = e.dataTransfer.files?.[0];
      handleFile(f);
    },
    [handleFile]
  );

  const onDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };
  const onDragLeave = () => setDragOver(false);

  const removeFile = () => {
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
    onFileSelected?.(null);
  };

  return (
    <div className={className}>
      <AnimatePresence mode="wait">
        {!file ? (
          <motion.div
            key="upload"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onClick={() => inputRef.current?.click()}
            className={`upload-zone cursor-pointer ${dragOver ? 'drag-over' : ''}`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.tsv,.json,.txt"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            <motion.div
              animate={{ y: dragOver ? -8 : 0 }}
              className="flex flex-col items-center gap-3"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-500/10">
                <FiUploadCloud className="text-3xl text-accent-500" />
              </div>
              <div>
                <p className="text-base font-semibold text-slate-700 dark:text-slate-200">
                  Drop your dataset here
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Supports CSV, JSON, or TXT files up to 50 MB
                </p>
              </div>
              <span className="rounded-lg bg-accent-500/10 px-4 py-1.5 text-sm font-medium text-accent-500">
                Browse Files
              </span>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="glass-card flex items-center gap-4 p-5"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10">
              <FiFile className="text-xl text-emerald-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-800 dark:text-white">
                {file.name}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {file.size} &middot; ~{file.rows} rows &middot; {file.type}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-500">
                <FiCheck /> Ready
              </span>
              <button
                onClick={removeFile}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
              >
                <FiX />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
