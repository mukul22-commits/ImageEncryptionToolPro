import { useRef, useState } from 'react';
import { Unlock, FolderOpen, Eye, EyeOff, Download } from 'lucide-react';
import { downloadBase64File } from '../utils/export';

interface DecryptResult {
  filename: string;
  mimeType: string;
  format: string;
  time: number;
  inputSize: number;
  outputSize: number;
  sha256: string;
  dataBase64: string;
}

export function DecryptPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Waiting...');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DecryptResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileChosen = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    setError(null);
    setResult(null);
    setProgress(0);
    setStatus('Encrypted file selected. Ready to decrypt.');
  };

  const loadSampleEncrypted = async () => {
    try {
      setError(null);
      const res = await fetch('/samples/sample.enc');
      if (!res.ok) throw new Error('Sample encrypted file not available.');
      const blob = await res.blob();
      const file = new File([blob], 'sample.enc', { type: 'application/octet-stream' });
      handleFileChosen(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sample encrypted file.');
    }
  };

  const handleDecrypt = async () => {
    setError(null);
    if (!selectedFile) {
      setError('Please select an encrypted file.');
      return;
    }
    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    setIsProcessing(true);
    setProgress(35);
    setStatus('Deriving AES-256 key and verifying GCM tag...');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('password', password);

      const res = await fetch('/api/decrypt', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Decryption failed.');
      }

      setProgress(100);
      setStatus('Decryption Completed Successfully');
      setResult(data);
      downloadBase64File(data.dataBase64, data.filename, data.mimeType);
    } catch (err) {
      setProgress(0);
      setStatus('Decryption Failed');
      setError(err instanceof Error ? err.message : 'Decryption failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const decryptedPreviewSrc =
    result && result.mimeType.startsWith('image/')
      ? `data:${result.mimeType};base64,${result.dataBase64}`
      : null;

  return (
    <div className="max-w-2xl mx-auto flex flex-col items-center py-6 space-y-5">
      <h2 className="text-[28px] font-bold text-[#00F5A0] flex items-center gap-2.5">
        <Unlock className="w-7 h-7" />
        <span>Decrypt Image</span>
      </h2>

      <div className="w-full bg-[#111827] border border-[#2D3748] rounded-[15px] p-6 flex flex-col items-center space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".enc,application/octet-stream"
          className="hidden"
          onChange={(e) => handleFileChosen(e.target.files?.[0] ?? null)}
        />

        <p className="text-sm text-[#A1A1AA]">
          {selectedFile
            ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(2)} KB)`
            : 'No encrypted file selected'}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2.5 rounded-lg bg-[#0099FF] hover:bg-[#0088E6] text-white font-medium text-sm flex items-center gap-2 cursor-pointer transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Select Encrypted File</span>
          </button>

          <button
            type="button"
            onClick={loadSampleEncrypted}
            className="px-4 py-2.5 rounded-lg bg-[#1F2937] hover:bg-[#2D3748] text-[#A1A1AA] hover:text-white text-sm cursor-pointer transition-colors"
          >
            Load Sample (sample.enc)
          </button>
        </div>

        <div className="w-full max-w-xs relative">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter Password (min 8 chars)"
            className="w-full px-4 py-2.5 pr-10 rounded-lg bg-[#0B1220] border border-[#2D3748] text-white placeholder-[#A1A1AA] text-sm focus:outline-none focus:border-[#00F5A0]"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white cursor-pointer"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full max-w-lg space-y-2 pt-2">
          <div className="w-full h-3 bg-[#0B1220] rounded-full overflow-hidden border border-[#2D3748]">
            <div
              className="h-full bg-[#00F5A0] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-center text-sm text-[#A1A1AA]">{status}</p>
        </div>

        {error && (
          <div className="w-full max-w-lg bg-[#FF5252]/10 border border-[#FF5252]/40 text-[#FF5252] text-sm rounded-lg px-4 py-2.5 text-center">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleDecrypt}
          disabled={isProcessing}
          className="w-[220px] py-2.5 rounded-lg bg-[#00F5A0] hover:bg-[#00DC8E] disabled:opacity-60 text-black font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Unlock className="w-4 h-4" />
          <span>{isProcessing ? 'Decrypting...' : 'Decrypt'}</span>
        </button>

        {result && (
          <div className="w-full max-w-lg bg-[#0B1220] border border-[#00C853]/40 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#00C853] font-semibold text-sm">Image decrypted successfully</span>
              <button
                type="button"
                onClick={() => downloadBase64File(result.dataBase64, result.filename, result.mimeType)}
                className="px-3 py-1.5 rounded bg-[#1F2937] hover:bg-[#2D3748] text-[#00F5A0] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download {result.filename}</span>
              </button>
            </div>

            {decryptedPreviewSrc && (
              <img
                src={decryptedPreviewSrc}
                alt="Decrypted output"
                className="max-h-56 mx-auto rounded-lg border border-[#2D3748] object-contain"
              />
            )}

            <div className="text-[#A1A1AA] space-y-1">
              <p>
                Format: {result.format} | Time: {result.time}s | Output: {result.outputSize} bytes
              </p>
              <p className="break-all">SHA-256: <span className="text-white font-mono">{result.sha256}</span></p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
