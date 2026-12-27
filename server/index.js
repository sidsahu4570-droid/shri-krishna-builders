import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { db, uploadsDir } from './db.js';
import { seedDatabase } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET || 'shri-krishna-builders-super-secret-jwt-key-2026';

// Initialize & seed database
seedDatabase();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded files
app.use('/uploads', express.static(uploadsDir));

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'brochure') {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Brochure must be a PDF file'), false);
    }
  } else {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB max per file
});

const propertyUpload = upload.fields([
  { name: 'thumbnail', maxCount: 1 },
  { name: 'gallery', maxCount: 20 },
  { name: 'floorPlans', maxCount: 10 },
  { name: 'brochure', maxCount: 1 }
]);

// Helpers
function safeJsonParse(str, fallback = []) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

function formatProperty(row) {
  if (!row) return null;
  return {
    ...row,
    featured: Boolean(row.featured),
    highlights: safeJsonParse(row.highlights, []),
    amenities: safeJsonParse(row.amenities, []),
    gallery_images: safeJsonParse(row.gallery_images, []),
    floor_plan_images: safeJsonParse(row.floor_plan_images, [])
  };
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function generateUniqueSlug(title, excludeId = null) {
  const base = slugify(title) || `property-${Date.now()}`;
  let candidate = base;
  let counter = 1;
  while (true) {
    const existing = excludeId
      ? db.prepare('SELECT id FROM properties WHERE slug = ? AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM properties WHERE slug = ?').get(candidate);
    if (!existing) return candidate;
    candidate = `${base}-${counter++}`;
  }
}

function deleteLocalFile(urlPath) {
  if (!urlPath || typeof urlPath !== 'string') return;
  if (!urlPath.startsWith('/uploads/')) return;
  const filename = path.basename(urlPath);
  const fullPath = path.join(uploadsDir, filename);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch (err) {
      console.error('Failed to delete file:', fullPath, err.message);
    }
  }
}

function parsePriceNum(priceStr) {
  if (!priceStr) return 0;
  const str = String(priceStr).replace(/,/g, '').toLowerCase();
  const match = str.match(/([\d.]+)/);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  if (str.includes('cr')) return Math.round(num * 10000000);
  if (str.includes('lakh') || str.includes('lac')) return Math.round(num * 100000);
  return Math.round(num);
}

// Auth Middleware
function authenticateAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const admin = db.prepare('SELECT id, email, username, name FROM admins WHERE id = ?').get(decoded.id);
    if (!admin) {
      return res.status(401).json({ error: 'Unauthorized: Admin not found' });
    }
    req.admin = admin;
    next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
}

// ==================== PUBLIC ROUTES ====================

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/properties', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT * FROM properties
      WHERE listing_status = 'Published'
      ORDER BY featured DESC, created_at DESC
    `).all();
    res.json({ properties: rows.map(formatProperty) });
  } catch (err) {
    console.error('Error fetching properties:', err);
    res.status(500).json({ error: 'Failed to fetch properties' });
  }
});

app.get('/api/properties/:idOrSlug', (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const row = db.prepare(`
      SELECT * FROM properties
      WHERE (id = ? OR slug = ?) AND listing_status = 'Published'
    `).get(idOrSlug, idOrSlug);
    if (!row) {
      return res.status(404).json({ error: 'Property not found' });
    }
    res.json({ property: formatProperty(row) });
  } catch (err) {
    console.error('Error fetching property:', err);
    res.status(500).json({ error: 'Failed to fetch property' });
  }
});

app.post('/api/enquiries', (req, res) => {
  try {
    const { property_id, property_title, name, email, phone, message, type } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone number are required' });
    }
    const info = db.prepare(`
      INSERT INTO enquiries (property_id, property_title, name, email, phone, message, type)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      property_id || null,
      String(property_title || '').trim(),
      String(name).trim(),
      String(email || '').trim(),
      String(phone).trim(),
      String(message || '').trim(),
      String(type || 'Enquiry').trim()
    );
    res.status(201).json({ success: true, id: info.lastInsertRowid, message: 'Enquiry submitted successfully' });
  } catch (err) {
    console.error('Error saving enquiry:', err);
    res.status(500).json({ error: 'Failed to submit enquiry' });
  }
});

// ==================== ADMIN AUTH ROUTES ====================

app.post('/api/admin/login', (req, res) => {
  try {
    const { identifier, email, username, password } = req.body;
    const loginId = String(identifier || email || username || '').trim();
    if (!loginId || !password) {
      return res.status(400).json({ error: 'Email/username and password are required' });
    }
    const admin = db.prepare('SELECT * FROM admins WHERE email = ? OR username = ?').get(loginId, loginId);
    if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jwt.sign(
      { id: admin.id, email: admin.email, username: admin.username },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        username: admin.username,
        name: admin.name
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.get('/api/admin/me', authenticateAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

app.post('/api/admin/change-password', authenticateAdmin, (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long' });
    }
    const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.admin.id);
    if (!admin || !bcrypt.compareSync(currentPassword, admin.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    const newHash = bcrypt.hashSync(newPassword, 10);
    db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(newHash, req.admin.id);
    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

app.get('/api/admin/stats', authenticateAdmin, (req, res) => {
  try {
    const totalProperties = db.prepare('SELECT COUNT(*) as count FROM properties').get().count;
    const publishedProperties = db.prepare("SELECT COUNT(*) as count FROM properties WHERE listing_status = 'Published'").get().count;
    const draftProperties = db.prepare("SELECT COUNT(*) as count FROM properties WHERE listing_status = 'Draft'").get().count;
    const totalEnquiries = db.prepare('SELECT COUNT(*) as count FROM enquiries').get().count;
    res.json({
      totalProperties,
      publishedProperties,
      draftProperties,
      totalEnquiries
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

// ==================== ADMIN PROPERTY ROUTES ====================

app.get('/api/admin/properties', authenticateAdmin, (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM properties ORDER BY updated_at DESC, created_at DESC').all();
    res.json({ properties: rows.map(formatProperty) });
  } catch (err) {
    console.error('Admin fetch properties error:', err);
    res.status(500).json({ error: 'Failed to fetch properties' });
  }
});

app.post('/api/admin/properties', authenticateAdmin, (req, res) => {
  propertyUpload(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed' });
    }
    try {
      const body = req.body;
      const name = String(body.name || '').trim();
      const type = String(body.type || '').trim();
      const listing_type = String(body.listing_type || 'For Sale').trim();
      const price = String(body.price || '').trim();
      const city = String(body.city || 'Indore').trim();
      const locality = String(body.locality || '').trim();
      const full_address = String(body.full_address || '').trim();
      const description = String(body.description || '').trim();
      const area = String(body.area || '').trim();

      if (!name || !type || !price || !city || !description || !area) {
        return res.status(400).json({
          error: 'Property Title, Type, Price, City, Area, and Description are required.'
        });
      }

      const files = req.files || {};
      const thumbnailFile = files.thumbnail?.[0];
      const thumbnailUrl = thumbnailFile
        ? `/uploads/${thumbnailFile.filename}`
        : String(body.image_url || '').trim();

      if (!thumbnailUrl) {
        return res.status(400).json({ error: 'Property Thumbnail Image is required.' });
      }

      const galleryImages = (files.gallery || []).map((f) => `/uploads/${f.filename}`);
      const floorPlanImages = (files.floorPlans || []).map((f) => `/uploads/${f.filename}`);
      const brochureFile = files.brochure?.[0];
      const brochureUrl = brochureFile ? `/uploads/${brochureFile.filename}` : String(body.brochure_url || '').trim();

      const slug = generateUniqueSlug(name);
      const id = slug;
      const location = [locality, city].filter(Boolean).join(', ') || city;
      const priceNum = body.priceNum ? Number(body.priceNum) : parsePriceNum(price);
      const highlights = Array.isArray(body.highlights)
        ? body.highlights
        : safeJsonParse(body.highlights, []);
      const amenities = Array.isArray(body.amenities)
        ? body.amenities
        : safeJsonParse(body.amenities, []);

      const featured = body.featured === 'true' || body.featured === true || body.featured === '1' ? 1 : 0;
      const listing_status = body.listing_status === 'Draft' ? 'Draft' : 'Published';

      db.prepare(`
        INSERT INTO properties (
          id, slug, name, type, listing_type, price, priceNum, city, locality, full_address,
          location, tagline, description, highlights, area, bedrooms, bathrooms, furnishing_status,
          amenities, map_link, image, gallery_images, floor_plan_images, brochure_url,
          featured, listing_status, status
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?
        )
      `).run(
        id,
        slug,
        name,
        type,
        listing_type,
        price,
        priceNum,
        city,
        locality,
        full_address,
        location,
        String(body.tagline || '').trim(),
        description,
        JSON.stringify(highlights),
        area,
        Number(body.bedrooms || 0),
        Number(body.bathrooms || 0),
        String(body.furnishing_status || 'Unfurnished').trim(),
        JSON.stringify(amenities),
        String(body.map_link || '').trim(),
        thumbnailUrl,
        JSON.stringify(galleryImages),
        JSON.stringify(floorPlanImages),
        brochureUrl,
        featured,
        listing_status,
        String(body.status || 'Ready to Move').trim()
      );

      const created = db.prepare('SELECT * FROM properties WHERE id = ?').get(id);
      res.status(201).json({ property: formatProperty(created), message: 'Property created successfully' });
    } catch (error) {
      console.error('Create property error:', error);
      res.status(500).json({ error: 'Failed to create property' });
    }
  });
});

app.put('/api/admin/properties/:id', authenticateAdmin, (req, res) => {
  propertyUpload(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed' });
    }
    try {
      const { id } = req.params;
      const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(id);
      if (!existing) {
        return res.status(404).json({ error: 'Property not found' });
      }

      const body = req.body;
      const files = req.files || {};

      const name = String(body.name || existing.name).trim();
      const type = String(body.type || existing.type).trim();
      const listing_type = String(body.listing_type || existing.listing_type).trim();
      const price = String(body.price || existing.price).trim();
      const city = String(body.city ?? existing.city).trim();
      const locality = String(body.locality ?? existing.locality).trim();
      const full_address = String(body.full_address ?? existing.full_address).trim();
      const description = String(body.description || existing.description).trim();
      const area = String(body.area || existing.area).trim();
      const location = [locality, city].filter(Boolean).join(', ') || existing.location;

      // Thumbnail handling
      let thumbnailUrl = existing.image;
      if (files.thumbnail?.[0]) {
        deleteLocalFile(existing.image);
        thumbnailUrl = `/uploads/${files.thumbnail[0].filename}`;
      } else if (body.image_url) {
        thumbnailUrl = String(body.image_url).trim();
      }

      // Gallery handling: keep retained existing images + append newly uploaded
      const existingGallery = safeJsonParse(existing.gallery_images, []);
      const retainedGallery = body.existing_gallery
        ? safeJsonParse(body.existing_gallery, existingGallery)
        : existingGallery;
      // Delete removed gallery files
      for (const oldImg of existingGallery) {
        if (!retainedGallery.includes(oldImg)) {
          deleteLocalFile(oldImg);
        }
      }
      const newGallery = (files.gallery || []).map((f) => `/uploads/${f.filename}`);
      const galleryImages = [...retainedGallery, ...newGallery];

      // Floor plans handling
      const existingFloorPlans = safeJsonParse(existing.floor_plan_images, []);
      const retainedFloorPlans = body.existing_floor_plans
        ? safeJsonParse(body.existing_floor_plans, existingFloorPlans)
        : existingFloorPlans;
      for (const oldFp of existingFloorPlans) {
        if (!retainedFloorPlans.includes(oldFp)) {
          deleteLocalFile(oldFp);
        }
      }
      const newFloorPlans = (files.floorPlans || []).map((f) => `/uploads/${f.filename}`);
      const floorPlanImages = [...retainedFloorPlans, ...newFloorPlans];

      // Brochure handling
      let brochureUrl = existing.brochure_url;
      if (files.brochure?.[0]) {
        deleteLocalFile(existing.brochure_url);
        brochureUrl = `/uploads/${files.brochure[0].filename}`;
      } else if (body.remove_brochure === 'true') {
        deleteLocalFile(existing.brochure_url);
        brochureUrl = '';
      }

      const highlights = body.highlights !== undefined
        ? (Array.isArray(body.highlights) ? body.highlights : safeJsonParse(body.highlights, []))
        : safeJsonParse(existing.highlights, []);
      const amenities = body.amenities !== undefined
        ? (Array.isArray(body.amenities) ? body.amenities : safeJsonParse(body.amenities, []))
        : safeJsonParse(existing.amenities, []);

      const featured = body.featured !== undefined
        ? (body.featured === 'true' || body.featured === true || body.featured === '1' ? 1 : 0)
        : existing.featured;
      const listing_status = body.listing_status
        ? (body.listing_status === 'Draft' ? 'Draft' : 'Published')
        : existing.listing_status;

      const priceNum = body.priceNum ? Number(body.priceNum) : parsePriceNum(price);

      db.prepare(`
        UPDATE properties SET
          name = ?, type = ?, listing_type = ?, price = ?, priceNum = ?,
          city = ?, locality = ?, full_address = ?, location = ?,
          tagline = ?, description = ?, highlights = ?, area = ?,
          bedrooms = ?, bathrooms = ?, furnishing_status = ?, amenities = ?,
          map_link = ?, image = ?, gallery_images = ?, floor_plan_images = ?,
          brochure_url = ?, featured = ?, listing_status = ?, status = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        name, type, listing_type, price, priceNum,
        city, locality, full_address, location,
        String(body.tagline ?? existing.tagline).trim(),
        description,
        JSON.stringify(highlights),
        area,
        body.bedrooms !== undefined ? Number(body.bedrooms) : existing.bedrooms,
        body.bathrooms !== undefined ? Number(body.bathrooms) : existing.bathrooms,
        String(body.furnishing_status ?? existing.furnishing_status).trim(),
        JSON.stringify(amenities),
        String(body.map_link ?? existing.map_link).trim(),
        thumbnailUrl,
        JSON.stringify(galleryImages),
        JSON.stringify(floorPlanImages),
        brochureUrl,
        featured,
        listing_status,
        String(body.status ?? existing.status).trim(),
        id
      );

      const updated = db.prepare('SELECT * FROM properties WHERE id = ?').get(id);
      res.json({ property: formatProperty(updated), message: 'Property updated successfully' });
    } catch (error) {
      console.error('Update property error:', error);
      res.status(500).json({ error: 'Failed to update property' });
    }
  });
});

app.patch('/api/admin/properties/:id/status', authenticateAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const { listing_status } = req.body;
    if (!['Published', 'Draft'].includes(listing_status)) {
      return res.status(400).json({ error: 'Invalid listing_status' });
    }
    const existing = db.prepare('SELECT id FROM properties WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Property not found' });
    }
    db.prepare('UPDATE properties SET listing_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(listing_status, id);
    const updated = db.prepare('SELECT * FROM properties WHERE id = ?').get(id);
    res.json({ property: formatProperty(updated), message: `Property ${listing_status.toLowerCase()}` });
  } catch (err) {
    console.error('Status toggle error:', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

app.delete('/api/admin/properties/:id', authenticateAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Property not found' });
    }

    // Safely delete associated local uploaded files
    deleteLocalFile(existing.image);
    deleteLocalFile(existing.brochure_url);
    for (const img of safeJsonParse(existing.gallery_images, [])) {
      deleteLocalFile(img);
    }
    for (const fp of safeJsonParse(existing.floor_plan_images, [])) {
      deleteLocalFile(fp);
    }

    db.prepare('DELETE FROM properties WHERE id = ?').run(id);
    res.json({ success: true, message: 'Property deleted successfully' });
  } catch (err) {
    console.error('Delete property error:', err);
    res.status(500).json({ error: 'Failed to delete property' });
  }
});

// ==================== ADMIN ENQUIRY ROUTES ====================

app.get('/api/admin/enquiries', authenticateAdmin, (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM enquiries ORDER BY created_at DESC').all();
    res.json({ enquiries: rows });
  } catch (err) {
    console.error('Fetch enquiries error:', err);
    res.status(500).json({ error: 'Failed to fetch enquiries' });
  }
});

app.delete('/api/admin/enquiries/:id', authenticateAdmin, (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM enquiries WHERE id = ?').run(id);
    res.json({ success: true, message: 'Enquiry deleted' });
  } catch (err) {
    console.error('Delete enquiry error:', err);
    res.status(500).json({ error: 'Failed to delete enquiry' });
  }
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api|\/uploads).*/, (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Shri Krishna Builders API server running on http://localhost:${PORT}`);
});
