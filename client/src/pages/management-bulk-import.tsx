import React, { useState, useCallback, useRef } from "react";
import { Link } from "wouter";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Loader2,
  Percent,
  Rows3,
  Upload,
  UploadCloud,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import Papa from "papaparse";
import "./management-users.css";
import "./management-bulk-import.css";

interface ImportResult {
  total: number;
  created: number;
  skipped: number;
  errors: Array<{ row: number; email?: string; reason: string }>;
  hasMoreErrors?: boolean;
}

interface PreviewRow {
  email?: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  date_of_birth?: string;
  address?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  country?: string;
  status?: string;
  [key: string]: string | undefined;
}

// Map of recognized columns with friendly labels
const knownColumns: Record<string, string> = {
  email: 'Email', email_address: 'Email', 'e-mail': 'Email', e_mail: 'Email',
  first_name: 'First Name', firstname: 'First Name', first: 'First Name', given_name: 'First Name',
  last_name: 'Last Name', lastname: 'Last Name', last: 'Last Name', surname: 'Last Name', family_name: 'Last Name',
  phone: 'Phone', phone_number: 'Phone', phonenumber: 'Phone', telephone: 'Phone', mobile: 'Phone',
  date_of_birth: 'Date of Birth', dob: 'Date of Birth', dateofbirth: 'Date of Birth', birthday: 'Date of Birth', birth_date: 'Date of Birth', birthdate: 'Date of Birth',
  address: 'Address', street: 'Address', street_address: 'Address',
  city: 'City', town: 'City',
  state: 'State', province: 'State', region: 'State',
  zip: 'ZIP Code', zip_code: 'ZIP Code', zipcode: 'ZIP Code', postal_code: 'ZIP Code', postalcode: 'ZIP Code',
  country: 'Country',
  status: 'Status',
};

const emailColumns = ['email', 'email_address', 'e-mail', 'e_mail'];

const supportedColumns: Array<{ name: string; note?: string }> = [
  { name: 'email', note: 'Required' },
  { name: 'first_name' },
  { name: 'last_name' },
  { name: 'phone_number' },
  { name: 'date_of_birth', note: 'YYYY-MM-DD or MM/DD/YYYY' },
  { name: 'address' },
  { name: 'city' },
  { name: 'state' },
  { name: 'zip_code' },
  { name: 'country' },
  { name: 'status', note: 'Defaults to "active"' },
];

export function downloadContactsTemplate() {
  const template = 'email,first_name,last_name,phone_number,date_of_birth,address,city,state,zip_code,country\njohn@example.com,John,Doe,(555) 123-4567,1990-01-15,123 Main St,Springfield,IL,62701,US\n';
  const blob = new Blob([template], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'contacts_import_template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

const plural = (count: number, word: string) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;

export default function ManagementBulkImport() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const processFile = useCallback((selectedFile: File) => {
    setFile(selectedFile);
    setResult(null);
    setError(null);

    Papa.parse<PreviewRow>(selectedFile, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h: string) => h.trim().toLowerCase().replace(/\s+/g, '_'),
      preview: 5,
      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          setError('Failed to parse CSV: ' + results.errors[0].message);
          return;
        }
        setHeaders(results.meta.fields || []);
        setPreview(results.data);
      },
    });

    // Count total rows
    Papa.parse(selectedFile, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setTotalRows(results.data.length);
      },
    });
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) processFile(selected);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped && (dropped.type === 'text/csv' || dropped.name.toLowerCase().endsWith('.csv'))) {
      processFile(dropped);
    } else {
      setError('Please upload a CSV file');
    }
  }, [processFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  }, []);

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/email-contacts/bulk-import', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.message || 'Import failed');
      } else {
        setResult(data);
      }
    } catch (err) {
      setError('Network error — please try again');
    } finally {
      setUploading(false);
    }
  };

  const handleClear = () => {
    setFile(null);
    setPreview([]);
    setHeaders([]);
    setTotalRows(0);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const step = result ? 3 : file ? 2 : 1;
  const mapped = headers.filter((h) => knownColumns[h]);
  const hasEmail = headers.some((h) => emailColumns.includes(h));

  return (
    <div className="mg-import">
      <ol className="bi-steps" aria-label="Import steps">
        {['Upload a CSV', 'Review columns', 'Import contacts'].map((label, i) => (
          <li key={label} data-state={i + 1 < step ? 'done' : i + 1 === step ? 'current' : 'todo'} aria-current={i + 1 === step ? 'step' : undefined}>
            <span>{i + 1 < step ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      <div className="bi-layout">
        <section className="bi-main" aria-labelledby="bi-title">
          <header className="mu-toolbar bi-toolbar">
            <h2 id="bi-title" className="ms-heading">
              <Upload size={18} />
              Bulk Import Contacts
              {file && !result && totalRows > 0 && <span className="mu-count">{plural(totalRows, 'row')}</span>}
            </h2>
          </header>

          {/* Drop zone */}
          {!file && (
            <div
              className="bi-drop"
              data-active={dragActive || undefined}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="bi-drop-icon">
                <UploadCloud size={30} />
              </span>
              <h3>Drop your CSV file here</h3>
              <p>Maximum 5,000 contacts per file, 10MB limit</p>
              <button
                type="button"
                className="nl-btn nl-primary"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              >
                <FileSpreadsheet size={16} />
                Browse files
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                hidden
              />
            </div>
          )}

          {/* Selected file info */}
          {file && !result && (
            <div className="bi-file">
              <span className="bi-file-icon">
                <FileText size={20} />
              </span>
              <div>
                <h3>{file.name}</h3>
                <p>
                  {(file.size / 1024).toFixed(1)} KB · {plural(totalRows, 'row')} detected
                </p>
              </div>
              <button
                type="button"
                className="bi-round"
                onClick={handleClear}
                disabled={uploading}
                aria-label="Remove file"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Column recognition */}
          {headers.length > 0 && !result && (
            <div className="bi-block">
              <h3 className="bi-label">
                Detected columns
                <span className="mu-count">
                  {mapped.length} of {headers.length} mapped
                </span>
              </h3>
              <ul className="bi-chips">
                {headers.map((h) => {
                  const recognized = knownColumns[h];
                  return (
                    <li key={h} data-recognized={recognized ? true : undefined}>
                      {recognized ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
                      {recognized ?? h}
                      <small>{recognized ? h : 'ignored'}</small>
                    </li>
                  );
                })}
              </ul>
              {!hasEmail && (
                <p className="bi-notice" role="alert">
                  <AlertTriangle size={17} />
                  No email column detected. Your CSV must include an "email" column.
                </p>
              )}
            </div>
          )}

          {/* Preview table */}
          {preview.length > 0 && !result && mapped.length > 0 && (
            <div className="bi-block">
              <h3 className="bi-label">
                Preview
                <span className="mu-count">first {plural(preview.length, 'row')}</span>
              </h3>
              <div className="bi-table">
                <table>
                  <thead>
                    <tr>
                      {mapped.map((h) => (
                        <th key={h}>{knownColumns[h]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, i) => (
                      <tr key={i}>
                        {mapped.map((h) => (
                          <td key={h}>{row[h] || <span className="bi-empty">—</span>}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Upload button */}
          {file && !result && (
            <div className="bi-actions">
              <button
                type="button"
                className="nl-btn nl-primary"
                onClick={handleUpload}
                disabled={uploading || totalRows === 0}
              >
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {uploading ? `Importing ${plural(totalRows, 'contact')}…` : `Import ${plural(totalRows, 'contact')}`}
              </button>
              <button type="button" className="nl-btn" onClick={handleClear} disabled={uploading}>
                Choose another file
              </button>
            </div>
          )}

          {/* Error message */}
          {error && (
            <p className="bi-notice" role="alert">
              <XCircle size={17} />
              {error}
            </p>
          )}

          {/* Results */}
          {result && <ImportResults result={result} onReset={handleClear} />}
        </section>

        {/* Help section */}
        <aside className="bi-help" aria-labelledby="bi-help-title">
          <h2 id="bi-help-title">
            <span className="bi-help-icon">
              <ListChecks size={18} />
            </span>
            Supported CSV columns
          </h2>
          <ul>
            {supportedColumns.map(({ name, note }) => (
              <li key={name}>
                <code data-required={name === 'email' || undefined}>{name}</code>
                {note && <span>{note}</span>}
              </li>
            ))}
          </ul>
          <p>
            Column headers are flexible — e.g., "Email Address", "First Name", "DOB", "Phone" all work.
            Unrecognized columns are ignored. Duplicate emails (already in your contacts or within the file) are skipped.
          </p>
          <button type="button" className="bi-link" onClick={downloadContactsTemplate}>
            <Download size={15} />
            Download the CSV template
          </button>
        </aside>
      </div>
    </div>
  );
}

function ImportResults({ result, onReset }: { result: ImportResult; onReset: () => void }) {
  const rate = result.total > 0 ? Math.round((result.created / result.total) * 100) : 0;
  const metrics = [
    { icon: Rows3, title: 'Total rows', value: result.total, detail: 'Read from your file' },
    { icon: UserPlus, title: 'Created', value: result.created, detail: 'New contacts added' },
    { icon: Percent, title: 'Success rate', value: `${rate}%`, detail: `${result.created} of ${result.total} rows` },
    { icon: AlertTriangle, title: 'Skipped', value: result.skipped, detail: 'Duplicates or invalid rows' },
  ];

  return (
    <div className="bi-result">
      <p className="bi-banner" data-tone={result.created > 0 ? 'success' : 'error'} role="status">
        {result.created > 0 ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
        <span>
          Import complete: <strong>{plural(result.created, 'contact')}</strong> created
          {result.skipped > 0 && <>, <strong>{result.skipped.toLocaleString()}</strong> skipped</>}
          {' '}out of <strong>{result.total.toLocaleString()}</strong> total rows.
        </span>
      </p>

      <div className="nl-summary ct-overview mu-summary">
        {metrics.map(({ icon: Icon, title, value, detail }) => (
          <section key={title}>
            <span className="ct-icon">
              <Icon size={21} />
            </span>
            <div>
              <h3>{title}</h3>
              <strong>{typeof value === 'number' ? value.toLocaleString() : value}</strong>
              <p>{detail}</p>
            </div>
          </section>
        ))}
      </div>

      <div className="bi-meter" role="progressbar" aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100} aria-label="Contacts created">
        <span style={{ width: `${rate}%` }} />
      </div>

      {result.errors.length > 0 && (
        <div className="bi-block">
          <h3 className="bi-label">
            <AlertTriangle size={16} className="bi-warn" />
            Skipped rows
            <span className="mu-count">
              {result.errors.length}
              {result.hasMoreErrors ? '+' : ''}
            </span>
          </h3>
          <div className="bi-table bi-scroll">
            <table>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Email</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {result.errors.map((err, i) => (
                  <tr key={i}>
                    <td>{err.row || '—'}</td>
                    <td>{err.email || '—'}</td>
                    <td className="bi-reason">{err.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bi-actions">
        {result.created > 0 && (
          <Link href="/contacts" className="nl-btn nl-primary">
            View contacts
            <ArrowUpRight size={16} />
          </Link>
        )}
        <button type="button" className="nl-btn" onClick={onReset}>
          <Upload size={16} />
          Import another file
        </button>
      </div>
    </div>
  );
}
