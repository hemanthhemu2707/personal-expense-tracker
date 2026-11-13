import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FolderLock,
  Folder,
  FolderPlus,
  FileText,
  File,
  Image as ImageIcon,
  Eye,
  Download,
  Share2,
  Trash2,
  Edit3,
  Search,
  X,
  Check,
  Plus,
  Filter,
  HardDrive,
  Calendar,
  Tag,
  ArrowUpDown,
  LayoutGrid,
  List as ListIcon,
  UploadCloud,
  FileCheck,
  ExternalLink,
  Printer,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RefreshCw,
  Clock
} from 'lucide-react';
import { UserDocument, CreateDocumentDTO, UpdateDocumentDTO, DocumentFolderSummary, formatDateIndian } from '@expense-tracker/shared';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';

// Format bytes into readable string
function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

const PRESET_CATEGORIES = [
  { name: 'Bills & Invoices', icon: '🧾' },
  { name: 'Salary Slips', icon: '💼' },
  { name: 'Tax & ITR', icon: '📊' },
  { name: 'ID & Personal Proof', icon: '🪪' },
  { name: 'Bank Statements', icon: '🏦' },
  { name: 'Loan & Debt Papers', icon: '📄' },
  { name: 'Medical & Insurance', icon: '🏥' },
  { name: 'Vehicle & Travel', icon: '🚗' },
  { name: 'Other', icon: '📦' }
];

const PRESET_FOLDERS = [
  'General',
  'Bills & Receipts',
  'Salary & Income',
  'Tax & Filings',
  'Identity Documents',
  'Bank & Financials',
  'Loans & Agreements',
  'Medical & Health'
];

export const DocumentsView: React.FC = () => {
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [folders, setFolders] = useState<DocumentFolderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<'all' | 'image' | 'pdf'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'size'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Modals
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<UserDocument | null>(null);
  const [previewDoc, setPreviewDoc] = useState<UserDocument | null>(null);
  const [fullFileData, setFullFileData] = useState<string | null>(null);
  const [loadingPreviewData, setLoadingPreviewData] = useState(false);
  const [isNewFolderOpen, setIsNewFolderOpen] = useState(false);
  const [newFolderNameInput, setNewFolderNameInput] = useState('');

  // Fetch documents and folders
  const loadData = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    else setRefreshing(true);
    try {
      const [docsRes, foldersRes] = await Promise.all([
        api.getDocuments({ includeData: true }),
        api.getDocumentFolders()
      ]);
      setDocuments(docsRes || []);
      setFolders(foldersRes || []);
    } catch (err: any) {
      console.error('Failed to load documents:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(true);
  }, []);

  // Compute aggregate stats
  const totalSizeBytes = useMemo(() => {
    return documents.reduce((sum, d) => sum + (d.fileSize || 0), 0);
  }, [documents]);

  const allAvailableFolders = useMemo(() => {
    const set = new Set<string>(PRESET_FOLDERS);
    folders.forEach(f => {
      if (f.folderName) set.add(f.folderName);
    });
    documents.forEach(d => {
      if (d.folderName) set.add(d.folderName);
    });
    return Array.from(set);
  }, [folders, documents]);

  // Filtered & Sorted documents
  const filteredDocuments = useMemo(() => {
    let result = [...documents];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(d =>
        d.title.toLowerCase().includes(q) ||
        d.originalFileName.toLowerCase().includes(q) ||
        d.folderName.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        (d.notes && d.notes.toLowerCase().includes(q)) ||
        (d.tags && d.tags.some(t => t.toLowerCase().includes(q)))
      );
    }

    // Folder filter
    if (selectedFolder !== 'all') {
      result = result.filter(d => d.folderName.toLowerCase() === selectedFolder.toLowerCase());
    }

    // Category filter
    if (selectedCategory !== 'all') {
      result = result.filter(d => d.category.toLowerCase() === selectedCategory.toLowerCase());
    }

    // Type filter
    if (selectedType !== 'all') {
      if (selectedType === 'pdf') {
        result = result.filter(d => d.fileType.toLowerCase().includes('pdf'));
      } else if (selectedType === 'image') {
        result = result.filter(d => d.fileType.toLowerCase().includes('image') || d.fileType.toLowerCase().includes('png') || d.fileType.toLowerCase().includes('jpeg'));
      }
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      } else if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === 'name') {
        return a.title.localeCompare(b.title);
      } else if (sortBy === 'size') {
        return (b.fileSize || 0) - (a.fileSize || 0);
      }
      return 0;
    });

    return result;
  }, [documents, searchQuery, selectedFolder, selectedCategory, selectedType, sortBy]);

  // Preview Document Handler
  const handleOpenPreview = async (doc: UserDocument) => {
    setPreviewDoc(doc);
    if (doc.fileData) {
      setFullFileData(doc.fileData);
      return;
    }

    // If fileData was stripped in list query, fetch single document
    setLoadingPreviewData(true);
    try {
      const full = await api.getDocumentById(doc.id);
      setFullFileData(full.fileData || null);
    } catch (err: any) {
      alert('Failed to load document preview: ' + err.message);
    } finally {
      setLoadingPreviewData(false);
    }
  };

  // Download Document Handler
  const handleDownload = async (doc: UserDocument) => {
    try {
      let dataUrl = doc.fileData;
      if (!dataUrl) {
        const full = await api.getDocumentById(doc.id);
        dataUrl = full.fileData;
      }

      if (!dataUrl) {
        alert('File data is not available for download');
        return;
      }

      // Determine proper file extension
      let ext = 'bin';
      if (doc.fileType.includes('pdf')) ext = 'pdf';
      else if (doc.fileType.includes('png')) ext = 'png';
      else if (doc.fileType.includes('jpeg') || doc.fileType.includes('jpg')) ext = 'jpg';
      else if (doc.fileType.includes('webp')) ext = 'webp';
      else if (doc.originalFileName.includes('.')) {
        ext = doc.originalFileName.split('.').pop() || 'bin';
      }

      const safeName = doc.title.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${safeName}.${ext}`;

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      alert('Download error: ' + err.message);
    }
  };

  // Share Document Handler (Native Web Share with File or Data)
  const handleShare = async (doc: UserDocument) => {
    try {
      let dataUrl = doc.fileData;
      if (!dataUrl) {
        const full = await api.getDocumentById(doc.id);
        dataUrl = full.fileData;
      }

      if (dataUrl && navigator.share) {
        try {
          const res = await fetch(dataUrl);
          const blob = await res.blob();
          const ext = doc.fileType.includes('pdf') ? 'pdf' : 'jpg';
          const FileConstructor = (window as any).File || File;
          const file = new FileConstructor([blob], `${doc.title}.${ext}`, { type: doc.fileType });

          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: doc.title,
              text: `${doc.title} (${doc.folderName} - ${doc.category})`,
              files: [file]
            });
            return;
          }
        } catch (e) {
          // Fallback to text share
        }

        await navigator.share({
          title: doc.title,
          text: `Document: ${doc.title}\nFolder: ${doc.folderName}\nCategory: ${doc.category}\nUploaded: ${formatDateIndian(doc.createdAt)}`
        });
        return;
      }

      // Clipboard fallback
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(`FinTracker Document: ${doc.title} (${doc.folderName})`);
        alert(`Document info for "${doc.title}" copied to clipboard!`);
      } else {
        handleDownload(doc);
      }
    } catch (err: any) {
      console.log('Share canceled or not supported:', err);
    }
  };

  // Delete Document Handler
  const handleDelete = async (doc: UserDocument) => {
    if (!window.confirm(`Are you sure you want to delete "${doc.title}"?\n\nThis will permanently remove the document from your vault.`)) {
      return;
    }

    try {
      await api.deleteDocument(doc.id);
      setDocuments(prev => prev.filter(d => d.id !== doc.id));
      setFolders(prev =>
        prev.map(f =>
          f.folderName === doc.folderName
            ? { ...f, documentCount: Math.max(0, f.documentCount - 1), totalSizeBytes: Math.max(0, f.totalSizeBytes - doc.fileSize) }
            : f
        )
      );
      if (previewDoc?.id === doc.id) {
        setPreviewDoc(null);
        setFullFileData(null);
      }
    } catch (err: any) {
      alert('Failed to delete document: ' + err.message);
    }
  };

  return (
    <div className="container-fluid px-0">
      {/* 1. Header Vault Banner */}
      <div className="glass-card p-3 p-md-4 mb-3 border-emerald border-opacity-30">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm flex-shrink-0"
              style={{
                width: '46px',
                height: '46px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
              }}
            >
              <FolderLock size={24} />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <h4 className="text-white fw-bold mb-0">My Documents & Vault</h4>
                <span className="badge-soft badge-soft-success py-0 px-2 fw-semibold fs-8">
                  Encrypted & Private
                </span>
              </div>
              <span className="text-dim fs-8 d-block mt-0.5">
                Save bills, salary slips, tax proofs & ID cards safely inside your database with 1-tap preview & sharing.
              </span>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 w-100 w-md-auto">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary rounded-4 px-3 py-2 fs-8 fw-semibold d-flex align-items-center gap-1.5 flex-fill flex-md-grow-0 justify-content-center text-nowrap"
              onClick={() => setIsNewFolderOpen(true)}
            >
              <FolderPlus size={15} />
              <span>+ New Folder</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-success rounded-4 px-3.5 py-2 fs-8 fw-bold d-flex align-items-center gap-1.5 flex-fill flex-md-grow-0 justify-content-center text-nowrap"
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)'
              }}
              onClick={() => setIsUploadOpen(true)}
            >
              <Plus size={16} />
              <span>Upload Document</span>
            </button>
          </div>
        </div>

        {/* Aggregate KPI Strip */}
        <div className="row g-2 pt-3 mt-2 border-top border-white border-opacity-10">
          <div className="col-4 col-md-4">
            <div className="p-2.5 rounded-3" style={{ background: 'rgba(255, 255, 255, 0.03)' }}>
              <span className="text-dim fs-9 fw-bold text-uppercase d-block">Total Documents</span>
              <span className="mono-font fw-bold text-white fs-6">{documents.length} Files</span>
            </div>
          </div>
          <div className="col-4 col-md-4">
            <div className="p-2.5 rounded-3" style={{ background: 'rgba(255, 255, 255, 0.03)' }}>
              <span className="text-dim fs-9 fw-bold text-uppercase d-block">Vault Storage Used</span>
              <span className="mono-font fw-bold text-emerald fs-6">{formatBytes(totalSizeBytes)}</span>
            </div>
          </div>
          <div className="col-4 col-md-4">
            <div className="p-2.5 rounded-3" style={{ background: 'rgba(255, 255, 255, 0.03)' }}>
              <span className="text-dim fs-9 fw-bold text-uppercase d-block">Organized Folders</span>
              <span className="mono-font fw-bold text-info fs-6">{allAvailableFolders.length} Folders</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Folder Navigation Pills */}
      <div className="d-flex align-items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-3">
        <button
          type="button"
          className={`ios-chip ${selectedFolder === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedFolder('all')}
        >
          <Folder size={12} className="me-1" />
          <span>All Folders ({documents.length})</span>
        </button>
        {allAvailableFolders.map(folderName => {
          const count = documents.filter(d => d.folderName.toLowerCase() === folderName.toLowerCase()).length;
          return (
            <button
              key={folderName}
              type="button"
              className={`ios-chip ${selectedFolder.toLowerCase() === folderName.toLowerCase() ? 'active' : ''}`}
              onClick={() => setSelectedFolder(folderName)}
            >
              <span>📁 {folderName}</span>
              <span className="opacity-75 ms-1">({count})</span>
            </button>
          );
        })}
      </div>

      {/* 3. Search, Filter & View Controls */}
      <div className="glass-card p-3 mb-3">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-stretch align-items-md-center gap-2">
          {/* Search Bar with Instant Clear */}
          <div className="ios-input-group d-flex align-items-center gap-2 flex-grow-1">
            <Search size={16} className="text-dim flex-shrink-0" />
            <input
              type="text"
              className="ios-input text-white"
              placeholder="Search documents by name, category, folder, notes, or tags..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="btn btn-sm btn-link text-dim p-0"
                onClick={() => setSearchQuery('')}
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Filter Pills & Sort Controls */}
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {/* File Type Pill Switch */}
            <div className="ios-segmented p-0.5">
              <button
                type="button"
                className={`ios-segment-btn py-1 px-2 ${selectedType === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedType('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`ios-segment-btn py-1 px-2 ${selectedType === 'pdf' ? 'active' : ''}`}
                onClick={() => setSelectedType('pdf')}
              >
                PDFs
              </button>
              <button
                type="button"
                className={`ios-segment-btn py-1 px-2 ${selectedType === 'image' ? 'active' : ''}`}
                onClick={() => setSelectedType('image')}
              >
                Images
              </button>
            </div>

            {/* Sort Selector */}
            <select
              className="form-select form-control-custom py-1 fs-8 text-white rounded-3"
              style={{ width: 'auto', minWidth: '130px' }}
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="name">Name (A-Z)</option>
              <option value="size">Size (Largest)</option>
            </select>

            {/* View Mode Toggle (Grid / List) */}
            <div className="btn-group rounded-3 overflow-hidden border border-white border-opacity-10">
              <button
                type="button"
                className={`btn btn-sm py-1 px-2.5 ${viewMode === 'grid' ? 'btn-light text-dark' : 'btn-outline-secondary text-dim'}`}
                onClick={() => setViewMode('grid')}
                title="Grid View"
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                className={`btn btn-sm py-1 px-2.5 ${viewMode === 'list' ? 'btn-light text-dark' : 'btn-outline-secondary text-dim'}`}
                onClick={() => setViewMode('list')}
                title="List View"
              >
                <ListIcon size={14} />
              </button>
            </div>

            {/* Refresh */}
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary p-1.5 rounded-3"
              onClick={() => loadData(false)}
              disabled={refreshing}
              title="Refresh Vault"
            >
              <RefreshCw size={14} className={refreshing ? 'spin-animation' : ''} />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Documents List / Grid */}
      {loading ? (
        <div className="glass-card p-5 text-center text-dim fs-8">
          <div className="spinner-border spinner-border-sm text-emerald mb-2" />
          <div>Accessing secure document vault...</div>
        </div>
      ) : filteredDocuments.length === 0 ? (
        <div
          className="p-5 rounded-4 text-center d-flex flex-column align-items-center justify-content-center glass-card"
          style={{ border: '1px dashed rgba(255, 255, 255, 0.15)' }}
        >
          <div
            className="rounded-circle d-flex align-items-center justify-content-center mb-3"
            style={{ width: '56px', height: '56px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}
          >
            <FolderLock size={26} />
          </div>
          <h5 className="text-white fw-bold mb-1">
            {searchQuery || selectedFolder !== 'all' || selectedType !== 'all' ? 'No Matching Documents Found' : 'Your Document Vault is Empty'}
          </h5>
          <p className="text-dim fs-8 mb-3" style={{ maxWidth: '420px' }}>
            {searchQuery || selectedFolder !== 'all' || selectedType !== 'all'
              ? 'Try adjusting your search terms, changing the folder, or clearing your active filters.'
              : 'Safely upload receipts, warranty cards, salary slips, PDFs, and ID proofs. Everything is securely stored in your personal database.'}
          </p>
          <div className="d-flex gap-2">
            {(searchQuery || selectedFolder !== 'all' || selectedType !== 'all') && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary rounded-4 px-3 py-2 fs-8"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedFolder('all');
                  setSelectedType('all');
                  setSelectedCategory('all');
                }}
              >
                Clear All Filters
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-success rounded-4 px-3.5 py-2 fs-8 fw-bold d-flex align-items-center gap-1.5"
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)'
              }}
              onClick={() => setIsUploadOpen(true)}
            >
              <Plus size={16} />
              <span>Upload First Document</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID CARDS VIEW */
        <div className="row g-3">
          {filteredDocuments.map(doc => {
            const isPdf = doc.fileType.toLowerCase().includes('pdf');
            const isImage = doc.fileType.toLowerCase().includes('image') || doc.fileType.toLowerCase().includes('png') || doc.fileType.toLowerCase().includes('jpeg');

            return (
              <div key={doc.id} className="col-12 col-sm-6 col-lg-4 col-xl-3">
                <div
                  className="glass-card p-3 h-100 d-flex flex-column justify-content-between position-relative overflow-hidden"
                  style={{
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    transition: 'transform 0.18s ease, border-color 0.18s ease'
                  }}
                >
                  {/* Top Thumbnail / Preview Card Banner */}
                  <div
                    className="rounded-3 mb-2.5 overflow-hidden position-relative d-flex align-items-center justify-content-center cursor-pointer"
                    style={{
                      height: '140px',
                      background: isPdf
                        ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(15, 23, 42, 0.9) 100%)'
                        : 'rgba(255, 255, 255, 0.04)',
                      border: isPdf ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(255, 255, 255, 0.08)'
                    }}
                    onClick={() => handleOpenPreview(doc)}
                    title="Click to preview full document"
                  >
                    {isImage && doc.fileData ? (
                      <img
                        src={doc.fileData}
                        alt={doc.title}
                        className="w-100 h-100"
                        style={{ objectFit: 'cover' }}
                      />
                    ) : isPdf ? (
                      <div className="text-center p-3">
                        <div
                          className="rounded-circle d-inline-flex align-items-center justify-content-center text-white mb-1 shadow-sm"
                          style={{ width: '44px', height: '44px', background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)' }}
                        >
                          <FileText size={22} />
                        </div>
                        <span className="text-white fw-bold fs-8 d-block">PDF Document</span>
                        <span className="text-dim fs-9">{formatBytes(doc.fileSize)}</span>
                      </div>
                    ) : (
                      <div className="text-center p-3">
                        <File size={32} className="text-dim mb-1" />
                        <span className="text-white fw-bold fs-8 d-block">{doc.originalFileName}</span>
                      </div>
                    )}

                    {/* Format Badge Overlay */}
                    <div className="position-absolute top-0 end-0 m-2">
                      <span
                        className={`badge-soft ${isPdf ? 'badge-soft-danger' : 'badge-soft-success'} py-0 px-2 fw-bold`}
                        style={{ fontSize: '9px' }}
                      >
                        {isPdf ? 'PDF' : isImage ? 'IMAGE' : 'DOC'}
                      </span>
                    </div>

                    {/* Hover Preview Eye Overlay */}
                    <div
                      className="position-absolute inset-0 d-flex align-items-center justify-content-center"
                      style={{
                        background: 'rgba(0, 0, 0, 0.4)',
                        opacity: 0,
                        transition: 'opacity 0.2s ease'
                      }}
                      onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                      onMouseLeave={e => (e.currentTarget.style.opacity = '0')}
                    >
                      <div className="btn btn-sm btn-light rounded-pill px-3 py-1 fs-8 fw-bold d-flex align-items-center gap-1 shadow">
                        <Eye size={13} />
                        <span>Preview</span>
                      </div>
                    </div>
                  </div>

                  {/* Document Info */}
                  <div className="mb-2">
                    <div className="d-flex align-items-start justify-content-between gap-1 mb-1">
                      <h6
                        className="text-white fw-bold mb-0 text-truncate cursor-pointer"
                        title={doc.title}
                        onClick={() => handleOpenPreview(doc)}
                        style={{ fontSize: '13px' }}
                      >
                        {doc.title}
                      </h6>
                    </div>

                    <div className="d-flex align-items-center gap-1 flex-wrap mb-1.5">
                      <span className="badge-soft badge-soft-info py-0 px-1.5 fs-9">
                        📁 {doc.folderName}
                      </span>
                      <span className="badge-soft badge-soft-warning py-0 px-1.5 fs-9">
                        {doc.category}
                      </span>
                    </div>

                    {doc.notes && (
                      <p className="text-dim fs-9 mb-1.5 text-truncate" title={doc.notes}>
                        {doc.notes}
                      </p>
                    )}

                    <div className="d-flex align-items-center justify-content-between text-dim fs-9">
                      <span>{formatDateIndian(doc.createdAt)}</span>
                      <span className="mono-font">{formatBytes(doc.fileSize)}</span>
                    </div>
                  </div>

                  {/* Action Bar (5 Dedicated Micro Buttons) */}
                  <div className="pt-2 border-top border-white border-opacity-10 d-flex align-items-center gap-1">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-light rounded-3 py-1 px-2 flex-fill d-flex align-items-center justify-content-center gap-1 fs-8"
                      onClick={() => handleOpenPreview(doc)}
                      title="Preview Document"
                    >
                      <Eye size={12} />
                      <span className="d-none d-md-inline">Preview</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-success rounded-3 py-1 px-2 flex-fill d-flex align-items-center justify-content-center gap-1 fs-8"
                      onClick={() => handleDownload(doc)}
                      title="Download File"
                    >
                      <Download size={12} />
                      <span className="d-none d-md-inline">Save</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-info rounded-3 py-1 px-2 flex-fill d-flex align-items-center justify-content-center gap-1 fs-8"
                      onClick={() => handleShare(doc)}
                      title="Share Document"
                    >
                      <Share2 size={12} />
                      <span className="d-none d-md-inline">Share</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary p-1 rounded-3"
                      onClick={() => setEditingDoc(doc)}
                      title="Edit Details"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger p-1 rounded-3"
                      onClick={() => handleDelete(doc)}
                      title="Delete Document"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* COMPACT TABLE / LIST VIEW */
        <div className="glass-card p-0 overflow-hidden">
          <div className="table-responsive mb-0">
            <table className="table table-dark table-hover align-middle mb-0" style={{ background: 'transparent' }}>
              <thead>
                <tr className="text-dim fs-8 text-uppercase border-bottom border-white border-opacity-10">
                  <th style={{ width: '40px' }}>Type</th>
                  <th>Document Title</th>
                  <th>Folder</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th>Size</th>
                  <th className="text-end pe-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocuments.map(doc => {
                  const isPdf = doc.fileType.toLowerCase().includes('pdf');
                  return (
                    <tr key={doc.id}>
                      <td>
                        <span className="fs-5">{isPdf ? '📄' : '🖼️'}</span>
                      </td>
                      <td>
                        <div
                          className="fw-bold text-white fs-7 cursor-pointer text-truncate"
                          style={{ maxWidth: '240px' }}
                          onClick={() => handleOpenPreview(doc)}
                        >
                          {doc.title}
                        </div>
                        <span className="text-dim fs-8 text-truncate d-block" style={{ maxWidth: '240px' }}>
                          {doc.originalFileName} {doc.notes ? `• ${doc.notes}` : ''}
                        </span>
                      </td>
                      <td>
                        <span className="badge-soft badge-soft-info py-0 px-2 fs-8">
                          📁 {doc.folderName}
                        </span>
                      </td>
                      <td>
                        <span className="badge-soft badge-soft-warning py-0 px-2 fs-8">
                          {doc.category}
                        </span>
                      </td>
                      <td className="text-dim fs-8 mono-font">
                        {formatDateIndian(doc.createdAt)}
                      </td>
                      <td className="text-white fs-8 mono-font">
                        {formatBytes(doc.fileSize)}
                      </td>
                      <td className="text-end pe-3">
                        <div className="d-flex align-items-center justify-content-end gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-link text-dim text-hover-white p-1"
                            onClick={() => handleOpenPreview(doc)}
                            title="Preview"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-link text-dim text-hover-success p-1"
                            onClick={() => handleDownload(doc)}
                            title="Download"
                          >
                            <Download size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-link text-dim text-hover-info p-1"
                            onClick={() => handleShare(doc)}
                            title="Share"
                          >
                            <Share2 size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-link text-dim text-hover-secondary p-1"
                            onClick={() => setEditingDoc(doc)}
                            title="Edit"
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-link text-dim text-hover-danger p-1"
                            onClick={() => handleDelete(doc)}
                            title="Delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. MODAL: UPLOAD NEW DOCUMENT */}
      {isUploadOpen && (
        <UploadDocumentModal
          availableFolders={allAvailableFolders}
          onClose={() => setIsUploadOpen(false)}
          onSuccess={newDoc => {
            setDocuments(prev => [newDoc, ...prev]);
            setIsUploadOpen(false);
            loadData(false);
            try { confetti({ particleCount: 45, spread: 70, origin: { y: 0.6 } }); } catch (err) {}
          }}
        />
      )}

      {/* 6. MODAL: EDIT DOCUMENT */}
      {editingDoc && (
        <EditDocumentModal
          document={editingDoc}
          availableFolders={allAvailableFolders}
          onClose={() => setEditingDoc(null)}
          onSuccess={updated => {
            setDocuments(prev => prev.map(d => d.id === updated.id ? { ...d, ...updated } : d));
            setEditingDoc(null);
            loadData(false);
          }}
        />
      )}

      {/* 7. MODAL: INTERACTIVE PREVIEW & DOWNLOAD / SHARE */}
      {previewDoc && (
        <DocumentPreviewModal
          document={previewDoc}
          fileData={fullFileData}
          loadingData={loadingPreviewData}
          onClose={() => {
            setPreviewDoc(null);
            setFullFileData(null);
          }}
          onDownload={() => handleDownload(previewDoc)}
          onShare={() => handleShare(previewDoc)}
        />
      )}

      {/* 8. MODAL: CREATE QUICK NEW FOLDER */}
      {isNewFolderOpen && (
        <div className="ios-modal-backdrop" onClick={() => setIsNewFolderOpen(false)}>
          <div className="ios-modal-sheet" style={{ maxWidth: '420px' }} onClick={e => e.stopPropagation()}>
            <div className="ios-grab-handle" />
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div className="d-flex align-items-center gap-2">
                <FolderPlus size={20} className="text-emerald" />
                <h5 className="text-white fw-bold mb-0">Create New Folder</h5>
              </div>
              <button className="btn btn-sm btn-link text-dim p-0" onClick={() => setIsNewFolderOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                const folder = newFolderNameInput.trim();
                if (folder) {
                  setSelectedFolder(folder);
                  setIsNewFolderOpen(false);
                  setNewFolderNameInput('');
                }
              }}
            >
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Folder Name</label>
              <div className="ios-input-group mb-3">
                <input
                  type="text"
                  className="ios-input text-white fw-semibold"
                  placeholder="e.g. Tax Returns 2026, Home Renovation"
                  value={newFolderNameInput}
                  onChange={e => setNewFolderNameInput(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <button
                type="submit"
                className="btn btn-success w-100 py-2.5 rounded-4 fw-bold fs-7 d-flex align-items-center justify-content-center gap-1.5"
                style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', border: 'none' }}
              >
                <Plus size={16} /> Create Folder
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// MODAL COMPONENT: UPLOAD NEW DOCUMENT
// ============================================================================

// Helper to process & compress file before uploading
async function processFileForUpload(file: File): Promise<{ base64: string; size: number; isOptimized: boolean }> {
  // If it's an image, auto-compress using canvas to fit comfortably within Vercel's 4.5 MB request limit
  if (file.type.startsWith('image/')) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          const maxDim = 2048;

          // If image is already lightweight (< 800KB) and dimensions within maxDim, keep original
          if (file.size <= 800 * 1024 && width <= maxDim && height <= maxDim) {
            resolve({
              base64: e.target?.result as string,
              size: file.size,
              isOptimized: false
            });
            return;
          }

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({
              base64: e.target?.result as string,
              size: file.size,
              isOptimized: false
            });
            return;
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // Compress to JPEG with 0.82 quality (crisp visuals with compact size < 1.2 MB)
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          const approxBytes = Math.round((compressed.length * 3) / 4);

          resolve({
            base64: compressed,
            size: approxBytes,
            isOptimized: approxBytes < file.size
          });
        };
        img.onerror = () => {
          resolve({
            base64: e.target?.result as string,
            size: file.size,
            isOptimized: false
          });
        };
        img.src = e.target?.result as string;
      };
      reader.onerror = () => {
        resolve({ base64: '', size: 0, isOptimized: false });
      };
      reader.readAsDataURL(file);
    });
  } else {
    // PDF document
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        resolve({
          base64: e.target?.result as string,
          size: file.size,
          isOptimized: false
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
}

interface UploadProps {
  availableFolders: string[];
  onClose: () => void;
  onSuccess: (doc: UserDocument) => void;
}

const UploadDocumentModal: React.FC<UploadProps> = ({ availableFolders, onClose, onSuccess }) => {
  const [file, setFile] = useState<File | null>(null);
  const [base64Data, setBase64Data] = useState<string>('');
  const [processedSize, setProcessedSize] = useState<number>(0);
  const [isOptimized, setIsOptimized] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [title, setTitle] = useState('');
  const [folderName, setFolderName] = useState('General');
  const [customFolder, setCustomFolder] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [category, setCategory] = useState('Bills & Invoices');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (selectedFile: File) => {
    // 1. PDF size check: Vercel serverless request body has a strict 4.5 MB hard limit
    if (selectedFile.type.includes('pdf') && selectedFile.size > 3.4 * 1024 * 1024) {
      alert(`PDF file is ${formatBytes(selectedFile.size)}. Cloud serverless hosting accepts PDF files up to 3.5 MB per file. Please compress this PDF (e.g. via ilovepdf.com) before uploading.`);
      return;
    }

    // 2. Images up to 25MB are accepted because canvas auto-compresses them to < 1.5MB!
    if (selectedFile.size > 25 * 1024 * 1024) {
      alert('File exceeds 25 MB limit. Please select an image or document under 25 MB.');
      return;
    }

    setFile(selectedFile);

    // Auto-fill title from filename
    const cleanName = selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
    if (!title.trim()) {
      setTitle(cleanName);
    }

    // Auto-detect category
    const lowerName = selectedFile.name.toLowerCase();
    if (lowerName.includes('salary') || lowerName.includes('slip')) setCategory('Salary Slips');
    else if (lowerName.includes('tax') || lowerName.includes('itr') || lowerName.includes('pan')) setCategory('Tax & ITR');
    else if (lowerName.includes('bill') || lowerName.includes('invoice') || lowerName.includes('receipt')) setCategory('Bills & Invoices');
    else if (lowerName.includes('aadhar') || lowerName.includes('passport') || lowerName.includes('license') || lowerName.includes('id')) setCategory('ID & Personal Proof');
    else if (lowerName.includes('bank') || lowerName.includes('statement')) setCategory('Bank Statements');

    // Process & compress file
    setIsProcessing(true);
    try {
      const result = await processFileForUpload(selectedFile);
      setBase64Data(result.base64);
      setProcessedSize(result.size);
      setIsOptimized(result.isOptimized);
    } catch {
      alert('Failed to process file. Please try another file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!base64Data || !file) {
      alert('Please choose an image or PDF to upload.');
      return;
    }

    if (!title.trim()) {
      alert('Please enter a document title.');
      return;
    }

    const finalFolder = isCreatingFolder && customFolder.trim() ? customFolder.trim() : folderName;

    setIsSubmitting(true);
    try {
      const res = await api.createDocument({
        title: title.trim(),
        originalFileName: file.name,
        fileType: file.type || 'application/octet-stream',
        fileSize: processedSize || file.size,
        fileData: base64Data,
        folderName: finalFolder,
        category,
        notes: notes.trim() || undefined
      });

      onSuccess(res);
    } catch (err: any) {
      alert(err.message || 'Failed to upload document');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPdf = file?.type.includes('pdf');
  const isImage = file?.type.includes('image');

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{ maxWidth: '560px', maxHeight: 'min(90vh, 760px)', height: 'auto', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-2.5 flex-shrink-0">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{ width: '38px', height: '38px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
            >
              <UploadCloud size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">Upload to Private Vault</h5>
              <span className="text-dim fs-8">Securely store images & PDFs in database</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
          <div className="overflow-y-auto pe-1 flex-grow-1 d-flex flex-column gap-3" style={{ minHeight: 0, paddingBottom: '16px' }}>
            {/* File Drag & Drop Zone */}
            <div
              className="p-4 rounded-4 text-center cursor-pointer position-relative"
              style={{
                background: file ? 'rgba(16, 185, 129, 0.08)' : 'rgba(255, 255, 255, 0.03)',
                border: file ? '1.5px solid #10b981' : '1.5px dashed rgba(255, 255, 255, 0.2)',
                transition: 'all 0.2s ease'
              }}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileSelect(e.dataTransfer.files[0]);
                }
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="d-none"
                accept="image/*,application/pdf"
                onChange={e => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileSelect(e.target.files[0]);
                  }
                }}
              />

              {isProcessing ? (
                <div className="py-2">
                  <RefreshCw size={24} className="spin-animation text-emerald mb-2 mx-auto" />
                  <span className="text-white fw-bold fs-7 d-block">
                    Optimizing image for fast cloud storage...
                  </span>
                  <span className="text-dim fs-8">Compressing resolution to ensure instant sync</span>
                </div>
              ) : file ? (
                <div className="d-flex align-items-center justify-content-center gap-3">
                  {isImage && base64Data ? (
                    <img
                      src={base64Data}
                      alt="Thumbnail preview"
                      className="rounded-3 shadow"
                      style={{ width: '56px', height: '56px', objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      className="rounded-3 d-flex align-items-center justify-content-center text-white shadow"
                      style={{ width: '56px', height: '56px', background: isPdf ? '#ef4444' : '#3b82f6' }}
                    >
                      <FileText size={26} />
                    </div>
                  )}
                  <div className="text-start">
                    <span className="text-white fw-bold fs-7 d-block text-truncate" style={{ maxWidth: '240px' }}>
                      {file.name}
                    </span>
                    <span className="text-emerald fs-8 fw-semibold mono-font">
                      ✓ {formatBytes(processedSize || file.size)} {isOptimized ? `(Optimized from ${formatBytes(file.size)})` : ''} • Tap to change
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <UploadCloud size={36} className="text-dim mb-2" />
                  <span className="text-white fw-bold fs-7 d-block mb-1">
                    Tap to Browse or Drag & Drop File Here
                  </span>
                  <span className="text-dim fs-8 d-block">
                    Images up to 25 MB (auto-compressed) & PDFs up to 3.5 MB
                  </span>
                </div>
              )}
            </div>

            {/* Document Title */}
            <div className="glass-card p-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Document Title *</label>
              <div className="ios-input-group">
                <input
                  type="text"
                  className="ios-input text-white fw-semibold"
                  placeholder="e.g. October 2026 Salary Slip, Electricity Bill"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Folder & Category Row */}
            <div className="row g-2">
              {/* Folder Selector */}
              <div className="col-12 col-md-6">
                <div className="glass-card p-3 h-100">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="text-dim fs-8 fw-bold text-uppercase mb-0">Folder / Album</label>
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-emerald p-0 fs-9 fw-semibold text-decoration-none"
                      onClick={() => setIsCreatingFolder(!isCreatingFolder)}
                    >
                      {isCreatingFolder ? 'Choose Existing' : '+ New Folder'}
                    </button>
                  </div>
                  {isCreatingFolder ? (
                    <div className="ios-input-group mt-1">
                      <input
                        type="text"
                        className="ios-input text-white fs-8"
                        placeholder="Type new folder name..."
                        value={customFolder}
                        onChange={e => setCustomFolder(e.target.value)}
                        required
                        autoFocus
                      />
                    </div>
                  ) : (
                    <select
                      className="form-select form-control-custom text-white fs-8 rounded-3 mt-1"
                      value={folderName}
                      onChange={e => setFolderName(e.target.value)}
                    >
                      {availableFolders.map(f => (
                        <option key={f} value={f}>
                          📁 {f}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Category Selector */}
              <div className="col-12 col-md-6">
                <div className="glass-card p-3 h-100">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Category Tag</label>
                  <select
                    className="form-select form-control-custom text-white fs-8 rounded-3 mt-1"
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                  >
                    {PRESET_CATEGORIES.map(c => (
                      <option key={c.name} value={c.name}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Notes / Description */}
            <div className="glass-card p-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Notes / Description (Optional)</label>
              <div className="ios-input-group">
                <textarea
                  className="ios-input text-white fs-8"
                  rows={2}
                  placeholder="e.g. Paid via HDFC net banking on 5th Nov, warranty valid till 2028..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Sticky Bottom Action Button */}
          <div className="pt-2.5 border-top border-white border-opacity-10 flex-shrink-0">
            <button
              type="submit"
              className="btn btn-success w-100 py-3 fw-bold rounded-4 d-flex align-items-center justify-content-center gap-2 text-white"
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                border: 'none',
                boxShadow: '0 6px 20px rgba(16, 185, 129, 0.4)'
              }}
              disabled={isSubmitting || isProcessing || !file || !base64Data}
            >
              <Check size={18} />
              {isSubmitting ? 'Saving to Database...' : isProcessing ? 'Optimizing Image...' : 'Save & Secure Document'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// MODAL COMPONENT: EDIT DOCUMENT
// ============================================================================

interface EditProps {
  document: UserDocument;
  availableFolders: string[];
  onClose: () => void;
  onSuccess: (updated: UserDocument) => void;
}

const EditDocumentModal: React.FC<EditProps> = ({ document: doc, availableFolders, onClose, onSuccess }) => {
  const [title, setTitle] = useState(doc.title);
  const [folderName, setFolderName] = useState(doc.folderName || 'General');
  const [category, setCategory] = useState(doc.category || 'Other');
  const [notes, setNotes] = useState(doc.notes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await api.updateDocument(doc.id, {
        title: title.trim(),
        folderName: folderName.trim(),
        category: category.trim(),
        notes: notes.trim() || undefined
      });
      onSuccess(res);
    } catch (err: any) {
      alert(err.message || 'Failed to update document');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{ maxWidth: '520px', maxHeight: 'min(90vh, 740px)', height: 'auto', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />
        <div className="d-flex justify-content-between align-items-center mb-2.5 flex-shrink-0">
          <div className="d-flex align-items-center gap-2">
            <Edit3 size={18} className="text-info" />
            <h5 className="text-white fw-bold mb-0">Edit Document Details</h5>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
          <div className="overflow-y-auto pe-1 flex-grow-1" style={{ minHeight: 0, paddingBottom: '16px' }}>
            <div className="glass-card p-3 mb-2.5">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Document Title</label>
              <div className="ios-input-group">
                <input
                  type="text"
                  className="ios-input text-white fw-semibold"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="row g-2 mb-2.5">
              <div className="col-6">
                <div className="glass-card p-3">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Folder</label>
                  <select
                    className="form-select form-control-custom text-white fs-8 rounded-3"
                    value={folderName}
                    onChange={e => setFolderName(e.target.value)}
                  >
                    {availableFolders.map(f => (
                      <option key={f} value={f}>
                        📁 {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="col-6">
                <div className="glass-card p-3">
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Category</label>
                  <select
                    className="form-select form-control-custom text-white fs-8 rounded-3"
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                  >
                    {PRESET_CATEGORIES.map(c => (
                      <option key={c.name} value={c.name}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="glass-card p-3 mb-2">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">Notes / Remarks</label>
              <div className="ios-input-group">
                <textarea
                  className="ios-input text-white fs-8"
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-top border-white border-opacity-10 mt-auto flex-shrink-0">
            <button
              type="submit"
              className="btn btn-primary w-100 py-2.5 rounded-4 fw-bold fs-7 d-flex align-items-center justify-content-center gap-1.5"
              disabled={isSubmitting}
            >
              <Check size={16} />
              {isSubmitting ? 'Saving Changes...' : 'Update Document'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// MODAL COMPONENT: FULLSCREEN INTERACTIVE PREVIEW
// ============================================================================

interface PreviewProps {
  document: UserDocument;
  fileData: string | null;
  loadingData: boolean;
  onClose: () => void;
  onDownload: () => void;
  onShare: () => void;
}

const DocumentPreviewModal: React.FC<PreviewProps> = ({
  document: doc,
  fileData,
  loadingData,
  onClose,
  onDownload,
  onShare
}) => {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);

  const isPdf = doc.fileType.toLowerCase().includes('pdf');
  const isImage = doc.fileType.toLowerCase().includes('image') || doc.fileType.toLowerCase().includes('png') || doc.fileType.toLowerCase().includes('jpeg');

  return (
    <div
      className="ios-modal-backdrop"
      style={{ zIndex: 1090, background: 'rgba(0, 0, 0, 0.88)' }}
      onClick={onClose}
    >
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{
          width: '95vw',
          maxWidth: '880px',
          height: '92vh',
          maxHeight: '92vh',
          padding: '16px'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Top Control Bar */}
        <div className="d-flex justify-content-between align-items-center mb-2 pb-2 border-bottom border-white border-opacity-10 flex-shrink-0">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <span className="fs-5 flex-shrink-0">{isPdf ? '📄' : '🖼️'}</span>
            <div className="min-w-0">
              <h6 className="text-white fw-bold mb-0 text-truncate" style={{ maxWidth: '280px' }}>
                {doc.title}
              </h6>
              <span className="text-dim fs-9">
                📁 {doc.folderName} • {doc.category} • {formatBytes(doc.fileSize)}
              </span>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="d-flex align-items-center gap-1.5 flex-shrink-0">
            {isImage && (
              <>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary p-1.5 rounded-3 text-light"
                  onClick={() => setZoomLevel(prev => Math.min(prev + 0.25, 3))}
                  title="Zoom In"
                >
                  <ZoomIn size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary p-1.5 rounded-3 text-light"
                  onClick={() => setZoomLevel(prev => Math.max(prev - 0.25, 0.5))}
                  title="Zoom Out"
                >
                  <ZoomOut size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary p-1.5 rounded-3 text-light"
                  onClick={() => setRotation(prev => (prev + 90) % 360)}
                  title="Rotate"
                >
                  <RotateCw size={15} />
                </button>
              </>
            )}

            <button
              type="button"
              className="btn btn-sm btn-success rounded-3 py-1 px-2.5 fs-8 fw-bold d-flex align-items-center gap-1"
              style={{ background: '#10b981', border: 'none' }}
              onClick={onDownload}
              title="Download Document"
            >
              <Download size={14} />
              <span className="d-none d-sm-inline">Download</span>
            </button>

            <button
              type="button"
              className="btn btn-sm btn-outline-info rounded-3 py-1 px-2.5 fs-8 fw-semibold d-flex align-items-center gap-1"
              onClick={onShare}
              title="Share Document"
            >
              <Share2 size={14} />
              <span className="d-none d-sm-inline">Share</span>
            </button>

            <button
              type="button"
              className="btn btn-sm btn-link text-dim p-1 ms-1"
              onClick={onClose}
              title="Close Preview"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Center Preview Viewport */}
        <div
          className="flex-grow-1 overflow-auto rounded-3 d-flex align-items-center justify-content-center position-relative"
          style={{
            background: 'rgba(0, 0, 0, 0.5)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            minHeight: 0
          }}
        >
          {loadingData ? (
            <div className="text-center text-dim fs-8">
              <div className="spinner-border spinner-border-sm text-emerald mb-2" />
              <div>Loading high-resolution document...</div>
            </div>
          ) : !fileData ? (
            <div className="text-center text-dim fs-8 p-4">
              <FileText size={36} className="text-dim mb-2" />
              <p className="text-white mb-2">Preview data could not be rendered.</p>
              <button className="btn btn-sm btn-primary rounded-3" onClick={onDownload}>
                <Download size={14} className="me-1" /> Download File Directly
              </button>
            </div>
          ) : isPdf ? (
            <iframe
              src={fileData}
              title={doc.title}
              className="w-100 h-100 rounded-3 border-0"
              style={{ minHeight: '100%', background: '#fff' }}
            />
          ) : (
            <div
              className="d-flex align-items-center justify-content-center p-2"
              style={{
                transition: 'transform 0.15s ease-out',
                transform: `scale(${zoomLevel}) rotate(${rotation}deg)`
              }}
            >
              <img
                src={fileData}
                alt={doc.title}
                className="img-fluid rounded-2 shadow-lg"
                style={{
                  maxHeight: '75vh',
                  maxWidth: '100%',
                  objectFit: 'contain'
                }}
              />
            </div>
          )}
        </div>

        {/* Footer Notes Preview if any */}
        {doc.notes && (
          <div className="p-2 mt-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10 text-dim fs-9 flex-shrink-0">
            <span className="text-white fw-bold me-1">Notes:</span>
            {doc.notes}
          </div>
        )}
      </div>
    </div>
  );
};
