import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Building, Plus, Search, Edit2, Trash2, Eye, LogOut,
  CheckCircle, FileEdit, MessageSquare, ExternalLink, Menu, X, Star, KeyRound
} from 'lucide-react';
import { useProperties } from '../../context/PropertyContext';
import PropertyFormModal from './PropertyFormModal';
import './admin.css';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { refreshProperties } = useProperties();

  const [token] = useState(() => localStorage.getItem('skb_admin_token'));
  const [adminUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('skb_admin_user') || '{}');
    } catch {
      return {};
    }
  });

  const [activeTab, setActiveTab] = useState('properties');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [stats, setStats] = useState({
    totalProperties: 0,
    publishedProperties: 0,
    draftProperties: 0,
    totalEnquiries: 0
  });
  const [properties, setProperties] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwLoading, setPwLoading] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleLogout = useCallback(() => {
    localStorage.removeItem('skb_admin_token');
    localStorage.removeItem('skb_admin_user');
    navigate('/admin/login', { replace: true });
  }, [navigate]);

  const fetchDashboardData = useCallback(async () => {
    if (!token) {
      navigate('/admin/login', { replace: true });
      return;
    }
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [statsRes, propsRes, enqRes] = await Promise.all([
        fetch('/api/admin/stats', { headers }),
        fetch('/api/admin/properties', { headers }),
        fetch('/api/admin/enquiries', { headers })
      ]);

      if (statsRes.status === 401 || propsRes.status === 401) {
        handleLogout();
        return;
      }

      if (statsRes.ok) setStats(await statsRes.json());
      if (propsRes.ok) {
        const pData = await propsRes.json();
        setProperties(pData.properties || []);
      }
      if (enqRes.ok) {
        const eData = await enqRes.json();
        setEnquiries(eData.enquiries || []);
      }
    } catch {
      showToast('Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, navigate, handleLogout]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleToggleStatus = async (prop) => {
    const newStatus = prop.listing_status === 'Published' ? 'Draft' : 'Published';
    try {
      const res = await fetch(`/api/admin/properties/${prop.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ listing_status: newStatus })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update status', 'error');
        return;
      }
      showToast(`Property ${newStatus === 'Published' ? 'published' : 'moved to draft'}`);
      await fetchDashboardData();
      await refreshProperties();
    } catch {
      showToast('Network error updating status', 'error');
    }
  };

  const handleDeleteProperty = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/admin/properties/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to delete property', 'error');
        return;
      }
      showToast('Property deleted successfully');
      setDeleteTarget(null);
      await fetchDashboardData();
      await refreshProperties();
    } catch {
      showToast('Network error deleting property', 'error');
    }
  };

  const handleDeleteEnquiry = async (id) => {
    try {
      const res = await fetch(`/api/admin/enquiries/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        showToast('Enquiry deleted');
        fetchDashboardData();
      }
    } catch {
      showToast('Failed to delete enquiry', 'error');
    }
  };

  const filteredProperties = properties.filter((p) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      p.name?.toLowerCase().includes(q) ||
      p.location?.toLowerCase().includes(q) ||
      p.city?.toLowerCase().includes(q) ||
      p.type?.toLowerCase().includes(q);
    const matchesType = typeFilter === 'All' || p.type === typeFilter;
    const matchesStatus = statusFilter === 'All' || p.listing_status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const uniqueTypes = ['All', ...new Set(properties.map((p) => p.type).filter(Boolean))];

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2>Shri Krishna Admin</h2>
            <span>Property Management</span>
          </div>
          <button
            type="button"
            className="admin-mobile-menu-btn"
            style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="admin-nav">
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'properties' ? 'active' : ''}`}
            onClick={() => { setActiveTab('properties'); setSidebarOpen(false); }}
          >
            <Building size={18} />
            Properties ({stats.totalProperties})
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'enquiries' ? 'active' : ''}`}
            onClick={() => { setActiveTab('enquiries'); setSidebarOpen(false); }}
          >
            <MessageSquare size={18} />
            Enquiries ({stats.totalEnquiries})
          </button>
          <Link to="/" className="admin-nav-item" target="_blank" rel="noreferrer">
            <ExternalLink size={18} />
            View Live Website
          </Link>
        </nav>

        <div className="admin-sidebar-footer">
          <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 10, paddingLeft: 6 }}>
            Signed in as <strong style={{ color: '#fff' }}>{adminUser.name || adminUser.username || 'Admin'}</strong>
          </div>
          <button
            type="button"
            className="admin-nav-item"
            onClick={() => { setPwModalOpen(true); setSidebarOpen(false); }}
            style={{ marginBottom: 4 }}
          >
            <KeyRound size={18} />
            Change Password
          </button>
          <button type="button" className="admin-nav-item" onClick={handleLogout} style={{ color: '#fca5a5' }}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button type="button" className="admin-mobile-menu-btn" onClick={() => setSidebarOpen(true)}>
              <Menu size={20} />
            </button>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>
              {activeTab === 'properties' ? 'Property Listings' : 'Customer Enquiries'}
            </h1>
          </div>

          <button
            type="button"
            className="admin-btn-primary"
            onClick={() => {
              setEditingProperty(null);
              setFormModalOpen(true);
            }}
          >
            <Plus size={18} />
            Add New Property
          </button>
        </header>

        <div className="admin-content">
          {/* Overview Cards */}
          <div className="admin-stats-grid">
            <div className="admin-stat-card">
              <div>
                <div className="admin-stat-label">Total Properties</div>
                <div className="admin-stat-value">{stats.totalProperties}</div>
              </div>
              <div className="admin-stat-icon" style={{ background: '#e0f2fe', color: '#0369a1' }}>
                <Building size={24} />
              </div>
            </div>

            <div className="admin-stat-card">
              <div>
                <div className="admin-stat-label">Published Properties</div>
                <div className="admin-stat-value">{stats.publishedProperties}</div>
              </div>
              <div className="admin-stat-icon" style={{ background: '#dcfce7', color: '#15803d' }}>
                <CheckCircle size={24} />
              </div>
            </div>

            <div className="admin-stat-card">
              <div>
                <div className="admin-stat-label">Draft Properties</div>
                <div className="admin-stat-value">{stats.draftProperties}</div>
              </div>
              <div className="admin-stat-icon" style={{ background: '#fef3c7', color: '#b45309' }}>
                <FileEdit size={24} />
              </div>
            </div>

            <div className="admin-stat-card">
              <div>
                <div className="admin-stat-label">Total Enquiries</div>
                <div className="admin-stat-value">{stats.totalEnquiries}</div>
              </div>
              <div className="admin-stat-icon" style={{ background: '#ede9fe', color: '#6d28d9' }}>
                <MessageSquare size={24} />
              </div>
            </div>
          </div>

          {activeTab === 'properties' ? (
            <>
              {/* Search & Filters */}
              <div className="admin-toolbar">
                <div className="admin-filters">
                  <div className="admin-search-box">
                    <Search size={16} className="admin-search-icon" />
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Search by title, location, type..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <select
                    className="admin-select"
                    style={{ width: 'auto', minWidth: 140 }}
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                  >
                    {uniqueTypes.map((t) => (
                      <option key={t} value={t}>{t === 'All' ? 'All Types' : t}</option>
                    ))}
                  </select>

                  <select
                    className="admin-select"
                    style={{ width: 'auto', minWidth: 140 }}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="All">All Status</option>
                    <option value="Published">Published</option>
                    <option value="Draft">Draft</option>
                  </select>
                </div>
              </div>

              {/* Properties Table */}
              <div className="admin-table-card">
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Property</th>
                        <th>Type</th>
                        <th>Price</th>
                        <th>Location</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
                            Loading properties...
                          </td>
                        </tr>
                      ) : filteredProperties.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
                            No properties found matching your filters.
                          </td>
                        </tr>
                      ) : (
                        filteredProperties.map((prop) => (
                          <tr key={prop.id}>
                            <td>
                              <div className="admin-prop-cell">
                                <img src={prop.image} alt={prop.name} className="admin-prop-thumb" />
                                <div>
                                  <div style={{ fontWeight: 600, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                                    {prop.name}
                                    {prop.featured && (
                                      <span className="admin-badge admin-badge-featured" title="Featured">
                                        <Star size={11} /> Featured
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                    {prop.listing_type || 'For Sale'} • {prop.area}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>{prop.type}</td>
                            <td style={{ fontWeight: 600 }}>{prop.price}</td>
                            <td style={{ color: '#475569' }}>{prop.location}</td>
                            <td>
                              <button
                                type="button"
                                className={`admin-badge ${prop.listing_status === 'Published' ? 'admin-badge-published' : 'admin-badge-draft'}`}
                                onClick={() => handleToggleStatus(prop)}
                                title="Click to toggle Published / Draft"
                              >
                                {prop.listing_status}
                              </button>
                            </td>
                            <td>
                              <div className="admin-actions">
                                {prop.listing_status === 'Published' && (
                                  <Link
                                    to={`/properties/${prop.slug || prop.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="admin-icon-btn"
                                    title="View on Website"
                                  >
                                    <Eye size={16} />
                                  </Link>
                                )}
                                <button
                                  type="button"
                                  className="admin-icon-btn"
                                  title="Edit Property"
                                  onClick={() => {
                                    setEditingProperty(prop);
                                    setFormModalOpen(true);
                                  }}
                                >
                                  <Edit2 size={16} />
                                </button>
                                <button
                                  type="button"
                                  className="admin-icon-btn delete"
                                  title="Delete Property"
                                  onClick={() => setDeleteTarget(prop)}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            /* Enquiries Table */
            <div className="admin-table-card">
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Phone &amp; Email</th>
                      <th>Property</th>
                      <th>Message</th>
                      <th>Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enquiries.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
                          No enquiries yet.
                        </td>
                      </tr>
                    ) : (
                      enquiries.map((enq) => (
                        <tr key={enq.id}>
                          <td style={{ fontWeight: 600 }}>{enq.name}</td>
                          <td>
                            <div>{enq.phone}</div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{enq.email}</div>
                          </td>
                          <td>{enq.property_title || 'General Enquiry'}</td>
                          <td style={{ maxWidth: 280 }}>{enq.message}</td>
                          <td style={{ fontSize: '0.82rem', color: '#64748b' }}>
                            {new Date(enq.created_at).toLocaleDateString()}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="admin-icon-btn delete"
                              onClick={() => handleDeleteEnquiry(enq.id)}
                              title="Delete Enquiry"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Property Modal */}
      <PropertyFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        property={editingProperty}
        token={token}
        onSuccess={async (msg) => {
          showToast(msg);
          await fetchDashboardData();
          await refreshProperties();
        }}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="admin-modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="admin-modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h2>Confirm Delete</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setDeleteTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: 0, color: '#334155', lineHeight: 1.5 }}>
                Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This will permanently remove the listing and its uploaded images.
              </p>
            </div>
            <div className="admin-modal-footer">
              <button type="button" className="admin-btn-secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="admin-btn-danger" onClick={handleDeleteProperty}>
                Delete Property
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {pwModalOpen && (
        <div className="admin-modal-overlay" onClick={() => setPwModalOpen(false)}>
          <div className="admin-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h2>Change Admin Password</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setPwModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (pwForm.newPassword.length < 8) {
                  showToast('New password must be at least 8 characters', 'error');
                  return;
                }
                if (pwForm.newPassword !== pwForm.confirmPassword) {
                  showToast('New passwords do not match', 'error');
                  return;
                }
                setPwLoading(true);
                try {
                  const res = await fetch('/api/admin/change-password', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                      currentPassword: pwForm.currentPassword,
                      newPassword: pwForm.newPassword
                    })
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    showToast(data.error || 'Failed to update password', 'error');
                    return;
                  }
                  showToast('Password updated successfully');
                  setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                  setPwModalOpen(false);
                } catch {
                  showToast('Network error updating password', 'error');
                } finally {
                  setPwLoading(false);
                }
              }}
            >
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label>Current Password</label>
                  <input
                    type="password"
                    className="admin-input"
                    required
                    value={pwForm.currentPassword}
                    onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  />
                </div>
                <div className="admin-form-group">
                  <label>New Password (min 8 chars)</label>
                  <input
                    type="password"
                    className="admin-input"
                    required
                    minLength={8}
                    value={pwForm.newPassword}
                    onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label>Confirm New Password</label>
                  <input
                    type="password"
                    className="admin-input"
                    required
                    minLength={8}
                    value={pwForm.confirmPassword}
                    onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  />
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="admin-btn-secondary" onClick={() => setPwModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn-primary" disabled={pwLoading}>
                  {pwLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className={`admin-toast ${toast.type}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
