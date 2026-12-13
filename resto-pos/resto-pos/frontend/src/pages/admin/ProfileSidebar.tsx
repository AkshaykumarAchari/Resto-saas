import { apiFetch as fetch } from '../../utils/apiFetch';
import { logout, hasCapability, getPrincipal } from '../../utils/apiFetch';
import React, { useState, useEffect, useRef } from 'react';
import { API_URL } from '../../config';
import { IdentifierDetails, PublicId } from '../../utils/PublicId';
import './ProfileSidebar.css';

interface ProfileData {
  name: string;
  email: string;
  restaurantName: string;
  phone: string;
  age: string | number;
  gender: string;
  role: string;
  profileImage: string | null;
  location?: string;
  bio?: string;
  website?: string;
  cuisineType?: string;
  openingHours?: string;
}

interface ProfileSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  profileData: ProfileData | null;
  restaurantId: string;
  onProfileUpdate: (updatedData: Partial<ProfileData>) => void;
}

export default function ProfileSidebar({
  isOpen,
  onClose,
  profileData,
  restaurantId,
  onProfileUpdate,
}: ProfileSidebarProps) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const restaurantAlias = getPrincipal()?.restaurantAlias;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState<Partial<ProfileData>>({});

  useEffect(() => {
    if (profileData) {
      setFormData({
        name: profileData.name || '',
        restaurantName: profileData.restaurantName || '',
        phone: profileData.phone || '',
        age: profileData.age || '',
        gender: profileData.gender || '',
        location: profileData.location || '',
        bio: profileData.bio || '',
        website: profileData.website || '',
        cuisineType: profileData.cuisineType || '',
        openingHours: profileData.openingHours || '',
      });
    }
  }, [profileData]);

  useEffect(() => {
    if (!isOpen) {
      setIsEditMode(false);
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setIsUploadingImage(true);
    setError('');
    setSuccessMsg('');

    try {
      const uploadData = new FormData();
      uploadData.append('image', file);
      uploadData.append('purpose', 'profile-photo');

      // ✅ FIX 1: was /api/upload/image/ → now /upload/image/
      const uploadRes = await fetch(`${API_URL}/upload/image/${restaurantId}`, {
        method: 'POST',
        body: uploadData,
      });

      const contentType = uploadRes.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Server did not return JSON. Check the upload endpoint URL.');
      }

      const uploadJson = await uploadRes.json();
      if (!uploadJson.ok) throw new Error(uploadJson.error || 'Image upload failed');

      // ✅ FIX 2: was /api/admin/profile/ → now /admin/profile/
      const saveRes = await fetch(`${API_URL}/admin/profile/${restaurantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileImage: uploadJson.imageUrl, profileUploadId: uploadJson.uploadId }),
      });

      if (!saveRes.ok) throw new Error('Failed to save image URL to profile');

      onProfileUpdate({ profileImage: uploadJson.imageUrl });
      setSuccessMsg('Profile photo updated!');
    } catch (err: any) {
      console.error('Image upload error:', err);
      setError(err.message || 'Could not upload image. Please try again.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSave = async () => {
    setIsLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      // ✅ FIX 3: was /api/admin/profile/ → now /admin/profile/
      const response = await fetch(`${API_URL}/admin/profile/${restaurantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok && data.ok) {
        onProfileUpdate(formData);
        setIsEditMode(false);
        setSuccessMsg('Profile saved successfully!');
      } else {
        setError(data.error || 'Failed to update profile');
      }
    } catch (err) {
      console.error('Profile update error:', err);
      setError('Could not connect to the server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelEdit = () => {
    if (profileData) {
      setFormData({
        name: profileData.name || '',
        restaurantName: profileData.restaurantName || '',
        phone: profileData.phone || '',
        age: profileData.age || '',
        gender: profileData.gender || '',
        location: profileData.location || '',
        bio: profileData.bio || '',
        website: profileData.website || '',
        cuisineType: profileData.cuisineType || '',
        openingHours: profileData.openingHours || '',
      });
    }
    setIsEditMode(false);
    setError('');
    setSuccessMsg('');
  };

  const handleLogout = async () => {
    setIsLoading(true); setError('');
    try { await logout(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Sign out failed. Please retry.'); }
    finally { setIsLoading(false); }
  };

  const getInitial = (name: string) =>
    name && name.trim() ? name.trim().charAt(0).toUpperCase() : '?';

  const completionFields: (keyof ProfileData)[] = [
    'name', 'phone', 'gender', 'location', 'bio', 'website', 'cuisineType', 'openingHours', 'profileImage',
  ];
  const filledCount = completionFields.filter((f) => profileData && profileData[f]).length;
  const completionPct = Math.round((filledCount / completionFields.length) * 100);
  const ringCircumference = 2 * Math.PI * 28;
  const ringOffset = ringCircumference - (completionPct / 100) * ringCircumference;

  return (
    <>
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        accept="image/*"
        onChange={handleImageUpload}
      />

      <div
        className={`ps-overlay ${isOpen ? 'ps-overlay--show' : ''}`}
        onClick={onClose}
      />

      <div className={`ps-drawer ${isOpen ? 'ps-drawer--open' : ''}`}>

        <div className="ps-header">
          <div className="ps-header__title-row">
            <span className="ps-header__eyebrow">Account</span>
            <h2 className="ps-header__title">
              {isEditMode ? 'Edit Profile' : 'Profile Settings'}
            </h2>
          </div>
          <button className="ps-header__close" onClick={onClose} aria-label="Close">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {profileData ? (
          <div className="ps-body">

            {error && (
              <div className="ps-alert ps-alert--error">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                {error}
              </div>
            )}
            {successMsg && (
              <div className="ps-alert ps-alert--success">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                {successMsg}
              </div>
            )}

            <div className="ps-hero">
              <div className="ps-avatar-wrap">
                <svg className="ps-ring" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r="28" fill="none" stroke="#E5E7EB" strokeWidth="3" />
                  <circle
                    cx="32" cy="32" r="28" fill="none"
                    stroke="#111827" strokeWidth="3"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                    transform="rotate(-90 32 32)"
                    className="ps-ring__progress"
                  />
                </svg>

                {profileData.profileImage ? (
                  <img src={profileData.profileImage} alt="Profile" className="ps-avatar" />
                ) : (
                  <div className="ps-avatar ps-avatar--fallback">
                    {getInitial(profileData.name || profileData.restaurantName)}
                  </div>
                )}

                <button
                  className="ps-avatar-edit"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage || !hasCapability('admin')}
                  title="Change photo"
                >
                  {isUploadingImage ? (
                    <span className="ps-spinner" />
                  ) : (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                  )}
                </button>
              </div>

              <div className="ps-hero__info">
                {isEditMode ? (
                  <div className="ps-field">
                    <label className="ps-label">Display Name</label>
                    <input
                      className="ps-input"
                      type="text"
                      name="name"
                      value={formData.name || ''}
                      onChange={handleInputChange}
                      placeholder="Your full name"
                      autoFocus
                    />
                  </div>
                ) : (
                  <>
                    <h3 className="ps-hero__name">
                      {profileData.name || <span className="ps-empty">Set your name</span>}
                    </h3>
                    <span className="ps-role-chip">{profileData.role || 'Administrator'}</span>
                  </>
                )}

                <div className="ps-completion">
                  <span className="ps-completion__pct">{completionPct}%</span>
                  <span className="ps-completion__label">profile complete</span>
                </div>

                {!isEditMode && (
                  <span className="ps-active-pill">
                    <span className="ps-active-pill__dot" />
                    Active Account
                  </span>
                )}
              </div>

              <div className="ps-hero__actions">
                {isEditMode ? (
                  <button className="ps-btn ps-btn--ghost" onClick={handleCancelEdit} disabled={isLoading}>
                    Cancel
                  </button>
                ) : (
                  <button className="ps-btn ps-btn--dark" disabled={!hasCapability('admin')} onClick={() => setIsEditMode(true)}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                    Edit Profile
                  </button>
                )}
              </div>
            </div>

            {/* Personal Information */}
            <div className="ps-section">
              <div className="ps-section__header">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                </svg>
                <span>Personal Information</span>
              </div>

              {isEditMode ? (
                <div className="ps-form-grid">
                  <div className="ps-field">
                    <label className="ps-label">Phone Number</label>
                    <input className="ps-input" type="tel" name="phone" value={formData.phone || ''} onChange={handleInputChange} placeholder="+91 98765 43210" />
                  </div>
                  <div className="ps-field">
                    <label className="ps-label">Age</label>
                    <input className="ps-input" type="number" name="age" value={formData.age || ''} onChange={handleInputChange} placeholder="Age" min="16" max="120" />
                  </div>
                  <div className="ps-field">
                    <label className="ps-label">Gender</label>
                    <select className="ps-input ps-select" name="gender" value={formData.gender || ''} onChange={handleInputChange}>
                      <option value="">Select gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                  <div className="ps-field ps-field--full">
                    <label className="ps-label">Short Bio</label>
                    <textarea className="ps-input ps-textarea" name="bio" value={formData.bio || ''} onChange={handleInputChange} placeholder="Tell your team a little about yourself…" rows={2} />
                  </div>
                </div>
              ) : (
                <div className="ps-data-grid">
                  <div className="ps-data-cell">
                    <span className="ps-data-label">Email</span>
                    <span className="ps-data-value ps-data-value--clip">{profileData.email}</span>
                  </div>
                  <div className="ps-data-cell">
                    <span className="ps-data-label">Phone</span>
                    <span className="ps-data-value">{profileData.phone || <em className="ps-nil">Not provided</em>}</span>
                  </div>
                  <div className="ps-data-cell">
                    <span className="ps-data-label">Age</span>
                    <span className="ps-data-value">{profileData.age || <em className="ps-nil">—</em>}</span>
                  </div>
                  <div className="ps-data-cell">
                    <span className="ps-data-label">Gender</span>
                    <span className="ps-data-value">{profileData.gender || <em className="ps-nil">—</em>}</span>
                  </div>
                  {profileData.bio && (
                    <div className="ps-data-cell ps-data-cell--full">
                      <span className="ps-data-label">Bio</span>
                      <span className="ps-data-value">{profileData.bio}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Restaurant Details */}
            <div className="ps-section">
              <div className="ps-section__header">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
                </svg>
                <span>Restaurant Details</span>
              </div>

              {isEditMode ? (
                <div className="ps-form-grid">
                  <div className="ps-field ps-field--full">
                    <label className="ps-label">Restaurant Name</label>
                    <input className="ps-input" type="text" name="restaurantName" value={formData.restaurantName || ''} onChange={handleInputChange} placeholder="Restaurant name" />
                  </div>
                  <div className="ps-field ps-field--full">
                    <label className="ps-label">Location / Address</label>
                    <input className="ps-input" type="text" name="location" value={formData.location || ''} onChange={handleInputChange} placeholder="e.g. 12 Main Street, Chennai" />
                  </div>
                  <div className="ps-field">
                    <label className="ps-label">Cuisine Type</label>
                    <input className="ps-input" type="text" name="cuisineType" value={formData.cuisineType || ''} onChange={handleInputChange} placeholder="e.g. Indian, Italian, Multi-cuisine" />
                  </div>
                  <div className="ps-field">
                    <label className="ps-label">Opening Hours</label>
                    <input className="ps-input" type="text" name="openingHours" value={formData.openingHours || ''} onChange={handleInputChange} placeholder="e.g. 11 AM – 11 PM" />
                  </div>
                  <div className="ps-field ps-field--full">
                    <label className="ps-label">Website / Social Link</label>
                    <input className="ps-input" type="url" name="website" value={formData.website || ''} onChange={handleInputChange} placeholder="https://yourrestaurant.com" />
                  </div>
                </div>
              ) : (
                <div className="ps-data-grid">
                  <div className="ps-data-cell">
                    <span className="ps-data-label">Restaurant</span>
                    <span className="ps-data-value">{profileData.restaurantName}</span>
                  </div>
                  <div className="ps-data-cell">
                    <span className="ps-data-label">Location</span>
                    <span className="ps-data-value">{profileData.location || <em className="ps-nil">Not set</em>}</span>
                  </div>
                  <div className="ps-data-cell">
                    <span className="ps-data-label">Cuisine</span>
                    <span className="ps-data-value">{profileData.cuisineType || <em className="ps-nil">Not set</em>}</span>
                  </div>
                  <div className="ps-data-cell">
                    <span className="ps-data-label">Hours</span>
                    <span className="ps-data-value">{profileData.openingHours || <em className="ps-nil">Not set</em>}</span>
                  </div>
                  {profileData.website && (
                    <div className="ps-data-cell ps-data-cell--full">
                      <span className="ps-data-label">Website</span>
                      <a className="ps-data-value ps-link" href={profileData.website} target="_blank" rel="noopener noreferrer">
                        {profileData.website}
                      </a>
                    </div>
                  )}
                  <div className="ps-data-cell ps-data-cell--full">
                    <span className="ps-data-label">{restaurantAlias ? 'Restaurant ID' : 'Legacy Restaurant ID (KDS Pairing)'}</span>
                    {restaurantAlias ? <>
                      <PublicId value={restaurantAlias} label="Restaurant ID" />
                      <IdentifierDetails restaurantId={restaurantId} />
                    </> : <span className="ps-mono">{restaurantId}</span>}
                  </div>
                </div>
              )}
            </div>

            {/* Security */}
            {!isEditMode && (
              <div className="ps-section">
                <div className="ps-section__header">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>Security</span>
                </div>
                <div className="ps-security-row">
                  <div>
                    <p className="ps-security-title">Password</p>
                    <p className="ps-security-sub">Contact your authorized administrator for a password reset.</p>
                  </div>
                  <button className="ps-btn ps-btn--outline" disabled>Controlled reset</button>
                </div>
              </div>
            )}

            {isEditMode && (
              <div className="ps-save-bar">
                <button className="ps-btn ps-btn--save" onClick={handleSave} disabled={isLoading}>
                  {isLoading ? (
                    <><span className="ps-spinner ps-spinner--white" /> Saving…</>
                  ) : (
                    <>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      Save All Changes
                    </>
                  )}
                </button>
              </div>
            )}

          </div>
        ) : (
          <div className="ps-loading">
            <span className="ps-spinner ps-spinner--dark" />
            <span>Loading profile…</span>
          </div>
        )}

        <div className="ps-footer">
          <div className="ps-footer__meta">
            <span className="ps-footer__id">ID: {restaurantAlias || restaurantId}</span>
          </div>
          <button className="ps-logout" disabled={isLoading} onClick={handleLogout}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Sign out
          </button>
        </div>

      </div>
    </>
  );
}
