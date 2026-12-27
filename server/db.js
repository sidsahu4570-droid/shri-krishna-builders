import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, 'data');
const dbPath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(dataDir, 'properties.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const uploadsDir = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const db = new Database(dbPath);

// Enable WAL mode for better concurrency
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT DEFAULT 'Administrator',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS properties (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    listing_type TEXT NOT NULL DEFAULT 'For Sale',
    price TEXT NOT NULL,
    priceNum INTEGER DEFAULT 0,
    city TEXT DEFAULT 'Indore',
    locality TEXT DEFAULT '',
    full_address TEXT DEFAULT '',
    location TEXT NOT NULL,
    tagline TEXT DEFAULT '',
    description TEXT NOT NULL,
    highlights TEXT DEFAULT '[]',
    area TEXT NOT NULL,
    bedrooms INTEGER DEFAULT 0,
    bathrooms INTEGER DEFAULT 0,
    furnishing_status TEXT DEFAULT 'Unfurnished',
    amenities TEXT DEFAULT '[]',
    map_link TEXT DEFAULT '',
    image TEXT NOT NULL,
    gallery_images TEXT DEFAULT '[]',
    floor_plan_images TEXT DEFAULT '[]',
    brochure_url TEXT DEFAULT '',
    featured INTEGER DEFAULT 0,
    listing_status TEXT NOT NULL DEFAULT 'Published',
    status TEXT DEFAULT 'Ready to Move',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    property_id TEXT,
    property_title TEXT DEFAULT '',
    name TEXT NOT NULL,
    email TEXT DEFAULT '',
    phone TEXT NOT NULL,
    message TEXT DEFAULT '',
    type TEXT DEFAULT 'Enquiry',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

export { db, uploadsDir };
