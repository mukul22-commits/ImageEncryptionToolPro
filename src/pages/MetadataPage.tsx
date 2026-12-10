import { useRef, useState } from 'react';
import {
  FolderOpen,
  FlaskConical,
  FileJson,
  FileSpreadsheet,
  FileText,
  Eraser,
  Copy,
  Check,
} from 'lucide-react';
import type { MetadataAnalysis } from '../types';
import {
  downloadBlob,
  exportCsvReport,
  exportJsonReport,
  exportPdfReport,
  sanitizeImageViaCanvas,
} from '../utils/export';

export function MetadataPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<MetadataAnalysis | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('Ready');
  const [error, setError] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleFileChosen = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    setAnalysis(null);
    setError(null);
    setProgress(10);
    setStatusMessage('Image Loaded Successfully');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const loadSample = async () => {
    try {
      setError(null);
      const res = await fetch('/samples/samples.jpg');
      if (!res.ok) throw new Error('Sample image unavailable.');
      const blob = await res.blob();
      const file = new File([blob], 'samples.jpg', { type: 'image/jpeg' });
      handleFileChosen(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sample image.');
    }
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError('Please select an image first.');
      return;
    }

    setError(null);
    setIsAnalyzing(true);
    setStatusMessage('Analyzing Image...');
    setProgress(25);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      setProgress(50);
      const res = await fetch('/api/metadata/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Analysis failed.');
      }

      setAnalysis(data);
      setProgress(100);
      setStatusMessage('Analysis Completed');
    } catch (err) {
      setProgress(0);
      setStatusMessage('Analysis Failed');
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSanitize = async () => {
    if (!selectedFile) return;
    try {
      setStatusMessage('Stripping EXIF & metadata...');
      const { blob, filename } = await sanitizeImageViaCanvas(selectedFile);
      downloadBlob(blob, filename);
      setStatusMessage(`Sanitized image exported as ${filename}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sanitize metadata.');
    }
  };

  const copyHash = async (label: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedHash(label);
    setTimeout(() => setCopiedHash(null), 1500);
  };

  const securityScore = analysis?.securityScore ?? 0;
  const securityColor =
    securityScore >= 80
      ? 'text-[#00C853]'
      : securityScore >= 60
        ? 'text-[#FFC107]'
        : 'text-[#FF5252]';
  const securityMessage = !analysis
    ? 'Waiting for analysis...'
    : securityScore >= 80
      ? 'Excellent'
      : securityScore >= 60
        ? 'Average'
        : 'Needs Attention';

  const riskLevel = analysis?.risk['Risk Level'];
  const riskColor =
    riskLevel === 'Low'
      ? 'text-[#00C853]'
      : riskLevel === 'Medium'
        ? 'text-[#FFC107]'
        : 'text-[#FF5252]';

  const metadataSections: Array<{ title: string; entries: Array<[string, string]> }> = analysis
    ? [
        {
          title: 'basic',
          entries: Object.entries(analysis.basic).map(([k, v]) => [k, String(v)]),
        },
        {
          title: 'file',
          entries: Object.entries(analysis.file).map(([k, v]) => [k, String(v)]),
        },
        {
          title: 'hashes',
          entries: Object.entries(analysis.hashes).map(([k, v]) => [k, String(v)]),
        },
        {
          title: 'entropy',
          entries: [['entropy', String(analysis.entropy)]],
        },
        {
          title: 'risk',
          entries: Object.entries(analysis.risk).map(([k, v]) => [
            k,
            Array.isArray(v) ? v.join(', ') : String(v),
          ]),
        },
        {
          title: 'exif',
          entries:
            Object.keys(analysis.exif).length > 0
              ? Object.entries(analysis.exif).map(([k, v]) => [
                  k,
                  typeof v === 'object' ? JSON.stringify(v) : String(v),
                ])
              : [['EXIF', 'No EXIF tags found']],
        },
      ]
    : [];

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.bmp,.gif,.webp,.tiff,image/*"
          className="hidden"
          onChange={(e) => handleFileChosen(e.target.files?.[0] ?? null)}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-2 rounded-lg bg-[#0099FF] hover:bg-[#0088E6] text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
          <span>Select Image</span>
        </button>

        <button
          type="button"
          onClick={loadSample}
          className="px-3.5 py-2 rounded-lg bg-[#1F2937] hover:bg-[#2D3748] text-[#A1A1AA] hover:text-white text-sm cursor-pointer"
        >
          Sample
        </button>

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={isAnalyzing}
          className="px-4 py-2 rounded-lg bg-[#00F5A0] hover:bg-[#00DC8E] disabled:opacity-60 text-black text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <FlaskConical className="w-4 h-4" />
          <span>{isAnalyzing ? 'Analyzing...' : 'Analyze'}</span>
        </button>

        <button
          type="button"
          disabled={!analysis}
          onClick={() => {
            if (analysis) {
              exportJsonReport(analysis);
              setStatusMessage('JSON Report Exported');
            }
          }}
          className="px-3.5 py-2 rounded-lg bg-[#111827] border border-[#2D3748] hover:bg-[#1F2937] disabled:opacity-40 text-white text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          <FileJson className="w-4 h-4 text-[#00E5FF]" />
          <span>JSON</span>
        </button>

        <button
          type="button"
          disabled={!analysis}
          onClick={() => {
            if (analysis) {
              exportCsvReport(analysis);
              setStatusMessage('CSV Report Exported');
            }
          }}
          className="px-3.5 py-2 rounded-lg bg-[#111827] border border-[#2D3748] hover:bg-[#1F2937] disabled:opacity-40 text-white text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#00F5A0]" />
          <span>CSV</span>
        </button>

        <button
          type="button"
          disabled={!analysis}
          onClick={() => {
            if (analysis) {
              exportPdfReport(analysis);
              setStatusMessage('PDF Report Exported');
            }
          }}
          className="px-3.5 py-2 rounded-lg bg-[#111827] border border-[#2D3748] hover:bg-[#1F2937] disabled:opacity-40 text-white text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          <FileText className="w-4 h-4 text-[#FFC107]" />
          <span>PDF</span>
        </button>

        <button
          type="button"
          disabled={!selectedFile}
          onClick={handleSanitize}
          className="px-4 py-2 rounded-lg bg-[#111827] border border-[#2D3748] hover:bg-[#1F2937] disabled:opacity-40 text-white text-sm flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
        >
          <Eraser className="w-4 h-4 text-[#00F5A0]" />
          <span>Remove Metadata</span>
        </button>
      </div>

      <p className="text-sm text-[#A1A1AA]">
        {selectedFile ? `Selected : ${selectedFile.name}` : 'No image selected'}
      </p>

      {error && (
        <div className="bg-[#FF5252]/10 border border-[#FF5252]/40 text-[#FF5252] text-sm rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      {/* Main Split Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
        {/* Left Column */}
        <div className="lg:col-span-4 space-y-4">
          {/* Image Preview */}
          <div className="bg-[#111827] border border-[#2D3748] rounded-[15px] p-4 flex flex-col items-center justify-center min-h-[210px]">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Inspector preview"
                className="max-h-[200px] rounded-lg object-contain"
              />
            ) : (
              <span className="text-sm text-[#A1A1AA]">Image preview will appear here</span>
            )}
          </div>

          {/* Security Score Card */}
          <div className="bg-[#111827] border border-[#2D3748] rounded-[15px] p-5 text-center space-y-1.5">
            <h3 className="text-lg font-bold text-[#00F5A0]">Security Score</h3>
            <div className={`text-[34px] font-bold ${analysis ? securityColor : 'text-[#00C853]'}`}>
              {analysis ? `${securityScore}/100` : '0 / 100'}
            </div>
            <p className="text-sm text-[#A1A1AA]">{securityMessage}</p>
          </div>

          {/* Progress Card */}
          <div className="bg-[#111827] border border-[#2D3748] rounded-[15px] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>Analysis Progress</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2.5 bg-[#0B1220] rounded-full overflow-hidden border border-[#2D3748]">
              <div
                className="h-full bg-[#00F5A0] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Risk Card */}
          {analysis && (
            <div className="bg-[#111827] border border-[#2D3748] rounded-[15px] p-5 text-center space-y-2">
              <h3 className="text-lg font-bold text-[#00F5A0]">Privacy Risk</h3>
              <div className={`text-3xl font-bold ${riskColor}`}>{analysis.risk['Risk Level']}</div>
              <p className="text-sm text-white">Risk Score : {analysis.risk['Risk Score']}</p>
              <div className="text-left pt-2 space-y-1">
                {analysis.risk.Reasons.map((reason, idx) => (
                  <p key={idx} className="text-xs text-[#A1A1AA]">
                    • {reason}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="lg:col-span-8 flex flex-col space-y-4">
          {/* Metadata Table */}
          <div className="bg-[#111827] border border-[#2D3748] rounded-[15px] p-5 max-h-[460px] overflow-y-auto space-y-4">
            {!analysis ? (
              <div className="h-[240px] flex items-center justify-center text-sm text-[#A1A1AA]">
                Select an image and click Analyze to inspect metadata, EXIF, entropy, and privacy risks.
              </div>
            ) : (
              metadataSections.map((section) => (
                <div key={section.title} className="space-y-2">
                  <h4 className="text-base font-bold text-[#00E5FF] uppercase tracking-wide border-b border-[#2D3748] pb-1">
                    {section.title}
                  </h4>
                  <div className="space-y-1.5">
                    {section.entries.map(([key, value]) => (
                      <div key={key} className="grid grid-cols-12 gap-3 text-xs py-1">
                        <span className="col-span-4 font-bold text-[#00F5A0] break-words">{key}</span>
                        <span className="col-span-8 text-white font-mono break-all bg-[#0B1220] px-2.5 py-1 rounded">
                          {value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Hash Cards */}
          {analysis && (
            <div className="space-y-2.5">
              {[
                { label: 'MD5', value: analysis.hashes.md5 },
                { label: 'SHA-256', value: analysis.hashes.sha256 },
                { label: 'SHA-512', value: analysis.hashes.sha512 },
              ].map((h) => (
                <div
                  key={h.label}
                  className="bg-[#111827] border border-[#2D3748] rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold text-[#00F5A0] block">{h.label}</span>
                    <p className="text-xs font-mono text-[#A1A1AA] truncate">{h.value}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyHash(h.label, h.value)}
                    className="px-2.5 py-1.5 rounded bg-[#1F2937] hover:bg-[#2D3748] text-xs text-white flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedHash === h.label ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#00C853]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div className="bg-[#111827] border border-[#2D3748] rounded-lg px-4 py-2 text-xs text-[#A1A1AA] flex items-center justify-between">
        <span>Status: {statusMessage}</span>
        <span>Entropy: {analysis ? `${analysis.entropy} bits/byte` : '—'}</span>
      </div>
    </div>
  );
}
