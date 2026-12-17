export function archiveDownloadUrl(file) {
  if (typeof file !== 'string' || !file.trim()) return '';
  const segments = file.split('/').filter(Boolean).map(encodeURIComponent);
  return `/api/archives/${segments.join('/')}/download`;
}

export function sortArchives(archives) {
  const list = Array.isArray(archives) ? [...archives] : [];
  return list.sort((a, b) => {
    const aTime = Date.parse(a && a.archivedAt);
    const bTime = Date.parse(b && b.archivedAt);
    const aValid = Number.isFinite(aTime);
    const bValid = Number.isFinite(bTime);
    if (aValid && bValid && aTime !== bTime) return bTime - aTime;
    return String((b && b.file) || '').localeCompare(String((a && a.file) || ''));
  });
}

export function formatArchiveDate(iso) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return '';
  if (value < 1024) return `${Math.round(value)} B`;
  const kb = value / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}
