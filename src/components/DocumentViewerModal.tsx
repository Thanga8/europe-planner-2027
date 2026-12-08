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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 sm:p-5 animate-in fade-in">
      <div className="glass-card-elevated rounded-[2.5rem] w-full max-w-2xl max-h-[92vh] overflow-hidden p-6 sm:p-7 text-slate-100 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-white/15">
          <div className="flex items-center space-x-2.5 truncate">
            <FileCheck className="w-5 h-5 text-sky-300 shrink-0" />
            <div className="truncate">
              <span className="text-[10px] font-bold text-sky-300 uppercase tracking-wider block">
                {titlePrefix}
              </span>
              <h3 className="text-sm font-black text-white truncate">
                {attachment.fileName}
              </h3>
              <span className="text-[10px] text-slate-300 block">
                {(attachment.fileSize / 1024).toFixed(1)} KB • Stored locally
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <a
              href={attachment.dataBase64}
              download={attachment.fileName}
              className="p-2 rounded-xl glass-subcard hover:bg-white/15 text-sky-300 transition active:scale-95"
              title="Download File"
            >
              <Download className="w-4 h-4" />
            </a>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-300 hover:text-white bg-white/10 border border-white/20"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto py-4 min-h-[350px] flex items-center justify-center bg-slate-950/45 border border-white/15 rounded-2xl mt-4">
          {attachment.fileType === 'application/pdf' || attachment.fileName.toLowerCase().endsWith('.pdf') ? (
            <iframe
              src={attachment.dataBase64}
              title={attachment.fileName}
              className="w-full h-[65vh] rounded-2xl border border-white/15 bg-white"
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
            className="px-6 py-2.5 rounded-2xl glass-pill text-slate-100 hover:text-white font-bold text-xs"
          >
            Close Viewer
          </button>
        </div>
      </div>
    </div>
  );
};

