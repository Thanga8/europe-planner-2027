import React from 'react';
import { X, Download, FileCheck } from 'lucide-react';
import { EncryptedDocumentAttachment } from '../types';

interface DocumentViewerModalProps {
  attachment: EncryptedDocumentAttachment | null;
  onClose: () => void;
  titlePrefix?: string;
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  attachment,
  onClose,
  titlePrefix = 'Document'
}) => {
  if (!attachment) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 sm:p-5 animate-in fade-in">
      <div className="glass-card-elevated rounded-[2.2rem] w-full max-w-2xl max-h-[92vh] overflow-hidden p-6 sm:p-7 text-slate-900 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-2.5 truncate">
            <div className="p-2 rounded-xl pastel-sky text-sky-700 shrink-0">
              <FileCheck className="w-5 h-5" />
            </div>
            <div className="truncate">
              <span className="text-[10px] font-bold text-sky-700 uppercase tracking-wider block">
                {titlePrefix}
              </span>
              <h3 className="text-sm font-black text-slate-900 truncate">
                {attachment.fileName}
              </h3>
              <span className="text-[10px] text-slate-500 block">
                {(attachment.fileSize / 1024).toFixed(1)} KB • Stored locally
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <a
              href={attachment.dataBase64}
              download={attachment.fileName}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 transition active:scale-95"
              title="Download File"
            >
              <Download className="w-4 h-4" />
            </a>
            <button
              onClick={onClose}
              className="p-2 rounded-full text-slate-500 hover:text-slate-900 bg-slate-100 border border-slate-200 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto py-4 min-h-[350px] flex items-center justify-center bg-slate-50 border border-slate-200 rounded-2xl mt-4">
          {attachment.fileType === 'application/pdf' || attachment.fileName.toLowerCase().endsWith('.pdf') ? (
            <iframe
              src={attachment.dataBase64}
              title={attachment.fileName}
              className="w-full h-[65vh] rounded-2xl border border-slate-200 bg-white"
            />
          ) : (
            <img
              src={attachment.dataBase64}
              alt={attachment.fileName}
              className="max-h-[65vh] max-w-full object-contain rounded-2xl shadow-sm"
            />
          )}
        </div>

        <div className="pt-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-full glass-pill font-bold text-xs"
          >
            Close Viewer
          </button>
        </div>
      </div>
    </div>
  );
};

