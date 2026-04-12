import express from 'express';
import { authenticate, checkBanned } from '../utils/auth.js';
import { db } from '../utils/database.js';

const router = express.Router();

// 5 MB limit for base64-encoded image data (~3.75 MB decoded)
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// POST /v1/screenshots - Upload a screenshot
router.post('/', authenticate, checkBanned, (req, res) => {
  const { image, label, content_type } = req.body;

  if (!image || typeof image !== 'string') {
    return res.status(400).json({
      error: {
        code: 'validation_error',
        message: 'image (base64 string) is required'
      }
    });
  }

  // Strip optional data URI prefix (e.g. "data:image/png;base64,...")
  const base64Data = image.replace(/^data:[^;]+;base64,/, '');

  if (base64Data.length > MAX_IMAGE_SIZE) {
    return res.status(413).json({
      error: {
        code: 'payload_too_large',
        message: 'Image exceeds the 5 MB limit'
      }
    });
  }

  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  const resolvedType = allowedTypes.includes(content_type) ? content_type : 'image/png';

  const labelValue = label && typeof label === 'string' ? label.substring(0, 255) : null;

  try {
    const result = db.prepare(
      `INSERT INTO screenshots (user_id, label, image_data, content_type) VALUES (?, ?, ?, ?)`
    ).run(req.userId, labelValue, base64Data, resolvedType);

    console.log(`📸 Screenshot uploaded by ${req.userId} (id=${result.lastInsertRowid})`);

    res.status(201).json({ ok: true, id: result.lastInsertRowid });
  } catch (error) {
    console.error('Screenshot upload error:', error);
    res.status(500).json({
      error: {
        code: 'server_error',
        message: 'Failed to save screenshot'
      }
    });
  }
});

export default router;
