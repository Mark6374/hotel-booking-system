import { useState } from 'react';
import { t } from '../i18n/index.js';
import { downloadReceipt } from '../receipt.js';
import { toast } from '../toast.js';

/* "Download receipt (PDF)". The first press loads the PDF library, so it can take a moment. */
export default function ReceiptButton({ bookingId, className = 'btn btn-ghost' }) {
  const [busy, setBusy] = useState(false);

  async function onClick() {
    setBusy(true);
    try {
      await downloadReceipt(bookingId);
    } catch (e) {
      console.error(e);
      toast(t('receipt.error'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className={className} onClick={onClick} disabled={busy} aria-busy={busy || undefined}>
      {busy ? t('receipt.making') : t('receipt.download')}
    </button>
  );
}
