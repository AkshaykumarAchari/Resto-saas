import { apiFetch as fetch } from '../../../../utils/apiFetch';
import React, { useRef, useState } from 'react';
import { BillingConfig } from './BillingAndTaxDashboard';
import { API_URL } from '../../../../config';
import imageCompression from 'browser-image-compression';

interface Props {
  header: BillingConfig['header'];
  footer: BillingConfig['footer'];
  onUpdateHeader: (patch: Partial<BillingConfig['header']>) => void;
  onUpdateFooter: (patch: Partial<BillingConfig['footer']>) => void;
  restaurantId: string;
}

export default function InvoiceDetailsTab({ header, footer, onUpdateHeader, onUpdateFooter, restaurantId }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // ─── Cloudinary Upload (dedicated utility route — no DB side-effects) ───────
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Client-side guardUPI-Qr-phote
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('Image must be under 4MB.');
      return;
    }

    setUploadError('');
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('purpose', 'invoice-logo');

      const res = await fetch(`${API_URL}/upload/image/${restaurantId}`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (data.ok && data.imageUrl) {
        onUpdateHeader({ logoUrl: data.imageUrl, logoUploadId: data.uploadId });
      } else {
        setUploadError(data.error || 'Upload failed. Please try again.');
      }
    } catch (err) {
      setUploadError('Upload failed. Check your connection and try again.');
    } finally {
      setUploading(false);
    }
  };

  // ─── QR Code Upload (compressed client-side before send) ────────────────
  const qrInputRef = useRef<HTMLInputElement>(null);
  const [qrUploading, setQrUploading] = useState(false);
  const [qrUploadError, setQrUploadError] = useState('');

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setQrUploadError('Please select a valid image file (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setQrUploadError('Image must be under 4MB.');
      return;
    }

    setQrUploadError('');
    setQrUploading(true);

    try {
      // ✅ Compress client-side: max 0.5MB, 800px wide, WebP output
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 800,
        fileType: 'image/webp',
        useWebWorker: true,
      });

      const formData = new FormData();
      formData.append('image', compressed, 'qr-code.webp');
      formData.append('purpose', 'upi-qr');

      const res = await fetch(`${API_URL}/upload/image/${restaurantId}`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (data.ok && data.imageUrl) {
        onUpdateHeader({ upiQrUrl: data.imageUrl, upiQrUploadId: data.uploadId });
      } else {
        setQrUploadError(data.error || 'Upload failed. Please try again.');
      }
    } catch (err) {
      setQrUploadError('Upload failed. Check your connection and try again.');
    } finally {
      setQrUploading(false);
      // Reset input so the same file can be re-selected after removal
      if (qrInputRef.current) qrInputRef.current.value = '';
    }
  };

  return (
    <div className="bt-form-grid">

      {/* ── SECTION: Store Identity ──────────────────────────────── */}
      <div className="bt-form-section">
        <div className="bt-section-header">
          <h3 className="bt-section-title">Store Identity</h3>
          <p className="bt-section-desc">This information will appear at the top of every printed receipt.</p>
        </div>

        <div className="bt-section-body">
          {/* Logo Upload */}
          <div className="bt-logo-upload-row">
            <div
              className="bt-logo-preview"
              onClick={() => fileInputRef.current?.click()}
              title="Click to change logo"
            >
              {header.logoUrl ? (
                <img src={header.logoUrl} alt="Bill Logo" className="bt-logo-img" />
              ) : (
                <div className="bt-logo-placeholder">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  <span>Logo</span>
                </div>
              )}
              {uploading && <div className="bt-logo-overlay">Uploading…</div>}
            </div>
            <div className="bt-logo-info">
              <p className="bt-logo-label">Bill Header Logo</p>
              <p className="bt-logo-hint">JPG, PNG or WEBP · Max 4MB · Recommended 300×100px</p>
              <button
                type="button"
                className="bt-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? 'Uploading…' : header.logoUrl ? '↺ Change Logo' : '↑ Upload Logo'}
              </button>
              {uploadError && <p className="bt-field-error">{uploadError}</p>}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleLogoUpload}
            />
          </div>

          {/* Store Name */}
          <div className="bt-field-group">
            <label className="bt-label">Store / Restaurant Name <span className="bt-required">*</span></label>
            <input
              type="text"
              className="bt-input"
              placeholder="e.g. The Grand Spice Kitchen"
              value={header.storeName}
              onChange={e => onUpdateHeader({ storeName: e.target.value })}
              maxLength={80}
            />
          </div>

          {/* Address */}
          <div className="bt-field-group">
            <label className="bt-label">Full Address</label>
            <textarea
              className="bt-textarea"
              rows={3}
              placeholder="Shop 14, MG Road, Bengaluru - 560001, Karnataka"
              value={header.address}
              onChange={e => onUpdateHeader({ address: e.target.value })}
            />
          </div>

          {/* Phone */}
          <div className="bt-field-group">
            <label className="bt-label">Contact Phone</label>
            <input
              type="tel"
              className="bt-input"
              placeholder="+91 98765 43210"
              value={header.phone}
              onChange={e => onUpdateHeader({ phone: e.target.value })}
              maxLength={20}
            />
          </div>

          {/* UPI ID */}
          <div className="bt-field-group">
            <label className="bt-label">
              UPI ID (for customer payments)
              <span
                className="bt-tooltip-wrap"
                title="Your restaurant's UPI Virtual Payment Address (VPA). e.g. grandspice@okaxis — This is used to open the customer's UPI app directly with the bill amount pre-filled."
              >
                <span className="bt-tooltip-icon">?</span>
              </span>
            </label>
            <input
              type="text"
              className="bt-input bt-mono"
              placeholder="yourrestaurant@okaxis"
              value={header.upiId}
              onChange={e => onUpdateHeader({ upiId: e.target.value.trim() })}
              maxLength={50}
            />
            <p className="bt-field-hint">Used to generate UPI deep links for customer payments</p>
            <p className="bt-field-hint" style={{ color: '#b45309' }}>
              ⚠ Personal/mobile-number UPI IDs (e.g. 98765xxxxx@ybl) may occasionally be declined by payment apps for security reasons, especially for small or repeated amounts. A registered merchant UPI ID is more reliable. Customers can always pay manually using this UPI ID if a payment link is declined.
            </p>
          </div>

          {/* UPI QR Code Upload */}
          <div className="bt-field-group">
            <label className="bt-label">
              UPI QR Code
              <span className="bt-tooltip-wrap" title="Upload your UPI QR code image. It will be shown to customers in the payment screen as a scan-to-pay fallback — useful when deep links are declined. Auto-compressed to WebP before upload.">
                <span className="bt-tooltip-icon">?</span>
              </span>
              <span style={{ fontSize: 11, color: '#6b7280', fontWeight: 400, marginLeft: 6 }}>(Fallback)</span>
            </label>

            {header.upiQrUrl ? (
              /* ── Preview + Remove ── */
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginTop: 6 }}>
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <img
                    src={header.upiQrUrl}
                    alt="UPI QR Code"
                    style={{
                      width: 110, height: 110,
                      borderRadius: 8,
                      objectFit: 'contain',
                      background: '#ffffff',
                      padding: 6,
                      border: '1.5px solid #e5e7eb',
                      display: 'block',
                    }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center' }}>
                  <p style={{ fontSize: 12, color: '#6b7280', margin: 0 }}>QR code uploaded ✓</p>
                  <button
                    type="button"
                    className="bt-upload-btn"
                    onClick={() => qrInputRef.current?.click()}
                    disabled={qrUploading}
                  >
                    {qrUploading ? 'Uploading…' : '↺ Replace QR'}
                  </button>
                  <button
                    type="button"
                    className="bt-upload-btn"
                    style={{ background: 'transparent', color: '#ef4444', border: '1px solid #ef4444' }}
                    onClick={() => onUpdateHeader({ upiQrUrl: '', upiQrUploadId: undefined })}
                    disabled={qrUploading}
                  >
                    ✕ Remove
                  </button>
                </div>
              </div>
            ) : (
              /* ── Upload Prompt ── */
              <div style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className="bt-upload-btn"
                  onClick={() => qrInputRef.current?.click()}
                  disabled={qrUploading}
                >
                  {qrUploading ? 'Uploading…' : '↑ Upload QR Code'}
                </button>
              </div>
            )}

            <input
              ref={qrInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleQrUpload}
            />
            <p className="bt-field-hint" style={{ marginTop: 6 }}>
              JPG, PNG or WEBP · Max 4MB · Auto-compressed to WebP before upload
            </p>
            {qrUploadError && <p className="bt-field-error">{qrUploadError}</p>}
          </div>
        </div>
      </div>

      {/* ── SECTION: Regulatory Identifiers ─────────────────────── */}
      <div className="bt-form-section">
        <div className="bt-section-header">
          <h3 className="bt-section-title">Regulatory Identifiers</h3>
          <p className="bt-section-desc">Mandatory under Indian law to display on every tax invoice issued to a customer.</p>
        </div>

        <div className="bt-section-body">
          <div className="bt-two-col">
            {/* GSTIN */}
            <div className="bt-field-group">
              <label className="bt-label">
                GSTIN
                <span className="bt-tooltip-wrap" title="Goods and Services Tax Identification Number — 15-character alphanumeric code assigned by GST authorities. Required on all B2B and B2C invoices above ₹200.">
                  <span className="bt-tooltip-icon">?</span>
                </span>
              </label>
              <input
                type="text"
                className="bt-input bt-mono"
                placeholder="e.g. 29ABCDE1234F1Z5"
                value={header.gstin}
                onChange={e => onUpdateHeader({ gstin: e.target.value.toUpperCase() })}
                maxLength={15}
              />
              <p className="bt-field-hint">15-digit GSTIN (auto-uppercased)</p>
            </div>

            {/* FSSAI */}
            <div className="bt-field-group">
              <label className="bt-label">
                FSSAI License No.
                <span className="bt-tooltip-wrap" title="Food Safety and Standards Authority of India license number. Mandatory for all food businesses. Must be displayed on menus, packaging, and bills.">
                  <span className="bt-tooltip-icon">?</span>
                </span>
              </label>
              <input
                type="text"
                className="bt-input bt-mono"
                placeholder="e.g. 10024073000015"
                value={header.fssai}
                onChange={e => onUpdateHeader({ fssai: e.target.value })}
                maxLength={20}
              />
              <p className="bt-field-hint">14-digit FSSAI number</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION: Receipt Footer ──────────────────────────────── */}
      <div className="bt-form-section">
        <div className="bt-section-header">
          <h3 className="bt-section-title">Receipt Footer</h3>
          <p className="bt-section-desc">Printed at the bottom of every customer bill. Great for thank-you messages or policies.</p>
        </div>

        <div className="bt-section-body">
          <div className="bt-field-group">
            <label className="bt-label">Custom Thank-You Message</label>
            <input
              type="text"
              className="bt-input"
              placeholder="Thank you for dining with us! Visit again 😊"
              value={footer.customMessage}
              onChange={e => onUpdateFooter({ customMessage: e.target.value })}
              maxLength={100}
            />
            <p className="bt-field-hint">{footer.customMessage.length}/100 characters</p>
          </div>

          <div className="bt-field-group">
            <label className="bt-label">Terms & Conditions</label>
            <textarea
              className="bt-textarea"
              rows={3}
              placeholder="e.g. All prices are inclusive of applicable taxes. Complaints must be raised within 24 hours."
              value={footer.termsAndConditions}
              onChange={e => onUpdateFooter({ termsAndConditions: e.target.value })}
            />
          </div>
        </div>
      </div>

    </div>
  );
}
