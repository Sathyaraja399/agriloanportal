require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

function signAuthToken(payload) {
  const data = { ...payload, exp: Date.now() + TOKEN_TTL_MS };
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64url');
  const signature = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyAuthToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function requireUserAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const payload = verifyAuthToken(token);
  if (!payload || payload.role !== 'user' || !payload.id) {
    return res.status(401).json({ success: false, error: 'Authentication required. Please log in again.' });
  }
  req.authUser = { id: Number(payload.id), role: 'user' };
  next();
}

function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const payload = verifyAuthToken(token);
  if (!payload || payload.role !== 'admin' || !payload.id) {
    return res.status(401).json({ success: false, error: 'Admin authentication required. Please log in again.' });
  }
  req.authAdmin = { id: Number(payload.id), role: 'admin' };
  next();
}

function getOptionalAdminId(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const payload = verifyAuthToken(authHeader.slice(7).trim());
    if (payload && payload.role === 'admin' && payload.id) return Number(payload.id);
  }
  return req.body?.admin_id ? Number(req.body.admin_id) : null;
}

app.use(cors({ origin: '*' }));
app.options('*', cors({ origin: '*' }));
app.use(express.json());

function formatDbError(error) {
  if (!error) return 'Unknown database error.';
  if (error.message) return error.message;
  if (Array.isArray(error.errors) && error.errors.length) {
    return error.errors.map(e => e.message || JSON.stringify(e)).join('; ');
  }
  return String(error);
}

app.get('/api/test-db', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT DATABASE() AS databaseName');
    res.json({ success: true, database: rows[0]?.databaseName || 'unknown' });
  } catch (error) {
    console.error('Database test error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'OK' });
});

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidMobile(value) {
  return /^\d{10}$/.test(value);
}

function getContactFields(contact) {
  if (isValidMobile(contact)) return { mobile: contact, email: null };
  if (isValidEmail(contact)) return { mobile: null, email: contact };
  return null;
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || null;
}

function generateApplicationRefId() {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AGL-${year}-${Date.now().toString().slice(-4)}${rand}`;
}

function emptyToNull(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

function toNumberOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function mapLandOwnership(raw) {
  const text = String(raw || '').toLowerCase();
  if (text.includes('lease') || text.includes('tenant')) return 'Leased';
  if (text.includes('joint')) return 'Joint';
  if (text.includes('ancestral')) return 'Ancestral';
  if (text.includes('own')) return 'Owned';
  return 'Other';
}

function mapLandPurpose(raw) {
  const text = String(raw || '').toLowerCase();
  if (text.includes('purchase')) return 'Purchase';
  if (text.includes('lease')) return 'Lease';
  if (text.includes('redemption')) return 'Redemption';
  if (text.includes('level') || text.includes('fenc') || text.includes('develop')) return 'Development';
  return 'Other';
}

async function safeAuditLog(executor, { actorType = 'system', actorUserId = null, actorAdminId = null, action, entityType = null, entityId = null, description = null, metadata = null, ipAddress = null }) {
  try {
    await executor.query(
      `INSERT INTO audit_logs (actor_type, actor_user_id, actor_admin_id, action, entity_type, entity_id, description, metadata, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [actorType, actorUserId, actorAdminId, action, entityType, entityId !== null ? String(entityId) : null, description, metadata ? JSON.stringify(metadata) : null, ipAddress]
    );
  } catch (err) {
    console.warn('Audit log write skipped:', formatDbError(err));
  }
}

async function safeNotify(executor, { recipientRole, userId = null, adminId = null, loanId = null, title, message, type = 'info' }) {
  try {
    await executor.query(
      `INSERT INTO notifications (recipient_role, user_id, admin_id, loan_id, title, message, type)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [recipientRole, userId, adminId, loanId, title, message, type]
    );
  } catch (err) {
    console.warn('Notification write skipped:', formatDbError(err));
  }
}

app.post('/api/register', async (req, res) => {
  const { name, contact, password } = req.body;
  if (!name || !contact || !password) {
    return res.status(400).json({ success: false, error: 'name, contact, and password are required.' });
  }

  const contactFields = getContactFields(contact);
  if (!contactFields) {
    return res.status(400).json({ success: false, error: 'Please enter a valid 10-digit mobile number or email address.' });
  }

  try {
    const existingQuery = contactFields.mobile
      ? 'SELECT id FROM users WHERE mobile = ?'
      : 'SELECT id FROM users WHERE email = ?';
    const [existingRows] = await db.query(existingQuery, [contact]);
    if (existingRows.length) {
      return res.status(409).json({ success: false, error: contactFields.mobile ? 'Mobile number already registered.' : 'Email already registered.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (name, mobile, email, password) VALUES (?, ?, ?, ?)',
      [name, contactFields.mobile, contactFields.email, hashedPassword]
    );

    const newUserId = result.insertId;
    await safeNotify(db, {
      recipientRole: 'user',
      userId: newUserId,
      title: 'Welcome to Smart Agri Loan Portal',
      message: `Hello ${name}, your account has been created successfully.`,
      type: 'success',
    });
    await safeAuditLog(db, {
      actorType: 'user',
      actorUserId: newUserId,
      action: 'USER_REGISTER',
      entityType: 'users',
      entityId: newUserId,
      description: `Farmer registered: ${name}`,
      metadata: { mobile: contactFields.mobile, email: contactFields.email },
      ipAddress: getClientIp(req),
    });

    const token = signAuthToken({ id: newUserId, role: 'user' });
    res.status(201).json({ success: true, token, user: { id: newUserId, name, mobile: contactFields.mobile, email: contactFields.email } });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.post('/api/login', async (req, res) => {
  const { contact, password } = req.body;
  if (!contact || !password) {
    return res.status(400).json({ success: false, error: 'contact and password are required.' });
  }

  try {
    const [rows] = await db.query('SELECT id, name, mobile, email, password FROM users WHERE mobile = ? OR email = ?', [contact, contact]);
    const user = rows[0];
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid credentials.' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, error: 'Invalid credentials.' });
    }

    await safeAuditLog(db, {
      actorType: 'user',
      actorUserId: user.id,
      action: 'USER_LOGIN',
      entityType: 'users',
      entityId: user.id,
      description: `Farmer logged in: ${user.name}`,
      ipAddress: getClientIp(req),
    });

    const token = signAuthToken({ id: user.id, role: 'user' });
    res.json({ success: true, token, user: { id: user.id, name: user.name, mobile: user.mobile, email: user.email } });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.get('/api/user/:id', async (req, res) => {
  const userId = req.params.id;
  try {
    const [rows] = await db.query('SELECT id, name, mobile, email, created_at FROM users WHERE id = ?', [userId]);
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }
    res.json({ success: true, user });
  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.get('/api/user', async (req, res) => {
  const userId = req.query.id;
  if (!userId) {
    return res.status(400).json({ success: false, error: 'User id query parameter is required.' });
  }
  try {
    const [rows] = await db.query('SELECT id, name, mobile, email, created_at FROM users WHERE id = ?', [userId]);
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }
    res.json({ success: true, user });
  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.put('/api/user/:id', async (req, res) => {
  const userId = req.params.id;
  const { name, mobile, password } = req.body;
  if (!name || !mobile) {
    return res.status(400).json({ success: false, error: 'name and mobile are required.' });
  }

  try {
    const [existingRows] = await db.query('SELECT id FROM users WHERE mobile = ? AND id <> ?', [mobile, userId]);
    if (existingRows.length) {
      return res.status(409).json({ success: false, error: 'Mobile number is already in use by another account.' });
    }

    const updates = [];
    const values = [];
    updates.push('name = ?');
    values.push(name);
    updates.push('mobile = ?');
    values.push(mobile);

    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      updates.push('password = ?');
      values.push(hashedPassword);
    }

    values.push(userId);
    const [result] = await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    const [updatedRows] = await db.query('SELECT id, name, mobile, email FROM users WHERE id = ?', [userId]);
    const updatedUser = updatedRows[0];
    res.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error('Update user profile error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.put('/api/user', async (req, res) => {
  const userId = req.query.id;
  const { name, mobile, password } = req.body;
  if (!userId) {
    return res.status(400).json({ success: false, error: 'User id query parameter is required.' });
  }
  if (!name || !mobile) {
    return res.status(400).json({ success: false, error: 'name and mobile are required.' });
  }

  try {
    const [existingRows] = await db.query('SELECT id FROM users WHERE mobile = ? AND id <> ?', [mobile, userId]);
    if (existingRows.length) {
      return res.status(409).json({ success: false, error: 'Mobile number is already in use by another account.' });
    }

    const updates = [];
    const values = [];
    updates.push('name = ?');
    values.push(name);
    updates.push('mobile = ?');
    values.push(mobile);

    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      updates.push('password = ?');
      values.push(hashedPassword);
    }

    values.push(userId);
    const [result] = await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    const [updatedRows] = await db.query('SELECT id, name, mobile, email FROM users WHERE id = ?', [userId]);
    const updatedUser = updatedRows[0];
    res.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error('Update user profile error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: 'username and password are required.' });
  }

  try {
    const [rows] = await db.query('SELECT id, username, password FROM admins WHERE username = ?', [username]);
    const admin = rows[0];
    if (!admin) {
      return res.status(401).json({ success: false, error: 'Invalid admin credentials.' });
    }

    const isValidPassword = await bcrypt.compare(password, admin.password);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, error: 'Invalid admin credentials.' });
    }

    await safeAuditLog(db, {
      actorType: 'admin',
      actorAdminId: admin.id,
      action: 'ADMIN_LOGIN',
      entityType: 'admins',
      entityId: admin.id,
      description: `Admin logged in: ${admin.username}`,
      ipAddress: getClientIp(req),
    });

    const token = signAuthToken({ id: admin.id, role: 'admin' });
    res.json({ success: true, token, admin: { id: admin.id, username: admin.username } });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.post('/api/apply-loan', async (req, res) => {
  const {
    user_id,
    loan_type,
    loan_flow_type,
    amount,
    purpose,
    farmer_profile,
    agricultural_details,
    financial_details,
    irrigation_details,
    vehicle_details,
    livestock_details,
    land_details,
    documents,
  } = req.body;

  if (!user_id || !loan_type || amount === undefined) {
    return res.status(400).json({ success: false, error: 'user_id, loan_type, and amount are required.' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [userRows] = await connection.query('SELECT id, name FROM users WHERE id = ?', [user_id]);
    if (!userRows.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, error: 'User not found.' });
    }
    const userName = userRows[0].name;

    const applicationRefId = generateApplicationRefId();
    const [result] = await connection.query(
      'INSERT INTO loans (application_ref_id, user_id, loan_type, amount, purpose, status) VALUES (?, ?, ?, ?, ?, ?)',
      [applicationRefId, user_id, loan_type, amount, emptyToNull(purpose), 'Pending']
    );
    const loanId = result.insertId;

    // 1. farmer_profiles (upsert by user_id)
    if (farmer_profile && typeof farmer_profile === 'object') {
      const dob = emptyToNull(farmer_profile.date_of_birth);
      const genderRaw = emptyToNull(farmer_profile.gender);
      const gender = ['Male', 'Female', 'Other'].includes(genderRaw) ? genderRaw : null;
      const aadhaar = emptyToNull(farmer_profile.aadhaar_number);
      const pan = emptyToNull(farmer_profile.pan_number);
      await connection.query(
        `INSERT INTO farmer_profiles
          (user_id, date_of_birth, gender, father_or_spouse_name, aadhaar_number, pan_number,
           address_line1, address_line2, village_or_city, taluk_or_block, district, state, pincode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           date_of_birth = COALESCE(VALUES(date_of_birth), date_of_birth),
           gender = COALESCE(VALUES(gender), gender),
           father_or_spouse_name = COALESCE(VALUES(father_or_spouse_name), father_or_spouse_name),
           aadhaar_number = COALESCE(VALUES(aadhaar_number), aadhaar_number),
           pan_number = COALESCE(VALUES(pan_number), pan_number),
           address_line1 = COALESCE(VALUES(address_line1), address_line1),
           address_line2 = COALESCE(VALUES(address_line2), address_line2),
           village_or_city = COALESCE(VALUES(village_or_city), village_or_city),
           taluk_or_block = COALESCE(VALUES(taluk_or_block), taluk_or_block),
           district = COALESCE(VALUES(district), district),
           state = COALESCE(VALUES(state), state),
           pincode = COALESCE(VALUES(pincode), pincode)`,
        [
          user_id,
          dob,
          gender,
          emptyToNull(farmer_profile.father_or_spouse_name),
          aadhaar,
          pan,
          emptyToNull(farmer_profile.address_line1),
          emptyToNull(farmer_profile.address_line2),
          emptyToNull(farmer_profile.village_or_city),
          emptyToNull(farmer_profile.taluk_or_block),
          emptyToNull(farmer_profile.district),
          emptyToNull(farmer_profile.state),
          emptyToNull(farmer_profile.pincode),
        ]
      );
    }

    // 2. agricultural_details
    if (agricultural_details && typeof agricultural_details === 'object') {
      const landArea = toNumberOrNull(agricultural_details.land_area) ?? 0;
      await connection.query(
        `INSERT INTO agricultural_details
          (user_id, loan_id, land_ownership, land_area, area_unit, survey_number, soil_type,
           irrigation_source, primary_crop, secondary_crop, farm_location)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          user_id,
          loanId,
          mapLandOwnership(agricultural_details.land_ownership),
          landArea,
          emptyToNull(agricultural_details.area_unit) || 'Acres',
          emptyToNull(agricultural_details.survey_number),
          emptyToNull(agricultural_details.soil_type),
          emptyToNull(agricultural_details.irrigation_source),
          emptyToNull(agricultural_details.primary_crop),
          emptyToNull(agricultural_details.secondary_crop),
          emptyToNull(agricultural_details.farm_location),
        ]
      );
    }

    // 3. financial_details (upsert by user_id)
    if (financial_details && typeof financial_details === 'object') {
      const annualIncome = toNumberOrNull(financial_details.annual_income) ?? 0;
      const existingBalance = toNumberOrNull(financial_details.existing_loan_balance) ?? 0;
      const hasExisting = existingBalance > 0 ? 1 : 0;
      await connection.query(
        `INSERT INTO financial_details
          (user_id, annual_income, income_source, has_existing_loans, existing_loans_count,
           existing_loan_balance, bank_name, bank_branch, account_holder_name, account_number, ifsc_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           annual_income = VALUES(annual_income),
           income_source = COALESCE(VALUES(income_source), income_source),
           has_existing_loans = VALUES(has_existing_loans),
           existing_loans_count = VALUES(existing_loans_count),
           existing_loan_balance = VALUES(existing_loan_balance),
           bank_name = COALESCE(VALUES(bank_name), bank_name),
           bank_branch = COALESCE(VALUES(bank_branch), bank_branch),
           account_holder_name = COALESCE(VALUES(account_holder_name), account_holder_name),
           account_number = COALESCE(VALUES(account_number), account_number),
           ifsc_code = COALESCE(VALUES(ifsc_code), ifsc_code)`,
        [
          user_id,
          annualIncome,
          emptyToNull(financial_details.income_source),
          hasExisting,
          hasExisting,
          existingBalance,
          emptyToNull(financial_details.bank_name),
          emptyToNull(financial_details.bank_branch),
          emptyToNull(financial_details.account_holder_name) || userName,
          emptyToNull(financial_details.account_number),
          emptyToNull(financial_details.ifsc_code),
        ]
      );
    }

    // 4. Loan-type-specific table
    const flowKey = String(loan_flow_type || loan_type || '').toLowerCase();
    if (flowKey.includes('irrigation') && irrigation_details && typeof irrigation_details === 'object') {
      await connection.query(
        `INSERT INTO irrigation_loan_details
          (loan_id, irrigation_system, supplier_name, quotation_amount)
         VALUES (?, ?, ?, ?)`,
        [
          loanId,
          emptyToNull(irrigation_details.irrigation_system) || 'Irrigation Setup',
          emptyToNull(irrigation_details.supplier_name),
          toNumberOrNull(irrigation_details.quotation_amount),
        ]
      );
    } else if ((flowKey.includes('vehicle') || flowKey.includes('machinery')) && vehicle_details && typeof vehicle_details === 'object') {
      await connection.query(
        `INSERT INTO vehicle_loan_details
          (loan_id, vehicle_type, brand, dealer_name, vehicle_price, down_payment)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          loanId,
          emptyToNull(vehicle_details.vehicle_type) || 'Agricultural Vehicle',
          emptyToNull(vehicle_details.brand) || 'Unknown',
          emptyToNull(vehicle_details.dealer_name),
          toNumberOrNull(vehicle_details.vehicle_price) ?? toNumberOrNull(amount) ?? 0,
          toNumberOrNull(vehicle_details.down_payment) ?? 0,
        ]
      );
    } else if ((flowKey.includes('animal') || flowKey.includes('livestock')) && livestock_details && typeof livestock_details === 'object') {
      await connection.query(
        `INSERT INTO livestock_loan_details
          (loan_id, animal_category, breed, quantity, purpose, cost_per_unit, shed_expense, total_estimated_cost)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          loanId,
          emptyToNull(livestock_details.animal_category) || 'Livestock',
          emptyToNull(livestock_details.breed),
          Math.max(1, parseInt(livestock_details.quantity, 10) || 1),
          emptyToNull(livestock_details.purpose),
          toNumberOrNull(livestock_details.cost_per_unit),
          toNumberOrNull(livestock_details.shed_expense) ?? 0,
          toNumberOrNull(livestock_details.total_estimated_cost) ?? toNumberOrNull(amount),
        ]
      );
    } else if (flowKey.includes('land') && land_details && typeof land_details === 'object') {
      await connection.query(
        `INSERT INTO land_loan_details
          (loan_id, land_purpose, land_area, survey_number, land_location, land_value)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          loanId,
          mapLandPurpose(land_details.land_purpose),
          toNumberOrNull(land_details.land_area) ?? 0,
          emptyToNull(land_details.survey_number),
          emptyToNull(land_details.land_location),
          toNumberOrNull(land_details.land_value) ?? toNumberOrNull(amount) ?? 0,
        ]
      );
    }

    // 5. loan_documents (record uploaded document metadata)
    if (Array.isArray(documents) && documents.length > 0) {
      for (const doc of documents) {
        if (!doc || !doc.original_file_name) continue;
        const safeName = String(doc.original_file_name).replace(/[^a-zA-Z0-9._-]/g, '_');
        const storageKey = `loans/${loanId}/${Date.now()}_${safeName}`;
        await connection.query(
          `INSERT INTO loan_documents
            (loan_id, user_id, document_type, original_file_name, storage_key, storage_provider, mime_type, file_size_bytes)
           VALUES (?, ?, ?, ?, ?, 'local', ?, ?)`,
          [
            loanId,
            user_id,
            emptyToNull(doc.document_type) || 'Other Document',
            String(doc.original_file_name).slice(0, 255),
            storageKey,
            emptyToNull(doc.mime_type),
            toNumberOrNull(doc.file_size_bytes),
          ]
        );
      }
    }

    // 6. loan_status_history
    await connection.query(
      `INSERT INTO loan_status_history (loan_id, old_status, new_status, changed_by_admin_id, remarks)
       VALUES (?, NULL, 'Pending', NULL, 'Loan application submitted by farmer')`,
      [loanId]
    );

    // 7. notifications (farmer + default admin)
    await safeNotify(connection, {
      recipientRole: 'user',
      userId: user_id,
      loanId,
      title: 'Loan Application Submitted',
      message: `Your ${loan_type} application (${applicationRefId}) for ₹${Number(amount).toLocaleString('en-IN')} is pending verification.`,
      type: 'info',
    });
    const [adminRows] = await connection.query('SELECT id FROM admins ORDER BY id ASC LIMIT 1');
    if (adminRows.length) {
      await safeNotify(connection, {
        recipientRole: 'admin',
        adminId: adminRows[0].id,
        loanId,
        title: 'New Loan Application',
        message: `${userName} submitted a ${loan_type} (${applicationRefId}) for ₹${Number(amount).toLocaleString('en-IN')}.`,
        type: 'info',
      });
    }

    // 8. audit_logs
    await safeAuditLog(connection, {
      actorType: 'user',
      actorUserId: user_id,
      action: 'LOAN_APPLIED',
      entityType: 'loans',
      entityId: loanId,
      description: `Loan application ${applicationRefId} submitted (${loan_type}, ₹${amount})`,
      metadata: { application_ref_id: applicationRefId, loan_type, amount },
      ipAddress: getClientIp(req),
    });

    await connection.commit();
    res.status(201).json({
      success: true,
      loan: { id: loanId, application_ref_id: applicationRefId, user_id, loan_type, amount, status: 'Pending' },
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Apply loan error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  } finally {
    if (connection) connection.release();
  }
});

app.get('/api/my-loans', requireUserAuth, async (req, res) => {
  const authUserId = req.authUser.id;
  const requestedUserId = req.query.user_id !== undefined ? Number(req.query.user_id) : authUserId;

  if (Number.isNaN(requestedUserId) || requestedUserId !== authUserId) {
    await safeAuditLog(db, {
      actorType: 'user',
      actorUserId: authUserId,
      action: 'UNAUTHORIZED_LOAN_LIST_ACCESS',
      entityType: 'users',
      entityId: req.query.user_id,
      description: `Farmer #${authUserId} attempted to view loans belonging to user #${req.query.user_id}`,
      ipAddress: getClientIp(req),
    });
    return res.status(403).json({ success: false, error: 'Access denied. You can only view your own loan applications.' });
  }

  try {
    const [rows] = await db.query(
      `SELECT
         l.id,
         l.application_ref_id,
         l.user_id,
         l.loan_type,
         l.amount,
         l.purpose,
         l.status,
         l.disbursed_at,
         l.created_at,
         l.updated_at,
         (
           SELECT h.remarks
           FROM loan_status_history h
           WHERE h.loan_id = l.id AND h.remarks IS NOT NULL AND h.remarks <> ''
           ORDER BY h.changed_at DESC, h.id DESC
           LIMIT 1
         ) AS latest_remarks,
         (
           SELECT h.remarks
           FROM loan_status_history h
           WHERE h.loan_id = l.id AND h.changed_by_admin_id IS NOT NULL AND h.remarks IS NOT NULL AND h.remarks <> ''
           ORDER BY h.changed_at DESC, h.id DESC
           LIMIT 1
         ) AS admin_remarks
       FROM loans l
       WHERE l.user_id = ?
       ORDER BY l.created_at DESC`,
      [authUserId]
    );

    await safeAuditLog(db, {
      actorType: 'user',
      actorUserId: authUserId,
      action: 'FARMER_VIEWED_DASHBOARD',
      entityType: 'loans',
      entityId: null,
      description: `Farmer #${authUserId} viewed their loan dashboard (${rows.length} application(s))`,
      ipAddress: getClientIp(req),
    });

    res.json({ success: true, loans: rows });
  } catch (error) {
    console.error('My loans error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.get('/api/my-loans/:loanId', requireUserAuth, async (req, res) => {
  const authUserId = req.authUser.id;
  const loanId = Number(req.params.loanId);
  if (!loanId || Number.isNaN(loanId)) {
    return res.status(400).json({ success: false, error: 'Invalid loan ID.' });
  }

  try {
    const [loanRows] = await db.query(
      `SELECT id, application_ref_id, user_id, loan_type, amount, interest_rate, tenure_months, purpose, status, disbursed_at, created_at, updated_at
       FROM loans WHERE id = ?`,
      [loanId]
    );
    if (!loanRows.length) {
      return res.status(404).json({ success: false, error: 'Loan application not found.' });
    }
    const loan = loanRows[0];

    if (Number(loan.user_id) !== authUserId) {
      await safeAuditLog(db, {
        actorType: 'user',
        actorUserId: authUserId,
        action: 'UNAUTHORIZED_LOAN_ACCESS',
        entityType: 'loans',
        entityId: loanId,
        description: `Farmer #${authUserId} blocked from viewing loan #${loanId} owned by user #${loan.user_id}`,
        ipAddress: getClientIp(req),
      });
      return res.status(403).json({ success: false, error: 'Access denied. You cannot view another farmer\'s loan application.' });
    }

    const [profileRows] = await db.query(
      `SELECT date_of_birth, gender, father_or_spouse_name, aadhaar_number, pan_number,
              address_line1, address_line2, village_or_city, taluk_or_block, district, state, pincode
       FROM farmer_profiles WHERE user_id = ?`,
      [authUserId]
    );
    const [agriRows] = await db.query(
      `SELECT land_ownership, land_area, area_unit, survey_number, soil_type, irrigation_source, primary_crop, secondary_crop, farm_location
       FROM agricultural_details WHERE loan_id = ? ORDER BY id DESC LIMIT 1`,
      [loanId]
    );
    const [finRows] = await db.query(
      `SELECT annual_income, income_source, has_existing_loans, existing_loans_count, existing_loan_balance,
              monthly_emi_obligation, bank_name, bank_branch, account_holder_name, account_number, ifsc_code
       FROM financial_details WHERE user_id = ?`,
      [authUserId]
    );

    const [irrigationRows] = await db.query('SELECT * FROM irrigation_loan_details WHERE loan_id = ?', [loanId]);
    const [vehicleRows] = await db.query('SELECT * FROM vehicle_loan_details WHERE loan_id = ?', [loanId]);
    const [livestockRows] = await db.query('SELECT * FROM livestock_loan_details WHERE loan_id = ?', [loanId]);
    const [landRows] = await db.query('SELECT * FROM land_loan_details WHERE loan_id = ?', [loanId]);

    let specificType = null;
    let specificDetails = null;
    if (irrigationRows.length) { specificType = 'Irrigation Details'; specificDetails = irrigationRows[0]; }
    else if (vehicleRows.length) { specificType = 'Vehicle / Machinery Details'; specificDetails = vehicleRows[0]; }
    else if (livestockRows.length) { specificType = 'Livestock Details'; specificDetails = livestockRows[0]; }
    else if (landRows.length) { specificType = 'Land Loan Details'; specificDetails = landRows[0]; }

    const [docRows] = await db.query(
      `SELECT id, document_type, original_file_name, storage_key, mime_type, file_size_bytes, verification_status, rejection_reason, uploaded_at
       FROM loan_documents WHERE loan_id = ? ORDER BY uploaded_at DESC`,
      [loanId]
    );

    const [historyRows] = await db.query(
      `SELECT h.id, h.old_status, h.new_status, h.remarks, h.changed_at, a.username AS admin_username
       FROM loan_status_history h
       LEFT JOIN admins a ON a.id = h.changed_by_admin_id
       WHERE h.loan_id = ?
       ORDER BY h.changed_at DESC, h.id DESC`,
      [loanId]
    );

    await safeAuditLog(db, {
      actorType: 'user',
      actorUserId: authUserId,
      action: 'FARMER_VIEWED_LOAN_DETAILS',
      entityType: 'loans',
      entityId: loanId,
      description: `Farmer #${authUserId} viewed full details for loan ${loan.application_ref_id || '#' + loanId}`,
      ipAddress: getClientIp(req),
    });

    res.json({
      success: true,
      application: {
        loan,
        farmer_profile: profileRows[0] || null,
        agricultural_details: agriRows[0] || null,
        financial_details: finRows[0] || null,
        specific_type: specificType,
        specific_details: specificDetails,
        documents: docRows,
        status_history: historyRows,
      },
    });
  } catch (error) {
    console.error('Get loan details error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.get('/api/my-audit-logs', requireUserAuth, async (req, res) => {
  const authUserId = req.authUser.id;
  try {
    const [rows] = await db.query(
      `SELECT id, actor_type, action, entity_type, entity_id, description, created_at
       FROM audit_logs
       WHERE actor_user_id = ? OR (entity_type = 'users' AND entity_id = ?)
       ORDER BY created_at DESC, id DESC
       LIMIT 50`,
      [authUserId, String(authUserId)]
    );
    res.json({ success: true, logs: rows });
  } catch (error) {
    console.error('My audit logs error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.get('/api/admin/farmers', requireAdminAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
         u.id,
         u.name,
         u.mobile,
         u.email,
         u.created_at,
         fp.district,
         fp.state,
         fp.village_or_city,
         fd.annual_income,
         COUNT(l.id) AS total_loans,
         COALESCE(SUM(l.amount), 0) AS total_requested_amount
       FROM users u
       LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
       LEFT JOIN financial_details fd ON fd.user_id = u.id
       LEFT JOIN loans l ON l.user_id = u.id
       GROUP BY u.id, u.name, u.mobile, u.email, u.created_at, fp.district, fp.state, fp.village_or_city, fd.annual_income
       ORDER BY u.created_at DESC`
    );

    await safeAuditLog(db, {
      actorType: 'admin',
      actorAdminId: req.authAdmin.id,
      action: 'ADMIN_VIEWED_FARMERS',
      entityType: 'users',
      entityId: null,
      description: `Admin #${req.authAdmin.id} viewed all farmers list (${rows.length} farmer(s))`,
      ipAddress: getClientIp(req),
    });

    res.json({ success: true, farmers: rows });
  } catch (error) {
    console.error('Admin farmers error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.get('/api/admin/loans', requireAdminAuth, async (req, res) => {
  try {
    const allowedStatuses = ['Pending', 'Approved', 'Active', 'Rejected'];
    const status = req.query.status;
    let sql = `SELECT l.id, l.application_ref_id, l.user_id, u.name AS user_name, u.mobile AS user_mobile, u.email,
                      l.loan_type, l.amount, l.status, l.disbursed_at, l.created_at, l.updated_at,
                      (
                        SELECT h.remarks
                        FROM loan_status_history h
                        WHERE h.loan_id = l.id AND h.changed_by_admin_id IS NOT NULL AND h.remarks IS NOT NULL AND h.remarks <> ''
                        ORDER BY h.changed_at DESC, h.id DESC
                        LIMIT 1
                      ) AS admin_remarks
               FROM loans l
               JOIN users u ON u.id = l.user_id`;
    const params = [];

    if (status) {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ success: false, error: `Invalid status filter: ${status}` });
      }
      sql += ' WHERE l.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY l.created_at DESC';

    const [rows] = await db.query(sql, params);
    res.json({ success: true, loans: rows });
  } catch (error) {
    console.error('Admin loans error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.get('/api/admin/loans/:loanId', requireAdminAuth, async (req, res) => {
  const loanId = Number(req.params.loanId);
  if (!loanId || Number.isNaN(loanId)) {
    return res.status(400).json({ success: false, error: 'Invalid loan ID.' });
  }

  try {
    const [loanRows] = await db.query(
      `SELECT l.id, l.application_ref_id, l.user_id, l.loan_type, l.amount, l.interest_rate,
              l.tenure_months, l.purpose, l.status, l.disbursed_at, l.created_at, l.updated_at,
              u.name AS farmer_name, u.mobile AS farmer_mobile, u.email AS farmer_email, u.created_at AS farmer_registered_at
       FROM loans l
       JOIN users u ON u.id = l.user_id
       WHERE l.id = ?`,
      [loanId]
    );
    if (!loanRows.length) {
      return res.status(404).json({ success: false, error: 'Loan application not found.' });
    }
    const loan = loanRows[0];

    const [profileRows] = await db.query(
      `SELECT date_of_birth, gender, father_or_spouse_name, aadhaar_number, pan_number,
              address_line1, address_line2, village_or_city, taluk_or_block, district, state, pincode
       FROM farmer_profiles WHERE user_id = ?`,
      [loan.user_id]
    );
    const [agriRows] = await db.query(
      `SELECT land_ownership, land_area, area_unit, survey_number, soil_type, irrigation_source, primary_crop, secondary_crop, farm_location
       FROM agricultural_details WHERE loan_id = ? ORDER BY id DESC LIMIT 1`,
      [loanId]
    );
    const [finRows] = await db.query(
      `SELECT annual_income, income_source, has_existing_loans, existing_loans_count, existing_loan_balance,
              monthly_emi_obligation, bank_name, bank_branch, account_holder_name, account_number, ifsc_code
       FROM financial_details WHERE user_id = ?`,
      [loan.user_id]
    );

    const [irrigationRows] = await db.query('SELECT * FROM irrigation_loan_details WHERE loan_id = ?', [loanId]);
    const [vehicleRows] = await db.query('SELECT * FROM vehicle_loan_details WHERE loan_id = ?', [loanId]);
    const [livestockRows] = await db.query('SELECT * FROM livestock_loan_details WHERE loan_id = ?', [loanId]);
    const [landRows] = await db.query('SELECT * FROM land_loan_details WHERE loan_id = ?', [loanId]);

    let specificType = null;
    let specificDetails = null;
    if (irrigationRows.length) { specificType = 'Irrigation Details'; specificDetails = irrigationRows[0]; }
    else if (vehicleRows.length) { specificType = 'Vehicle / Machinery Details'; specificDetails = vehicleRows[0]; }
    else if (livestockRows.length) { specificType = 'Livestock Details'; specificDetails = livestockRows[0]; }
    else if (landRows.length) { specificType = 'Land Loan Details'; specificDetails = landRows[0]; }

    const [docRows] = await db.query(
      `SELECT d.id, d.document_type, d.original_file_name, d.storage_key, d.storage_provider,
              d.mime_type, d.file_size_bytes, d.verification_status, d.verified_at, d.rejection_reason, d.uploaded_at,
              a.username AS verified_by_admin
       FROM loan_documents d
       LEFT JOIN admins a ON a.id = d.verified_by_admin_id
       WHERE d.loan_id = ?
       ORDER BY d.uploaded_at DESC`,
      [loanId]
    );

    const [historyRows] = await db.query(
      `SELECT h.id, h.old_status, h.new_status, h.remarks, h.changed_at, a.username AS admin_username
       FROM loan_status_history h
       LEFT JOIN admins a ON a.id = h.changed_by_admin_id
       WHERE h.loan_id = ?
       ORDER BY h.changed_at DESC, h.id DESC`,
      [loanId]
    );

    await safeAuditLog(db, {
      actorType: 'admin',
      actorAdminId: req.authAdmin.id,
      action: 'ADMIN_VIEWED_LOAN_DETAILS',
      entityType: 'loans',
      entityId: loanId,
      description: `Admin #${req.authAdmin.id} viewed full applicant details for loan ${loan.application_ref_id || '#' + loanId}`,
      ipAddress: getClientIp(req),
    });

    res.json({
      success: true,
      application: {
        loan,
        farmer_profile: profileRows[0] || null,
        agricultural_details: agriRows[0] || null,
        financial_details: finRows[0] || null,
        specific_type: specificType,
        specific_details: specificDetails,
        documents: docRows,
        status_history: historyRows,
      },
    });
  } catch (error) {
    console.error('Admin loan details error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.put('/api/admin/documents/:docId/verify', requireAdminAuth, async (req, res) => {
  const docId = Number(req.params.docId);
  const { verification_status, rejection_reason } = req.body;
  const allowed = ['Pending', 'Verified', 'Rejected'];
  if (!docId || Number.isNaN(docId) || !allowed.includes(verification_status)) {
    return res.status(400).json({ success: false, error: `Valid docId and verification_status (${allowed.join(', ')}) are required.` });
  }

  try {
    const [result] = await db.query(
      `UPDATE loan_documents
       SET verification_status = ?, verified_by_admin_id = ?, verified_at = NOW(), rejection_reason = ?
       WHERE id = ?`,
      [verification_status, req.authAdmin.id, emptyToNull(rejection_reason), docId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }

    await safeAuditLog(db, {
      actorType: 'admin',
      actorAdminId: req.authAdmin.id,
      action: 'ADMIN_VERIFIED_DOCUMENT',
      entityType: 'loan_documents',
      entityId: docId,
      description: `Admin #${req.authAdmin.id} marked document #${docId} as ${verification_status}`,
      metadata: { verification_status, rejection_reason: emptyToNull(rejection_reason) },
      ipAddress: getClientIp(req),
    });

    res.json({ success: true, doc_id: docId, verification_status });
  } catch (error) {
    console.error('Document verification error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.put('/api/admin/update-status', async (req, res) => {
  const { loan_id, status } = req.body;
  const allowed = ['Pending', 'Approved', 'Rejected', 'Active'];
  if (!loan_id || !status) {
    return res.status(400).json({ success: false, error: 'loan_id and status are required.' });
  }
  if (!allowed.includes(status)) {
    return res.status(400).json({ success: false, error: `status must be one of: ${allowed.join(', ')}` });
  }

  const adminId = getOptionalAdminId(req);

  try {
    const [existingRows] = await db.query('SELECT id, user_id, loan_type, application_ref_id, status FROM loans WHERE id = ?', [loan_id]);
    if (!existingRows.length) {
      return res.status(404).json({ success: false, error: 'Loan not found.' });
    }
    const existingLoan = existingRows[0];

    await db.query(
      `UPDATE loans
       SET status = ?, disbursed_at = CASE WHEN ? = 'Active' THEN NOW() ELSE NULL END
       WHERE id = ?`,
      [status, status, loan_id]
    );

    await db.query(
      `INSERT INTO loan_status_history (loan_id, old_status, new_status, changed_by_admin_id, remarks)
       VALUES (?, ?, ?, ?, ?)`,
      [loan_id, existingLoan.status, status, adminId, emptyToNull(req.body.remarks) || `Status changed from ${existingLoan.status} to ${status}`]
    );

    const refLabel = existingLoan.application_ref_id || `#${loan_id}`;
    const adminRemark = emptyToNull(req.body.remarks);
    const statusChanged = existingLoan.status !== status;
    const notifTitle = !statusChanged && adminRemark
      ? `New Admin Remark on ${refLabel}`
      : `Loan Status Updated: ${status}`;
    const notifMessage = !statusChanged && adminRemark
      ? `Admin added a remark on your ${existingLoan.loan_type} (${refLabel}): ${adminRemark}`
      : `Your ${existingLoan.loan_type} application (${refLabel}) is now ${status}.${adminRemark ? ' Remarks: ' + adminRemark : ''}`;

    await safeNotify(db, {
      recipientRole: 'user',
      userId: existingLoan.user_id,
      loanId: loan_id,
      title: notifTitle,
      message: notifMessage,
      type: !statusChanged && adminRemark ? 'info' : (status === 'Rejected' ? 'error' : (status === 'Active' || status === 'Approved' ? 'success' : 'info')),
    });

    await safeAuditLog(db, {
      actorType: 'admin',
      actorAdminId: adminId,
      action: 'LOAN_STATUS_UPDATED',
      entityType: 'loans',
      entityId: loan_id,
      description: `Loan ${refLabel} status changed: ${existingLoan.status} -> ${status}`,
      metadata: { old_status: existingLoan.status, new_status: status, remarks: adminRemark },
      ipAddress: getClientIp(req),
    });

    res.json({ success: true, loan_id, status });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

// --- Farmer Notifications ---
app.get('/api/notifications', requireUserAuth, async (req, res) => {
  const userId = req.authUser.id;
  try {
    const [notifications] = await db.query(
      `SELECT n.id, n.loan_id, l.application_ref_id, n.title, n.message, n.type, n.is_read, n.read_at, n.created_at
       FROM notifications n
       LEFT JOIN loans l ON l.id = n.loan_id
       WHERE n.recipient_role = 'user' AND n.user_id = ?
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 50`,
      [userId]
    );
    const [countRows] = await db.query(
      `SELECT COUNT(*) AS unread_count FROM notifications WHERE recipient_role = 'user' AND user_id = ? AND is_read = 0`,
      [userId]
    );
    res.json({ success: true, notifications, unread_count: Number(countRows[0]?.unread_count || 0) });
  } catch (error) {
    console.error('Farmer notifications error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.put('/api/notifications/read-all', requireUserAuth, async (req, res) => {
  const userId = req.authUser.id;
  try {
    await db.query(
      `UPDATE notifications SET is_read = 1, read_at = NOW()
       WHERE recipient_role = 'user' AND user_id = ? AND is_read = 0`,
      [userId]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Farmer mark all notifications read error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.put('/api/notifications/:id/read', requireUserAuth, async (req, res) => {
  const userId = req.authUser.id;
  const notifId = Number(req.params.id);
  if (!notifId || Number.isNaN(notifId)) {
    return res.status(400).json({ success: false, error: 'Invalid notification ID.' });
  }
  try {
    const [result] = await db.query(
      `UPDATE notifications SET is_read = 1, read_at = NOW()
       WHERE id = ? AND recipient_role = 'user' AND user_id = ?`,
      [notifId, userId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, error: 'Notification not found.' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Farmer mark notification read error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

// --- Admin Notifications ---
app.get('/api/admin/notifications', requireAdminAuth, async (req, res) => {
  const adminId = req.authAdmin.id;
  try {
    const [notifications] = await db.query(
      `SELECT n.id, n.loan_id, l.application_ref_id, n.title, n.message, n.type, n.is_read, n.read_at, n.created_at
       FROM notifications n
       LEFT JOIN loans l ON l.id = n.loan_id
       WHERE n.recipient_role = 'admin' AND (n.admin_id = ? OR n.admin_id IS NULL)
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 50`,
      [adminId]
    );
    const [countRows] = await db.query(
      `SELECT COUNT(*) AS unread_count FROM notifications WHERE recipient_role = 'admin' AND (admin_id = ? OR admin_id IS NULL) AND is_read = 0`,
      [adminId]
    );
    res.json({ success: true, notifications, unread_count: Number(countRows[0]?.unread_count || 0) });
  } catch (error) {
    console.error('Admin notifications error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.put('/api/admin/notifications/read-all', requireAdminAuth, async (req, res) => {
  const adminId = req.authAdmin.id;
  try {
    await db.query(
      `UPDATE notifications SET is_read = 1, read_at = NOW()
       WHERE recipient_role = 'admin' AND (admin_id = ? OR admin_id IS NULL) AND is_read = 0`,
      [adminId]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Admin mark all notifications read error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

app.put('/api/admin/notifications/:id/read', requireAdminAuth, async (req, res) => {
  const adminId = req.authAdmin.id;
  const notifId = Number(req.params.id);
  if (!notifId || Number.isNaN(notifId)) {
    return res.status(400).json({ success: false, error: 'Invalid notification ID.' });
  }
  try {
    const [result] = await db.query(
      `UPDATE notifications SET is_read = 1, read_at = NOW()
       WHERE id = ? AND recipient_role = 'admin' AND (admin_id = ? OR admin_id IS NULL)`,
      [notifId, adminId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, error: 'Notification not found.' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Admin mark notification read error:', error);
    res.status(500).json({ success: false, error: formatDbError(error) });
  }
});

async function startServer() {
  try {
    await db.query('SELECT 1');
    app.listen(PORT, () => {
      console.log(`Agriloan backend listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Unable to connect to MySQL database:', formatDbError(error));
    console.warn('Starting server without database connection. API calls requiring DB will fail.');
    app.listen(PORT, () => {
      console.log(`Agriloan backend listening on http://localhost:${PORT} (DB not connected)`);
    });
  }
}

startServer();
