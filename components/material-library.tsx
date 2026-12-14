"use client";

import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const BUCKET = "study-materials";
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  odt: "application/vnd.oasis.opendocument.text",
  rtf: "application/rtf",
  txt: "text/plain",
};

type StoredFile = {
  name: string;
  created_at?: string | null;
  metadata?: { size?: number } | null;
};

function getOriginalName(name: string) {
  return name.replace(/^[0-9a-f-]{36}_/i, "");
}

function formatSize(bytes?: number) {
  if (bytes === undefined) return "Size unavailable";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MaterialLibrary() {
  const supabase = useMemo(() => createClient(), []);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [removingFile, setRemovingFile] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in to view your study materials.");

      const { data, error: listError } = await supabase.storage
        .from(BUCKET)
        .list(user.id, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
      if (listError) throw listError;
      setFiles((data ?? []).filter((file) => file.id !== null));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your study materials.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void Promise.resolve().then(loadFiles);
  }, [loadFiles]);

  async function uploadFiles(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (selectedFiles.length === 0) return;

    const invalidFile = selectedFiles.find((file) => {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      return !FILE_TYPES[extension] || file.size > MAX_FILE_SIZE;
    });

    if (invalidFile) {
      const extension = invalidFile.name.split(".").pop()?.toLowerCase() ?? "";
      setError(
        !FILE_TYPES[extension]
          ? `"${invalidFile.name}" is not a supported document. Choose PDF, DOC, DOCX, ODT, RTF, or TXT.`
          : `"${invalidFile.name}" is larger than the 25 MB file limit.`,
      );
      setMessage("");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");
    let uploadedCount = 0;

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in to upload study materials.");

      for (const file of selectedFiles) {
        const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
        const safeName = file.name
          .replace(/[\\/\u0000-\u001f\u007f]/g, "_")
          .replace(/^\.+/, "_")
          .slice(0, 180) || "document";
        const path = `${user.id}/${crypto.randomUUID()}_${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(path, file, { contentType: FILE_TYPES[extension], upsert: false });

        if (uploadError) throw new Error(`Could not upload "${file.name}": ${uploadError.message}`);
        uploadedCount += 1;
      }

      setMessage(`Uploaded ${uploadedCount} ${uploadedCount === 1 ? "file" : "files"}.`);
    } catch (uploadError) {
      const detail = uploadError instanceof Error ? uploadError.message : "The upload failed.";
      setError(
        uploadedCount > 0
          ? `${detail} ${uploadedCount} ${uploadedCount === 1 ? "file was" : "files were"} uploaded successfully.`
          : detail,
      );
    } finally {
      setUploading(false);
      await loadFiles();
    }
  }

  async function downloadFile(file: StoredFile) {
    setError("");
    setMessage("");
    try {
      const { data, error: downloadError } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(file.name, 60, { download: getOriginalName(file.name) });
      if (downloadError) throw downloadError;
      window.location.assign(data.signedUrl);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "Could not download this file.");
    }
  }

  async function removeFile(file: StoredFile) {
    if (!window.confirm(`Remove "${getOriginalName(file.name)}" from your study materials?`)) return;

    setRemovingFile(file.name);
    setError("");
    setMessage("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in to remove study materials.");

      const { error: removeError } = await supabase.storage
        .from(BUCKET)
        .remove([`${user.id}/${file.name}`]);
      if (removeError) throw removeError;
      setFiles((currentFiles) => currentFiles.filter((currentFile) => currentFile.name !== file.name));
      setMessage(`Removed "${getOriginalName(file.name)}".`);
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Could not remove this file.");
    } finally {
      setRemovingFile(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="display-font text-xl font-bold">Upload course documents</h2>
          <p className="muted mt-2 max-w-2xl text-sm leading-6">
            Add PDFs and common document formats to your private library. Each file can be up to 25 MB.
          </p>
        </div>
        <label className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-400 ${uploading ? "pointer-events-none opacity-60" : ""}`}>
          <span>{uploading ? "Uploading..." : "Choose files"}</span>
          <input
            type="file"
            className="sr-only"
            accept=".pdf,.doc,.docx,.odt,.rtf,.txt"
            multiple
            disabled={uploading}
            onChange={uploadFiles}
          />
        </label>
      </section>

      {message && <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</p>}

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-700/60 px-6 py-5">
          <div>
            <h2 className="display-font text-lg font-bold">Your library</h2>
            <p className="muted mt-1 text-sm">{files.length} {files.length === 1 ? "document" : "documents"}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadFiles()}
            disabled={loading}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-blue-300 transition hover:bg-slate-800 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="muted px-6 py-10 text-center text-sm">Loading your documents...</p>
        ) : files.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold">No study materials yet</p>
            <p className="muted mt-2 text-sm">Upload a PDF or document to get started.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-700/50">
            {files.map((file) => {
              const originalName = getOriginalName(file.name);
              return (
                <li key={file.name} className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-400/10 text-xs font-bold uppercase text-blue-300">
                    {originalName.split(".").pop() ?? "file"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold" title={originalName}>{originalName}</p>
                    <p className="muted mt-1 text-xs">
                      {formatSize(file.metadata?.size)}
                      {file.created_at ? ` · Added ${new Date(file.created_at).toLocaleDateString()}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void downloadFile(file)}
                      className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                    >
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeFile(file)}
                      disabled={removingFile === file.name}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-400/10 disabled:opacity-50"
                    >
                      {removingFile === file.name ? "Removing..." : "Remove"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
