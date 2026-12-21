import {FileText, Loader2, MessageSquare, Search, Upload} from 'lucide-react';
import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {AppShell} from '../components/AppShell';
import {Modal, PageHeader, StatusText, TabBar} from '../components/ui';
import {apiRequest} from '../lib/api';

interface DocumentRow {
  id: number;
  doc_code: string;
  title: string;
  category: string;
  version: string;
  owner: string;
  status: string;
  file_name: string;
  file_size: string;
  updated_at: string;
  notes: string;
}

interface CommentRow {
  id: number;
  document_id: number;
  author_name: string;
  comment: string;
  created_at: string;
}

const FAQS = [
  {
    q: 'How do I initiate an Engineering Change Order (ECO) tied to a project?',
    a: 'Open Projects & Production → Project Details & ECO, select the target program, and submit the ECO form with your engineering justification. Program managers can approve directly from the list.',
  },
  {
    q: 'How are NCR records connected to CAPA actions?',
    a: 'Every non-conformance report can be tracked inside Quality & Compliance → NCR & CAPA Management, where corrective and preventive actions are logged with due dates and verification sign-off.',
  },
  {
    q: 'Does the document upload form store binary files on disk?',
    a: 'In this Phase 2 build, document metadata (file name, size, category, version, notes, and review comments) is persisted in SQLite. External object storage (e.g., S3/GCS) is not configured in this preview.',
  },
  {
    q: 'How do I export operational reports for leadership reviews?',
    a: 'Open Analytics & Reports, choose the dataset (Projects, Suppliers, Inventory, Shipments, NCRs, or RMAs), and click Export CSV to download a live spreadsheet from the database.',
  },
];

export function DocumentsPage() {
  const [tab, setTab] = useState<'library' | 'kb'>('library');
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [commentText, setCommentText] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    title: '',
    category: 'Work Instruction',
    version: 'v1.0',
    file_name: '',
    file_size: '1.2 MB',
    notes: '',
  });

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (category !== 'All') qs.set('category', category);
      const res = await apiRequest<{documents: DocumentRow[]; comments: CommentRow[]}>(
        `/api/documents?${qs}`
      );
      setDocs(res.documents);
      setComments(res.comments);
      if (!selectedDocId && res.documents.length > 0) {
        setSelectedDocId(res.documents[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [search, category, selectedDocId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    const kb = Math.max(1, Math.round(file.size / 1024));
    setUploadForm(f => ({
      ...f,
      file_name: file.name,
      file_size: kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
      title: f.title || file.name.replace(/\.[^.]+$/, ''),
    }));
  };

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/documents', {
      method: 'POST',
      body: JSON.stringify(uploadForm),
    });
    setUploadOpen(false);
    setUploadForm({
      title: '',
      category: 'Work Instruction',
      version: 'v1.0',
      file_name: '',
      file_size: '1.2 MB',
      notes: '',
    });
    await loadData();
  };

  const handleApproveDoc = async (doc: DocumentRow) => {
    await apiRequest(`/api/documents/${doc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({status: 'Approved'}),
    });
    await loadData();
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDocId || !commentText.trim()) return;
    await apiRequest(`/api/documents/${selectedDocId}/comments`, {
      method: 'POST',
      body: JSON.stringify({comment: commentText}),
    });
    setCommentText('');
    await loadData();
  };

  const selectedDoc = docs.find(d => d.id === selectedDocId) || null;
  const docComments = comments.filter(c => c.document_id === selectedDocId);

  return (
    <AppShell title="Documents & Collaboration">
      <PageHeader
        eyebrow="Controlled Library"
        title="Documents, Revisions & Knowledge Base"
        description="Manage SOPs, compliance packages, drawings, version control, review comments, and internal FAQs."
        actions={
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
          >
            <Upload className="w-4 h-4" />
            <span>Register Document</span>
          </button>
        }
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          {id: 'library', label: 'Document Library', count: docs.length},
          {id: 'kb', label: 'Knowledge Base & FAQs', count: FAQS.length},
        ]}
      />

      {tab === 'library' ? (
        <section className="space-y-5">
          <div className="bg-surface-card border border-hairline-soft rounded-lg p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search document title, code, or filename..."
                className="w-full h-9 pl-9 pr-3 rounded-md border border-hairline text-sm bg-white"
              />
            </div>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="h-9 px-3 rounded-md border border-hairline text-sm bg-white"
            >
              {['All', 'Work Instruction', 'Compliance', 'Engineering Drawing', 'Supplier Standard', 'Service Manual'].map(c => (
                <option key={c} value={c}>Category: {c}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7 bg-surface-card border border-hairline-soft rounded-lg overflow-hidden">
              {loading ? (
                <div className="p-12 flex items-center justify-center gap-2 text-sm text-ink-secondary">
                  <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                  <span>Loading documents…</span>
                </div>
              ) : (
                <div className="divide-y divide-hairline-soft">
                  {docs.map(doc => {
                    const active = doc.id === selectedDocId;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedDocId(doc.id)}
                        className={`w-full text-left p-4 flex items-start justify-between gap-4 transition-colors ${
                          active ? 'bg-brand-50/70' : 'hover:bg-surface-low'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-brand-600 shrink-0 mt-1" />
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-medium text-sm text-ink-primary truncate">{doc.title}</div>
                            <div className="text-xs text-ink-muted">
                              <span className="font-mono">{doc.doc_code}</span> · {doc.version} · {doc.category} · {doc.file_size}
                            </div>
                          </div>
                        </div>
                        <StatusText status={doc.status} />
                      </button>
                    );
                  })}
                  {docs.length === 0 && (
                    <div className="p-8 text-center text-sm text-ink-muted">No documents match your filter.</div>
                  )}
                </div>
              )}
            </div>

            <div className="xl:col-span-5 bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-4">
              {selectedDoc ? (
                <>
                  <div className="space-y-1.5 border-b border-hairline-soft pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-ink-muted">
                        {selectedDoc.doc_code} · {selectedDoc.version}
                      </span>
                      <StatusText status={selectedDoc.status} />
                    </div>
                    <h2 className="text-base font-semibold text-ink-primary">{selectedDoc.title}</h2>
                    <div className="text-xs text-ink-secondary">
                      {selectedDoc.file_name} ({selectedDoc.file_size}) · Owner: {selectedDoc.owner}
                    </div>
                    {selectedDoc.notes && (
                      <p className="text-sm text-ink-secondary pt-1">{selectedDoc.notes}</p>
                    )}
                    {selectedDoc.status !== 'Approved' && (
                      <button
                        type="button"
                        onClick={() => void handleApproveDoc(selectedDoc)}
                        className="mt-2 px-3 py-1.5 rounded-md bg-brand-600 text-white text-xs font-medium"
                      >
                        Approve Document
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4 text-ink-muted" />
                      <span>Review Notes ({docComments.length})</span>
                    </h3>
                    <form onSubmit={handleAddComment} className="flex gap-2">
                      <input
                        value={commentText}
                        onChange={e => setCommentText(e.target.value)}
                        placeholder="Add review note..."
                        className="flex-1 h-9 px-3 rounded-md border border-hairline text-sm"
                      />
                      <button type="submit" className="px-3 h-9 rounded-md bg-brand-600 text-white text-xs font-medium shrink-0">
                        Post
                      </button>
                    </form>
                    <ul className="space-y-2.5 text-sm">
                      {docComments.map(c => (
                        <li key={c.id} className="p-3 rounded-md bg-surface-low border border-hairline-soft space-y-1">
                          <div className="text-xs font-medium text-ink-primary">
                            {c.author_name} · <span className="font-mono text-ink-muted font-normal">{c.created_at.slice(0, 16)}</span>
                          </div>
                          <div className="text-sm text-ink-secondary">{c.comment}</div>
                        </li>
                      ))}
                      {docComments.length === 0 && (
                        <li className="text-xs text-ink-muted">No comments yet for this document.</li>
                      )}
                    </ul>
                  </div>
                </>
              ) : (
                <div className="py-10 text-center text-sm text-ink-muted">Select a document to view details and comments.</div>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FAQS.map(faq => (
            <div key={faq.q} className="bg-surface-card border border-hairline-soft rounded-lg p-5 space-y-2">
              <h2 className="text-sm font-semibold text-ink-primary">{faq.q}</h2>
              <p className="text-sm text-ink-secondary leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </section>
      )}

      <Modal open={uploadOpen} title="Register Controlled Document" onClose={() => setUploadOpen(false)}>
        <form onSubmit={handleUploadSubmit} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Choose file (metadata stored in SQLite)</label>
            <input type="file" onChange={e => handleFilePick(e.target.files?.[0])} className="w-full text-xs text-ink-secondary" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Document Title *</label>
            <input required value={uploadForm.title} onChange={e => setUploadForm({...uploadForm, title: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">File Name *</label>
              <input required value={uploadForm.file_name} onChange={e => setUploadForm({...uploadForm, file_name: e.target.value})} placeholder="spec-v1.pdf" className="w-full h-9 px-3 rounded-md border border-hairline" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Version</label>
              <input value={uploadForm.version} onChange={e => setUploadForm({...uploadForm, version: e.target.value})} className="w-full h-9 px-3 rounded-md border border-hairline" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Category</label>
            <select value={uploadForm.category} onChange={e => setUploadForm({...uploadForm, category: e.target.value})} className="w-full h-9 px-2 rounded-md border border-hairline bg-white">
              {['Work Instruction', 'Compliance', 'Engineering Drawing', 'Supplier Standard', 'Service Manual'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Revision Notes</label>
            <textarea rows={2} value={uploadForm.notes} onChange={e => setUploadForm({...uploadForm, notes: e.target.value})} className="w-full px-3 py-2 rounded-md border border-hairline" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-hairline-soft">
            <button type="button" onClick={() => setUploadOpen(false)} className="px-4 py-2 rounded-md border border-hairline">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-md bg-brand-600 text-white font-medium">Register</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
