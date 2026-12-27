import React, { useState, useEffect } from 'react';
import { X, Upload, Loader2, FileText, Plus } from 'lucide-react';

const PROPERTY_TYPES = [
  'Residential', 'Commercial', 'Plot', 'Flat', 'Villa',
  'Bungalow', 'Apartment', 'Farm House', 'Office', 'Home'
];

const COMMON_AMENITIES = [
  'Swimming Pool', 'Clubhouse', '24/7 Security', 'Landscaped Garden',
  'Gymnasium', 'Covered Parking', 'Power Backup', 'Lift',
  'Children Play Area', 'CCTV Surveillance', 'Fire Safety System', 'Vastu Compliant'
];

export default function PropertyFormModal({ isOpen, onClose, onSuccess, property, token }) {
  const isEdit = Boolean(property);

  const [form, setForm] = useState({
    name: '',
    type: 'Villa',
    listing_type: 'For Sale',
    price: '',
    city: 'Indore',
    locality: '',
    full_address: '',
    description: '',
    highlightsText: '',
    area: '',
    bedrooms: 0,
    bathrooms: 0,
    furnishing_status: 'Unfurnished',
    amenities: [],
    customAmenity: '',
    map_link: '',
    status: 'Ready to Move',
    featured: false,
    listing_status: 'Published',
    image_url: ''
  });

  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPreview, setThumbnailPreview] = useState('');

  const [existingGallery, setExistingGallery] = useState([]);
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [galleryPreviews, setGalleryPreviews] = useState([]);

  const [existingFloorPlans, setExistingFloorPlans] = useState([]);
  const [floorPlanFiles, setFloorPlanFiles] = useState([]);
  const [floorPlanPreviews, setFloorPlanPreviews] = useState([]);

  const [existingBrochure, setExistingBrochure] = useState('');
  const [brochureFile, setBrochureFile] = useState(null);
  const [removeBrochure, setRemoveBrochure] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (property) {
      setForm({
        name: property.name || '',
        type: property.type || 'Villa',
        listing_type: property.listing_type || 'For Sale',
        price: property.price || '',
        city: property.city || 'Indore',
        locality: property.locality || '',
        full_address: property.full_address || '',
        description: property.description || '',
        highlightsText: Array.isArray(property.highlights) ? property.highlights.join('\n') : '',
        area: property.area || '',
        bedrooms: property.bedrooms ?? 0,
        bathrooms: property.bathrooms ?? 0,
        furnishing_status: property.furnishing_status || 'Unfurnished',
        amenities: Array.isArray(property.amenities) ? property.amenities : [],
        customAmenity: '',
        map_link: property.map_link || '',
        status: property.status || 'Ready to Move',
        featured: Boolean(property.featured),
        listing_status: property.listing_status || 'Published',
        image_url: property.image || ''
      });
      setThumbnailPreview(property.image || '');
      setExistingGallery(Array.isArray(property.gallery_images) ? property.gallery_images : []);
      setExistingFloorPlans(Array.isArray(property.floor_plan_images) ? property.floor_plan_images : []);
      setExistingBrochure(property.brochure_url || '');
    } else {
      setForm({
        name: '',
        type: 'Villa',
        listing_type: 'For Sale',
        price: '',
        city: 'Indore',
        locality: '',
        full_address: '',
        description: '',
        highlightsText: '',
        area: '',
        bedrooms: 0,
        bathrooms: 0,
        furnishing_status: 'Unfurnished',
        amenities: [],
        customAmenity: '',
        map_link: '',
        status: 'Ready to Move',
        featured: false,
        listing_status: 'Published',
        image_url: ''
      });
      setThumbnailPreview('');
      setExistingGallery([]);
      setExistingFloorPlans([]);
      setExistingBrochure('');
    }
    setThumbnailFile(null);
    setGalleryFiles([]);
    setGalleryPreviews([]);
    setFloorPlanFiles([]);
    setFloorPlanPreviews([]);
    setBrochureFile(null);
    setRemoveBrochure(false);
    setError('');
  }, [property, isOpen]);

  if (!isOpen) return null;

  const handleThumbnailChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setThumbnailFile(file);
    setThumbnailPreview(URL.createObjectURL(file));
  };

  const handleGalleryChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setGalleryFiles((prev) => [...prev, ...files]);
    setGalleryPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
  };

  const handleFloorPlanChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setFloorPlanFiles((prev) => [...prev, ...files]);
    setFloorPlanPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
  };

  const toggleAmenity = (item) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter((a) => a !== item)
        : [...prev.amenities, item]
    }));
  };

  const addCustomAmenity = () => {
    const val = form.customAmenity.trim();
    if (!val) return;
    if (!form.amenities.includes(val)) {
      setForm((prev) => ({
        ...prev,
        amenities: [...prev.amenities, val],
        customAmenity: ''
      }));
    } else {
      setForm((prev) => ({ ...prev, customAmenity: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim() || !form.type || !form.price.trim() || !form.city.trim() || !form.area.trim() || !form.description.trim()) {
      setError('Please fill in all required fields: Title, Type, Price, City, Area, and Description.');
      return;
    }

    if (!isEdit && !thumbnailFile && !form.image_url.trim()) {
      setError('Please upload a Property Thumbnail Image or provide an image URL.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('type', form.type);
      fd.append('listing_type', form.listing_type);
      fd.append('price', form.price.trim());
      fd.append('city', form.city.trim());
      fd.append('locality', form.locality.trim());
      fd.append('full_address', form.full_address.trim());
      fd.append('description', form.description.trim());
      fd.append('area', form.area.trim());
      fd.append('bedrooms', String(form.bedrooms || 0));
      fd.append('bathrooms', String(form.bathrooms || 0));
      fd.append('furnishing_status', form.furnishing_status);
      fd.append('map_link', form.map_link.trim());
      fd.append('status', form.status);
      fd.append('featured', String(form.featured));
      fd.append('listing_status', form.listing_status);

      const highlightsArr = form.highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      fd.append('highlights', JSON.stringify(highlightsArr));
      fd.append('amenities', JSON.stringify(form.amenities));

      if (thumbnailFile) {
        fd.append('thumbnail', thumbnailFile);
      } else if (form.image_url.trim()) {
        fd.append('image_url', form.image_url.trim());
      }

      if (isEdit) {
        fd.append('existing_gallery', JSON.stringify(existingGallery));
        fd.append('existing_floor_plans', JSON.stringify(existingFloorPlans));
        if (removeBrochure) {
          fd.append('remove_brochure', 'true');
        }
      }

      galleryFiles.forEach((f) => fd.append('gallery', f));
      floorPlanFiles.forEach((f) => fd.append('floorPlans', f));
      if (brochureFile) {
        fd.append('brochure', brochureFile);
      }

      const url = isEdit ? `/api/admin/properties/${property.id}` : '/api/admin/properties';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: fd
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save property');
        return;
      }

      onSuccess(data.message || (isEdit ? 'Property updated!' : 'Property created!'));
      onClose();
    } catch {
      setError('Network error while saving property.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h2>{isEdit ? `Edit Property: ${property.name}` : 'Add New Property'}</h2>
          <button type="button" className="admin-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="admin-modal-body">
            {error && (
              <div style={{
                padding: '10px 14px',
                borderRadius: 8,
                background: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                marginBottom: 16,
                fontSize: '0.9rem'
              }}>
                {error}
              </div>
            )}

            <div className="admin-form-grid">
              <div className="admin-form-group admin-form-full">
                <label>Property Title *</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g., Krishna Aura Villas"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label>Property Type *</label>
                <select
                  className="admin-select"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="admin-form-group">
                <label>Listing Type *</label>
                <select
                  className="admin-select"
                  value={form.listing_type}
                  onChange={(e) => setForm({ ...form, listing_type: e.target.value })}
                >
                  <option value="For Sale">For Sale</option>
                  <option value="For Rent">For Rent</option>
                </select>
              </div>

              <div className="admin-form-group">
                <label>Price (₹) *</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g., ₹2.85 Cr or ₹85,000 / month"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label>Property Area (sq. ft.) *</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g., 4,200 Sq.Ft."
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label>Location / City *</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g., Indore"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label>Locality</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g., Vijay Nagar / MR-12 Road"
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                />
              </div>

              <div className="admin-form-group admin-form-full">
                <label>Full Address</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Complete street address"
                  value={form.full_address}
                  onChange={(e) => setForm({ ...form, full_address: e.target.value })}
                />
              </div>

              <div className="admin-form-group">
                <label>Bedrooms</label>
                <input
                  type="number"
                  min="0"
                  className="admin-input"
                  value={form.bedrooms}
                  onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
                />
              </div>

              <div className="admin-form-group">
                <label>Bathrooms</label>
                <input
                  type="number"
                  min="0"
                  className="admin-input"
                  value={form.bathrooms}
                  onChange={(e) => setForm({ ...form, bathrooms: e.target.value })}
                />
              </div>

              <div className="admin-form-group">
                <label>Furnishing Status</label>
                <select
                  className="admin-select"
                  value={form.furnishing_status}
                  onChange={(e) => setForm({ ...form, furnishing_status: e.target.value })}
                >
                  <option value="Unfurnished">Unfurnished</option>
                  <option value="Semi-Furnished">Semi-Furnished</option>
                  <option value="Furnished">Furnished</option>
                </select>
              </div>

              <div className="admin-form-group">
                <label>Construction Status</label>
                <select
                  className="admin-select"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="Ready to Move">Ready to Move</option>
                  <option value="Under Construction">Under Construction</option>
                  <option value="New Launch">New Launch</option>
                </select>
              </div>

              <div className="admin-form-group admin-form-full">
                <label>Property Description *</label>
                <textarea
                  rows={4}
                  className="admin-textarea"
                  placeholder="Detailed description of the property..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group admin-form-full">
                <label>Property Highlights (one per line)</label>
                <textarea
                  rows={3}
                  className="admin-textarea"
                  placeholder="Private Swimming Pool&#10;RERA Approved&#10;Double-Height Ceilings"
                  value={form.highlightsText}
                  onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
                />
              </div>

              <div className="admin-form-group admin-form-full">
                <label>Amenities &amp; Facilities</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  {COMMON_AMENITIES.map((item) => {
                    const checked = form.amenities.includes(item);
                    return (
                      <button
                        type="button"
                        key={item}
                        onClick={() => toggleAmenity(item)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 999,
                          fontSize: '0.82rem',
                          border: checked ? '1px solid #0d6e52' : '1px solid #cbd5e1',
                          background: checked ? '#ecfdf5' : '#fff',
                          color: checked ? '#0d6e52' : '#475569',
                          fontWeight: checked ? 600 : 400,
                          cursor: 'pointer'
                        }}
                      >
                        {checked ? '✓ ' : '+ '}{item}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="Add custom amenity..."
                    value={form.customAmenity}
                    onChange={(e) => setForm({ ...form, customAmenity: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomAmenity();
                      }
                    }}
                  />
                  <button type="button" className="admin-btn-secondary" onClick={addCustomAmenity}>
                    <Plus size={16} /> Add
                  </button>
                </div>
              </div>

              <div className="admin-form-group admin-form-full">
                <label>Google Maps Location / Map Link</label>
                <input
                  type="url"
                  className="admin-input"
                  placeholder="https://maps.google.com/..."
                  value={form.map_link}
                  onChange={(e) => setForm({ ...form, map_link: e.target.value })}
                />
              </div>

              {/* Thumbnail */}
              <div className="admin-form-group admin-form-full">
                <label>Property Thumbnail Image *</label>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label className="admin-btn-secondary" style={{ cursor: 'pointer' }}>
                    <Upload size={16} /> Upload Thumbnail
                    <input type="file" accept="image/*" hidden onChange={handleThumbnailChange} />
                  </label>
                  <span style={{ fontSize: '0.82rem', color: '#64748b' }}>or paste URL:</span>
                  <input
                    type="text"
                    className="admin-input"
                    style={{ flex: 1, minWidth: 200 }}
                    placeholder="https://..."
                    value={form.image_url}
                    onChange={(e) => {
                      setForm({ ...form, image_url: e.target.value });
                      if (!thumbnailFile) setThumbnailPreview(e.target.value);
                    }}
                  />
                </div>
                {thumbnailPreview && (
                  <div className="admin-preview-grid">
                    <div className="admin-preview-item">
                      <img src={thumbnailPreview} alt="Thumbnail preview" />
                    </div>
                  </div>
                )}
              </div>

              {/* Gallery Images */}
              <div className="admin-form-group admin-form-full">
                <label>Property Gallery Images (Multiple)</label>
                <label className="admin-btn-secondary" style={{ cursor: 'pointer' }}>
                  <Upload size={16} /> Add Gallery Images
                  <input type="file" accept="image/*" multiple hidden onChange={handleGalleryChange} />
                </label>
                {(existingGallery.length > 0 || galleryPreviews.length > 0) && (
                  <div className="admin-preview-grid">
                    {existingGallery.map((url, idx) => (
                      <div className="admin-preview-item" key={`eg-${idx}`}>
                        <img src={url} alt={`Gallery ${idx}`} />
                        <button
                          type="button"
                          className="admin-preview-remove"
                          onClick={() => setExistingGallery((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    {galleryPreviews.map((url, idx) => (
                      <div className="admin-preview-item" key={`ng-${idx}`}>
                        <img src={url} alt={`New Gallery ${idx}`} />
                        <button
                          type="button"
                          className="admin-preview-remove"
                          onClick={() => {
                            setGalleryPreviews((prev) => prev.filter((_, i) => i !== idx));
                            setGalleryFiles((prev) => prev.filter((_, i) => i !== idx));
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Floor Plans */}
              <div className="admin-form-group admin-form-full">
                <label>Floor Plan Images (Optional)</label>
                <label className="admin-btn-secondary" style={{ cursor: 'pointer' }}>
                  <Upload size={16} /> Add Floor Plans
                  <input type="file" accept="image/*" multiple hidden onChange={handleFloorPlanChange} />
                </label>
                {(existingFloorPlans.length > 0 || floorPlanPreviews.length > 0) && (
                  <div className="admin-preview-grid">
                    {existingFloorPlans.map((url, idx) => (
                      <div className="admin-preview-item" key={`efp-${idx}`}>
                        <img src={url} alt={`Floor Plan ${idx}`} />
                        <button
                          type="button"
                          className="admin-preview-remove"
                          onClick={() => setExistingFloorPlans((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    {floorPlanPreviews.map((url, idx) => (
                      <div className="admin-preview-item" key={`nfp-${idx}`}>
                        <img src={url} alt={`New Floor Plan ${idx}`} />
                        <button
                          type="button"
                          className="admin-preview-remove"
                          onClick={() => {
                            setFloorPlanPreviews((prev) => prev.filter((_, i) => i !== idx));
                            setFloorPlanFiles((prev) => prev.filter((_, i) => i !== idx));
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Brochure PDF */}
              <div className="admin-form-group admin-form-full">
                <label>Brochure PDF (Optional)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <label className="admin-btn-secondary" style={{ cursor: 'pointer' }}>
                    <FileText size={16} /> Upload PDF Brochure
                    <input
                      type="file"
                      accept="application/pdf"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setBrochureFile(file);
                          setRemoveBrochure(false);
                        }
                      }}
                    />
                  </label>
                  {brochureFile && <span style={{ fontSize: '0.85rem', color: '#0d6e52' }}>{brochureFile.name}</span>}
                  {!brochureFile && existingBrochure && !removeBrochure && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <a href={existingBrochure} target="_blank" rel="noreferrer" style={{ fontSize: '0.85rem', color: '#0d6e52' }}>
                        Current Brochure PDF
                      </a>
                      <button
                        type="button"
                        className="admin-btn-danger"
                        style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                        onClick={() => setRemoveBrochure(true)}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Toggles */}
              <div className="admin-form-group">
                <label>Listing Status</label>
                <select
                  className="admin-select"
                  value={form.listing_status}
                  onChange={(e) => setForm({ ...form, listing_status: e.target.value })}
                >
                  <option value="Published">Published (Visible on Website)</option>
                  <option value="Draft">Draft (Hidden from Public)</option>
                </select>
              </div>

              <div className="admin-form-group" style={{ display: 'flex', alignItems: 'center', paddingTop: 22 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    style={{ width: 18, height: 18 }}
                  />
                  <span>Featured Property (Show in Featured Section)</span>
                </label>
              </div>
            </div>
          </div>

          <div className="admin-modal-footer">
            <button type="button" className="admin-btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="admin-btn-primary" disabled={submitting}>
              {submitting ? <Loader2 size={16} className="spin" /> : null}
              {submitting ? 'Saving...' : isEdit ? 'Update Property' : 'Create Property'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
