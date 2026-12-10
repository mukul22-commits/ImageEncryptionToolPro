export type PageId =
  | 'Dashboard'
  | 'Encrypt'
  | 'Decrypt'
  | 'Metadata Inspector'
  | 'History'
  | 'Batch'
  | 'Analytics'
  | 'Reports'
  | 'Settings'
  | 'About';

export interface StatsData {
  encrypted: number;
  decrypted: number;
  history: number;
  algorithm: string;
}

export interface HistoryEntry {
  id: number;
  filename: string;
  algorithm: string;
  operation: 'Encryption' | 'Decryption';
  filesize: number;
  sha256: string;
  status: string;
  created_at: string;
}

export interface RiskInfo {
  'Risk Score': number;
  'Risk Level': 'Low' | 'Medium' | 'High';
  Reasons: string[];
}

export interface MetadataAnalysis {
  basic: {
    filename: string;
    extension: string;
    format: string;
    mode: string;
    width: number;
    height: number;
    filesize_kb: number;
  };
  file: Record<string, string | number>;
  hashes: {
    md5: string;
    sha256: string;
    sha512: string;
  };
  entropy: number;
  risk: RiskInfo;
  securityScore: number;
  exif: Record<string, unknown>;
}
