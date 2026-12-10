import { useRef, useState } from 'react';
import { Lock, FolderOpen, Eye, EyeOff, Download } from 'lucide-react';
import { downloadBase64File } from '../utils/export';

interface EncryptResult {
  filename: string;
  time: number;
  inputSize: number;
  outputSize: number;
  sha256: string;
  dataBase64: string;
}

export function EncryptPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Waiting...');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EncryptResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileChosen = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    setError(null);
    setResult(null);
    setProgress(0);
    setStatus('Image selected. Ready to encrypt.');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const loadSampleImage = async () => {
    try {
      setError(null);
      const res = await fetch('/samples/samples.jpg');
      if (!res.ok) throw new Error('Sample image not available.');
      const blob = await res.blob();
      const file = new File([blob], 'samples.jpg', { type: 'image/jpeg' });
      handleFileChosen(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sample image.');
    }
  };

  const handleEncrypt = async () => {
    setError(null);
    if (!selectedFile) {
      setError('Please select an image.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setIsProcessing(true);
    setProgress(25);
    setStatus('Deriving AES-256 key (PBKDF2-SHA256, 200,000 iterations)...');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('password', password);

      setProgress(55);
      const res = await fetch('/api/encrypt', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Encryption failed.');
      }

      setProgress(100);
      setStatus('Encryption Completed Successfully');
      setResult(data);
      downloadBase64File(data.dataBase64, data.filename, 'application/octet-stream');
    } catch (err) {
      setProgress(0);
      setStatus('Encryption Failed');
      setError(err instanceof Error ? err.message : 'Encryption failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col items-center py-6 space-y-5">
      <h2 className="text-[28px] font-bold text-[#00F5A0] flex items-center gap-2.5">
        <Lock className="w-7 h-7" />
        <span>Encrypt Image</span>
      </h2>

      <div className="w-full bg-[#111827] border border-[#2D3748] rounded-[15px] p-6 flex flex-col items-center space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.bmp,.gif,.tiff,.webp,image/*"
          className="hidden"
          onChange={(e) => handleFileChosen(e.target.files?.[0] ?? null)}
        />

        <p className="text-sm text-[#A1A1AA]">
          {selectedFile ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(2)} KB)` : 'No file selected'}
        </p>

        {previewUrl && (
          <img
            src={previewUrl}
            alt="Selected preview"
            className="max-h-44 rounded-lg border border-[#2D3748] object-contain"
          />
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2.5 rounded-lg bg-[#0099FF] hover:bg-[#0088E6] text-white font-medium text-sm flex items-center gap-2 cursor-pointer transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Select Image</span>
          </button>

          <button
            type="button"
            onClick={loadSampleImage}
            className="px-4 py-2.5 rounded-lg bg-[#1F2937] hover:bg-[#2D3748] text-[#A1A1AA] hover:text-white text-sm cursor-pointer transition-colors"
          >
            Load Sample (samples.jpg)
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
          onClick={handleEncrypt}
          disabled={isProcessing}
          className="w-[220px] py-2.5 rounded-lg bg-[#00F5A0] hover:bg-[#00DC8E] disabled:opacity-60 text-black font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Lock className="w-4 h-4" />
          <span>{isProcessing ? 'Encrypting...' : 'Encrypt'}</span>
        </button>

        {result && (
          <div className="w-full max-w-lg bg-[#0B1220] border border-[#00C853]/40 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#00C853] font-semibold text-sm">Image encrypted successfully</span>
              <button
                type="button"
                onClick={() => downloadBase64File(result.dataBase64, result.filename)}
                className="px-3 py-1.5 rounded bg-[#1F2937] hover:bg-[#2D3748] text-[#00F5A0] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download {result.filename}</span>
              </button>
            </div>
            <div className="text-[#A1A1AA] space-y-1 pt-1">
              <p>Time: {result.time}s | Input: {result.inputSize} bytes | Output: {result.outputSize} bytes</p>
              <p className="break-all">SHA-256: <span className="text-white font-mono">{result.sha256}</span></p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
