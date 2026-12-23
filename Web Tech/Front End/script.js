// --- Advanced Toast Notification System ---
        const OFFLINE_TOAST_PATTERN = /Unable to reach the backend|Failed to fetch|Backend not healthy|start the server on http:\/\/localhost:3000|backend unavailable/i;

        function showToast(message, type = 'success') {
            if (type === 'error' && OFFLINE_TOAST_PATTERN.test(String(message))) {
                return;
            }

            const container = document.getElementById('toast-container');
            const toast = document.createElement('div');
            toast.className = `toast ${type === 'error' ? 'error' : ''}`;
            const icon = type === 'error' ? '✖' : '✔';
            toast.innerHTML = `<span style="font-size: 20px;">${icon}</span> <span>${message}</span>`;
            
            container.appendChild(toast);
            
            setTimeout(() => {
                toast.classList.add('closing');
                setTimeout(() => toast.remove(), 400); // Remove after animation
            }, 3500);
        }

        const API_BASE = 'http://localhost:3000';

        function isValidEmail(value) {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        }

        function isValidMobile(value) {
            return /^\d{10}$/.test(value);
        }

        function isValidContact(value) {
            return isValidMobile(value) || isValidEmail(value);
        }

        function setLoading(show = true) {
            const overlay = document.getElementById('loading-overlay');
            if (!overlay) return;
            overlay.classList.toggle('hidden', !show);
        }

        async function apiRequest(path, options = {}) {
            setLoading(true);
            try {
                const isAdminPath = String(path).startsWith('/api/admin');
                const token = isAdminPath ? localStorage.getItem('adminToken') : localStorage.getItem('authToken');
                const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
                const response = await fetch(API_BASE + path, {
                    mode: 'cors',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        ...authHeaders,
                        ...options.headers,
                    },
                    ...options,
                });
                const json = await response.json().catch(() => ({}));
                if (!response.ok) {
                    throw new Error(json.error || response.statusText || 'API request failed');
                }
                return json;
            } catch (error) {
                if (error instanceof TypeError && error.message === 'Failed to fetch') {
                    throw new Error('Unable to reach the backend. Please start the server on http://localhost:3000 and refresh the page.');
                }
                throw error;
            } finally {
                setLoading(false);
            }
        }

        async function updateBackendStatus() {
            const statusEl = document.getElementById('backend-status');
            if (!statusEl) return;

            try {
                const health = await fetch(API_BASE + '/api/health', { mode: 'cors' });
                if (health.ok) {
                    statusEl.innerText = 'Backend: online';
                    statusEl.classList.add('online');
                    statusEl.classList.remove('offline');
                    statusEl.style.display = '';
                } else {
                    throw new Error('Backend not healthy');
                }
            } catch (error) {
                statusEl.style.display = 'none';
                statusEl.classList.remove('offline', 'online');
            }
        }
        function getLoggedUser() {
            return JSON.parse(localStorage.getItem('user') || 'null');
        }
        function escapeHtml(value) {
            return String(value ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
        function setLoggedUser(user, token) {
            localStorage.setItem('user', JSON.stringify(user));
            localStorage.setItem('loggedIn', 'true');
            if (token) localStorage.setItem('authToken', token);
            document.getElementById('nav-user-dash').style.display = 'inline-block';
        }
        function clearSession() {
            localStorage.removeItem('user');
            localStorage.removeItem('loggedIn');
            localStorage.removeItem('authToken');
            localStorage.removeItem('adminToken');
            localStorage.removeItem('adminLoggedIn');
            localStorage.removeItem('adminUser');
            const navDash = document.getElementById('nav-user-dash');
            if (navDash) navDash.style.display = 'none';
        }

        function restoreSession() {
            const user = getLoggedUser();
            if (user && localStorage.getItem('loggedIn') === 'true') {
                const navDash = document.getElementById('nav-user-dash');
                if (navDash) navDash.style.display = 'inline-block';
                const userNameEl = document.getElementById('dashboard-user-name');
                if (userNameEl) userNameEl.innerText = user.name || user.mobile || user.email || 'Farmer';
            }

            if (localStorage.getItem('adminLoggedIn') === 'true') {
                const adminView = document.getElementById('view-admin-dash');
                if (adminView && adminView.classList.contains('active')) {
                    loadAdminApplications();
                }
            }

            const activeView = document.querySelector('.view.active');
            if (activeView) {
                if (activeView.id === 'view-user-dash' && localStorage.getItem('loggedIn') === 'true') {
                    updateDashboardAnalytics();
                }
                if (activeView.id === 'view-admin-dash' && localStorage.getItem('adminLoggedIn') === 'true') {
                    loadAdminApplications();
                }
            }
        }

        function showSiteSplash() {
            document.body.classList.add('intro-active');
            const splash = document.getElementById('site-splash');
            if (!splash) return;
            setTimeout(() => {
                splash.classList.add('fade-out');
            }, 1600);
            setTimeout(() => {
                splash.remove();
                document.body.classList.remove('intro-active');
                updateBackendStatus();
                restoreSession();
            }, 2400);
        }

        document.addEventListener('DOMContentLoaded', showSiteSplash);

        async function renderUserLoans(loans) {
            const container = document.getElementById('loan-cards');
            if (!container) return;
            container.innerHTML = '';

            if (!loans.length) {
                container.innerHTML = '<div style="grid-column: 1 / -1; padding: 25px; background: rgba(255,255,255,0.06); border-radius: 16px; color: #ccc; text-align: center;">No active applications found. Apply for a loan to see progress here.</div>';
                return;
            }

            loans.forEach((loan) => {
                const statusClass = loan.status === 'Approved' || loan.status === 'Active' ? 'bg-approved' : loan.status === 'Rejected' ? 'bg-rejected' : 'bg-pending';
                const refId = loan.application_ref_id || loan.id;
                const remarksHtml = loan.admin_remarks
                    ? `<p style="margin: 8px 0 0 0; padding: 8px 10px; background: rgba(255,213,79,0.12); border-left: 3px solid #ffd54f; border-radius: 6px; color: #ffe082; font-size: 12px;"><strong>Admin Remarks:</strong> ${escapeHtml(loan.admin_remarks)}</p>`
                    : '';
                const card = document.createElement('div');
                card.className = 'glass-panel dash-card';
                card.style.background = 'rgba(0,0,0,0.35)';
                card.innerHTML = `
                    <h4 style="margin-bottom: 10px;">${escapeHtml(loan.loan_type)} Loan</h4>
                    <p style="margin: 0 0 8px 0; color:#ccc; font-size:13px;">Ref ID: <strong style="color:#fff;">${escapeHtml(refId)}</strong></p>
                    <p style="margin: 0 0 8px 0; color:#ddd;">Amount: <strong>₹${Number(loan.amount).toLocaleString('en-IN')}</strong></p>
                    <p style="margin: 0 0 10px 0; color:#aaa; font-size:13px;">Applied on: ${new Date(loan.created_at || Date.now()).toLocaleDateString()}</p>
                    <p style="margin: 0 0 10px 0; font-size:13px;">Status: <span class="status-badge ${statusClass}" style="display:inline-block;">${escapeHtml(loan.status)}</span></p>
                    <p style="margin: 0 0 10px 0; color:#bbb; font-size:13px;">Category: ${escapeHtml(loan.loan_type)}</p>
                    ${remarksHtml}
                    <button class="btn btn-secondary" style="margin-top: 12px; width: 100%; padding: 8px 12px; font-size: 13px;" onclick="viewLoanDetails(${Number(loan.id)})">View Details</button>
                `;
                container.appendChild(card);
            });
        }

        function formatDetailSection(title, obj) {
            if (!obj || typeof obj !== 'object') return '';
            const hiddenKeys = new Set(['id', 'user_id', 'loan_id', 'created_at', 'updated_at']);
            const rows = Object.entries(obj)
                .filter(([k, v]) => !hiddenKeys.has(k) && v !== null && v !== undefined && String(v).trim() !== '')
                .map(([k, v]) => {
                    const label = k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                    return `<div style="padding: 6px 10px; background: rgba(255,255,255,0.04); border-radius: 6px;"><span style="color:#aaa; font-size:12px;">${escapeHtml(label)}</span><div style="color:#fff; font-weight:500;">${escapeHtml(v)}</div></div>`;
                });
            if (!rows.length) return '';
            return `
                <div style="margin-top: 16px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--secondary);">${escapeHtml(title)}</h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px;">${rows.join('')}</div>
                </div>
            `;
        }

        async function viewLoanDetails(loanId) {
            const modal = document.getElementById('loan-details-modal');
            const content = document.getElementById('loan-details-content');
            if (!modal || !content) return;
            content.innerHTML = '<p style="color:#ccc;">Loading application details...</p>';
            modal.style.display = 'flex';

            try {
                const data = await apiRequest(`/api/my-loans/${encodeURIComponent(loanId)}`);
                const app = data.application;
                const loan = app.loan;
                const statusClass = loan.status === 'Approved' || loan.status === 'Active' ? 'bg-approved' : loan.status === 'Rejected' ? 'bg-rejected' : 'bg-pending';

                const docsHtml = (app.documents && app.documents.length)
                    ? `<div style="margin-top: 16px;">
                        <h4 style="margin: 0 0 8px 0; color: var(--secondary);">Uploaded Documents</h4>
                        <div style="display:flex; flex-direction:column; gap:6px;">
                            ${app.documents.map(d => `<div style="padding:8px 10px; background:rgba(255,255,255,0.05); border-radius:6px; display:flex; justify-content:space-between; gap:10px;">
                                <span><strong>${escapeHtml(d.document_type)}</strong>: ${escapeHtml(d.original_file_name)}</span>
                                <span style="color:#ffd54f; font-size:12px;">${escapeHtml(d.verification_status)}</span>
                            </div>`).join('')}
                        </div>
                       </div>`
                    : '';

                const historyHtml = (app.status_history && app.status_history.length)
                    ? `<div style="margin-top: 16px;">
                        <h4 style="margin: 0 0 8px 0; color: var(--secondary);">Status History &amp; Admin Remarks</h4>
                        <div style="display:flex; flex-direction:column; gap:8px;">
                            ${app.status_history.map(h => `<div style="padding:8px 12px; background:rgba(255,255,255,0.05); border-left:3px solid ${h.admin_username ? '#ffd54f' : '#00e5ff'}; border-radius:6px;">
                                <div style="display:flex; justify-content:space-between; font-size:13px;">
                                    <strong>${escapeHtml(h.old_status ? `${h.old_status} → ${h.new_status}` : h.new_status)}</strong>
                                    <span style="color:#aaa;">${new Date(h.changed_at).toLocaleString()}</span>
                                </div>
                                ${h.remarks ? `<div style="color:#e0e0e0; font-size:13px; margin-top:4px;">${escapeHtml(h.remarks)}</div>` : ''}
                                ${h.admin_username ? `<div style="color:#ffd54f; font-size:11px; margin-top:2px;">By Admin: ${escapeHtml(h.admin_username)}</div>` : ''}
                            </div>`).join('')}
                        </div>
                       </div>`
                    : '';

                content.innerHTML = `
                    <div style="padding: 12px; background: rgba(255,255,255,0.06); border-radius: 10px; display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px;">
                        <div><span style="color:#aaa; font-size:12px;">Application Ref ID</span><div style="color:#fff; font-weight:bold;">${escapeHtml(loan.application_ref_id || loan.id)}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Loan Category</span><div style="color:#fff; font-weight:bold;">${escapeHtml(loan.loan_type)}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Requested Amount</span><div style="color:#ffd54f; font-weight:bold;">₹${Number(loan.amount).toLocaleString('en-IN')}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Application Date</span><div style="color:#fff;">${new Date(loan.created_at).toLocaleDateString()}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Current Status</span><div><span class="status-badge ${statusClass}" style="display:inline-block;">${escapeHtml(loan.status)}</span></div></div>
                    </div>
                    ${formatDetailSection('Personal & Address Details', app.farmer_profile)}
                    ${formatDetailSection('Agricultural Details', app.agricultural_details)}
                    ${formatDetailSection('Financial Details', app.financial_details)}
                    ${app.specific_details ? formatDetailSection(app.specific_type || 'Loan Details', app.specific_details) : ''}
                    ${docsHtml}
                    ${historyHtml}
                `;

                loadFarmerAuditLogs();
            } catch (error) {
                content.innerHTML = `<p style="color:#ff5252;">${escapeHtml(error.message)}</p>`;
                showToast(error.message, 'error');
            }
        }

        function closeLoanDetailsModal() {
            const modal = document.getElementById('loan-details-modal');
            if (modal) modal.style.display = 'none';
        }

        async function loadFarmerAuditLogs() {
            const container = document.getElementById('farmer-audit-log-list');
            if (!container) return;
            try {
                const data = await apiRequest('/api/my-audit-logs');
                const logs = data.logs || [];
                if (!logs.length) {
                    container.innerHTML = '<p style="color:#888; margin:0;">No activity recorded yet.</p>';
                    return;
                }
                container.innerHTML = logs.map(log => `
                    <div style="padding: 8px 10px; border-bottom: 1px solid rgba(255,255,255,0.08); display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
                        <div>
                            <strong style="color:#00e5ff; font-size:12px;">${escapeHtml(log.action)}</strong>
                            <span style="color:#ddd; margin-left:8px;">${escapeHtml(log.description || '')}</span>
                        </div>
                        <span style="color:#888; font-size:12px; white-space:nowrap;">${new Date(log.created_at).toLocaleString()}</span>
                    </div>
                `).join('');
            } catch (error) {
                container.innerHTML = `<p style="color:#ff8a80; margin:0;">${escapeHtml(error.message)}</p>`;
            }
        }

        // --- Database-Backed Notifications ---
        function updateNotifBadge(role, count) {
            const badgeId = role === 'admin' ? 'admin-notif-badge' : 'user-notif-badge';
            const badge = document.getElementById(badgeId);
            if (!badge) return;
            const n = Number(count || 0);
            if (n > 0) {
                badge.textContent = n;
                badge.style.display = 'inline-block';
            } else {
                badge.textContent = '0';
                badge.style.display = 'none';
            }
        }

        async function refreshNotificationBadge(role) {
            try {
                const endpoint = role === 'admin' ? '/api/admin/notifications' : '/api/notifications';
                const data = await apiRequest(endpoint);
                updateNotifBadge(role, data.unread_count || 0);
            } catch {
                // Silent if not yet authenticated
            }
        }

        async function openNotificationsModal(role) {
            const modal = document.getElementById('notifications-modal');
            const titleEl = document.getElementById('notifications-modal-title');
            const listEl = document.getElementById('notifications-modal-list');
            if (!modal || !listEl) return;

            if (titleEl) titleEl.textContent = role === 'admin' ? 'Admin Notifications' : 'My Notifications';
            listEl.innerHTML = '<p style="color:#aaa;">Loading notifications...</p>';
            modal.style.display = 'flex';

            const baseEndpoint = role === 'admin' ? '/api/admin/notifications' : '/api/notifications';
            try {
                const data = await apiRequest(baseEndpoint);
                const notifications = data.notifications || [];
                if (!notifications.length) {
                    listEl.innerHTML = '<p style="color:#888; margin:0;">No notifications yet.</p>';
                } else {
                    const typeColor = { success: '#81c784', error: '#ff5252', warning: '#ffd54f', info: '#00e5ff' };
                    listEl.innerHTML = notifications.map(n => {
                        const isUnread = !Number(n.is_read);
                        const borderColor = typeColor[n.type] || '#00e5ff';
                        return `
                            <div style="padding: 12px 14px; border-radius: 8px; background: ${isUnread ? 'rgba(0,229,255,0.09)' : 'rgba(255,255,255,0.04)'}; border-left: 4px solid ${borderColor};">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <strong style="color:#fff;">${escapeHtml(n.title)} ${isUnread ? '<span style="color:#ffd54f; font-size:11px; margin-left:6px;">NEW</span>' : ''}</strong>
                                    <span style="color:#999; font-size:11px; white-space:nowrap;">${new Date(n.created_at).toLocaleString()}</span>
                                </div>
                                <div style="color:#ddd; font-size:13px; margin-top:4px;">${escapeHtml(n.message)}</div>
                            </div>
                        `;
                    }).join('');
                }

                // Mark all unread notifications as read when opened
                if (Number(data.unread_count || 0) > 0) {
                    await apiRequest(baseEndpoint + '/read-all', { method: 'PUT' });
                    updateNotifBadge(role, 0);
                }
            } catch (error) {
                listEl.innerHTML = `<p style="color:#ff8a80;">${escapeHtml(error.message)}</p>`;
            }
        }

        function closeNotificationsModal() {
            const modal = document.getElementById('notifications-modal');
            if (modal) modal.style.display = 'none';
        }

        // --- Navigation Logic ---
        function navTo(viewId) {
            // Protect loan-types page - require login
            if (viewId === 'loan-types' && !localStorage.getItem('loggedIn')) {
                showLoginModal();
                return;
            }
            
            // Protect user dashboard - require login
            if (viewId === 'user-dash' && !localStorage.getItem('loggedIn')) {
                showLoginModal();
                return;
            }
            if (viewId === 'profile-settings' && !localStorage.getItem('loggedIn')) {
                showLoginModal();
                return;
            }
            
            // Protect admin dashboard - require admin login
            if (viewId === 'admin-dash' && !localStorage.getItem('adminLoggedIn')) {
                showToast('Admin access required. Please login as administrator.', 'error');
                navTo('admin-login');
                return;
            }

            document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
            document.getElementById('view-' + viewId).classList.add('active');
            
            // Dynamic Backgrounds for better feel
            const body = document.body;
            if(viewId === 'landing') body.style.backgroundImage = "url('https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1920')";
            else if(viewId === 'emi-calc') body.style.backgroundImage = "url('https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=1920')";
            else if(['user-login', 'user-register', 'admin-login'].includes(viewId)) body.style.backgroundImage = "url('https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1920')";
            else if(['user-dash', 'profile-settings', 'admin-dash'].includes(viewId)) body.style.backgroundImage = "url('https://images.unsplash.com/photo-1495107334309-fcf20504a5ab?w=1920')";
            
            if (viewId === 'user-dash') updateDashboardAnalytics();
            if (viewId === 'profile-settings') loadUserProfile();
            if (viewId === 'admin-dash') loadAdminApplications();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        // --- Mock Authentication ---
        async function loginUser() {
            const contact = document.getElementById('login-id').value.trim();
            const pass = document.getElementById('login-pass').value.trim();
            if (!contact || !pass) {
                showToast('Please enter both mobile/email and password.', 'error');
                return;
            }
            if (!isValidContact(contact)) {
                showToast('Please enter a valid 10-digit mobile number or email address.', 'error');
                return;
            }

            try {
                const data = await apiRequest('/api/login', {
                    method: 'POST',
                    body: JSON.stringify({ contact, password: pass }),
                });
                setLoggedUser(data.user, data.token);
                showToast('Login successful! Welcome to Smart Portal.');
                document.getElementById('login-id').value = '';
                document.getElementById('login-pass').value = '';
                navTo('user-dash');
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        async function loadUserProfile() {
            const user = getLoggedUser();
            if (!user || !user.id) return;
            try {
                const data = await apiRequest(`/api/user?id=${encodeURIComponent(user.id)}`);
                const profile = data.user || {};
                document.getElementById('profile-name').value = profile.name || '';
                document.getElementById('profile-mobile').value = profile.mobile || '';
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        async function saveUserProfile() {
            const user = getLoggedUser();
            if (!user || !user.id) {
                showToast('Please login to update your profile.', 'error');
                return;
            }

            const name = document.getElementById('profile-name').value.trim();
            const mobile = document.getElementById('profile-mobile').value.trim();
            const password = document.getElementById('profile-password').value;
            const passwordConfirm = document.getElementById('profile-password-confirm').value;

            if (!name || !mobile) {
                showToast('Name and mobile number are required.', 'error');
                return;
            }
            if (mobile.length !== 10 || isNaN(mobile)) {
                showToast('Please enter a valid 10-digit mobile number.', 'error');
                return;
            }
            if (password && password.length < 6) {
                showToast('New password must be at least 6 characters.', 'error');
                return;
            }
            if (password && password !== passwordConfirm) {
                showToast('New password and confirmation do not match.', 'error');
                return;
            }

            try {
                const payload = { name, mobile };
                if (password) payload.password = password;
                const data = await apiRequest(`/api/user?id=${encodeURIComponent(user.id)}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
                setLoggedUser(data.user, data.token);
                showToast('Profile updated successfully.');
                document.getElementById('profile-password').value = '';
                document.getElementById('profile-password-confirm').value = '';
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        async function registerUser() {
            const name = document.getElementById('reg-name').value.trim();
            const contact = document.getElementById('reg-contact').value.trim();
            const password = document.getElementById('reg-password').value.trim();

            if (!name || !contact || !password) {
                showToast('Please fill all fields.', 'error');
                return;
            }
            if (!isValidContact(contact)) {
                showToast('Please enter a valid 10-digit mobile number or email address.', 'error');
                return;
            }
            if (password.length < 6) {
                showToast('Password must be at least 6 characters.', 'error');
                return;
            }

            try {
                const data = await apiRequest('/api/register', {
                    method: 'POST',
                    body: JSON.stringify({ name, contact, password }),
                });
                setLoggedUser(data.user, data.token);
                showToast('Account created successfully! Logged in automatically.');
                document.getElementById('reg-name').value = '';
                document.getElementById('reg-contact').value = '';
                document.getElementById('reg-password').value = '';
                navTo('user-dash');
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        async function loginAdmin() {
            const username = document.getElementById('admin-username').value.trim();
            const password = document.getElementById('admin-password').value.trim();
            
            if (!username || !password) {
                showToast('Please enter both Administrator ID and Master Password.', 'error');
                return;
            }

            try {
                const data = await apiRequest('/api/admin/login', {
                    method: 'POST',
                    body: JSON.stringify({ username, password }),
                });

                if (data.success) {
                    showToast('Admin access granted.');
                    localStorage.setItem('adminLoggedIn', 'true');
                    localStorage.setItem('adminUser', JSON.stringify(data.admin));
                    if (data.token) localStorage.setItem('adminToken', data.token);
                    document.getElementById('admin-username').value = '';
                    document.getElementById('admin-password').value = '';
                    navTo('admin-dash');
                }
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        function logout() {
            clearSession();
            showToast('Logged out securely.');
            navTo('landing');
        }

        // --- Admin Status Update ---
        async function updateStatus(btn, status) {
            const row = btn.closest('tr');
            const statusCell = row.cells[5];
            const disbursedCell = row.cells[6];
            const applicationId = row.dataset.loanId || row.cells[0].textContent;

            try {
                await apiRequest('/api/admin/update-status', {
                    method: 'PUT',
                    body: JSON.stringify({ loan_id: applicationId, status }),
                });

                const statusClass = status === 'Rejected' ? 'bg-rejected' : status === 'Active' ? 'bg-active' : status === 'Approved' ? 'bg-approved' : 'bg-pending';
                const statusText = status === 'Active' ? 'Disbursed' : status;
                statusCell.innerHTML = `<span class="status-badge ${statusClass}">${statusText}</span>`;
                if (status === 'Active') {
                    disbursedCell.textContent = new Date().toLocaleDateString('en-IN');
                }
                showToast(`Loan application marked as ${statusText}.`);
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        async function loadAdminSection(element, section) {
            const sidebar = document.querySelector('#view-admin-dash .sidebar ul');
            if (sidebar) {
                sidebar.querySelectorAll('li').forEach(li => li.classList.remove('active'));
            }
            if (element) element.classList.add('active');

            switch(section) {
                case 'pending':
                    loadAdminApplications('Pending');
                    break;
                case 'all':
                    loadAdminApplications(null);
                    break;
                case 'farmers':
                    loadAdminFarmers();
                    break;
                case 'disbursed':
                    loadAdminApplications('Active');
                    break;
                case 'rejected':
                    loadAdminApplications('Rejected');
                    break;
                case 'analytics':
                    loadAdminAnalytics();
                    break;
            }
        }

        let lastAdminFilter = null;

        async function loadAdminApplications(statusFilter = null) {
            lastAdminFilter = statusFilter;
            const tbody = document.getElementById('admin-table-body');
            const summary = document.getElementById('admin-summary');
            const tableView = document.getElementById('admin-table-view');
            const farmersView = document.getElementById('admin-farmers-view');
            const analyticsView = document.getElementById('admin-analytics-view');
            const titleEl = document.getElementById('admin-section-title');
            
            tbody.innerHTML = '';
            if (summary) summary.innerHTML = '';
            if (tableView) tableView.style.display = 'block';
            if (farmersView) farmersView.style.display = 'none';
            if (analyticsView) analyticsView.style.display = 'none';

            let titleText = 'All Loan Applications';
            if (statusFilter === 'Pending') titleText = 'Pending Verification';
            else if (statusFilter === 'Active') titleText = 'Disbursed Loans';
            else if (statusFilter === 'Rejected') titleText = 'Rejected Records';
            if (titleEl) titleEl.textContent = titleText;

            try {
                const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
                const data = await apiRequest('/api/admin/loans' + query);
                const applications = data.loans || [];
                refreshNotificationBadge('admin');

                const total = applications.length;
                const pending = applications.filter(app => app.status === 'Pending').length;
                const approved = applications.filter(app => app.status === 'Approved' || app.status === 'Active').length;
                const rejected = applications.filter(app => app.status === 'Rejected').length;
                const totalRequested = applications.reduce((sum, app) => sum + (parseFloat(app.amount) || 0), 0);

                if (summary) {
                    summary.innerHTML = `
                        <div style="padding: 18px; background: rgba(255,255,255,0.06); border-radius: 14px; border-left: 4px solid #ffd54f;">
                            <h4 style="margin:0 0 8px; color:#ccc; font-size:13px; letter-spacing:0.05em;">Total Applications</h4>
                            <p style="margin:0; font-size: 26px; color:#fff; font-weight:700;">${total}</p>
                        </div>
                        <div style="padding: 18px; background: rgba(255,255,255,0.06); border-radius: 14px; border-left: 4px solid #00e5ff;">
                            <h4 style="margin:0 0 8px; color:#ccc; font-size:13px; letter-spacing:0.05em;">Total Requested</h4>
                            <p style="margin:0; font-size: 22px; color:#00e5ff; font-weight:700;">${formatCurrency(totalRequested)}</p>
                        </div>
                        <div style="padding: 18px; background: rgba(0,0,0,0.06); border-radius: 14px; border-left: 4px solid #f57c00;">
                            <h4 style="margin:0 0 8px; color:#ccc; font-size:13px; letter-spacing:0.05em;">Pending</h4>
                            <p style="margin:0; font-size: 26px; color:#ffd54f; font-weight:700;">${pending}</p>
                        </div>
                        <div style="padding: 18px; background: rgba(0,0,0,0.06); border-radius: 14px; border-left: 4px solid #81c784;">
                            <h4 style="margin:0 0 8px; color:#ccc; font-size:13px; letter-spacing:0.05em;">Approved</h4>
                            <p style="margin:0; font-size: 26px; color:#81c784; font-weight:700;">${approved}</p>
                        </div>
                        <div style="padding: 18px; background: rgba(0,0,0,0.06); border-radius: 14px; border-left: 4px solid #e53935;">
                            <h4 style="margin:0 0 8px; color:#ccc; font-size:13px; letter-spacing:0.05em;">Rejected</h4>
                            <p style="margin:0; font-size: 26px; color:#e57373; font-weight:700;">${rejected}</p>
                        </div>
                    `;
                }

                if (applications.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 40px; color: #666;">No loan applications found.</td></tr>';
                    return;
                }

                applications.forEach(app => {
                    const row = document.createElement('tr');
                    row.dataset.loanId = app.id;
                    const statusClass = app.status === 'Approved' ? 'bg-approved' : app.status === 'Active' ? 'bg-active' : app.status === 'Rejected' ? 'bg-rejected' : 'bg-pending';
                    const statusText = app.status === 'Active' ? 'Disbursed' : app.status;
                    const contact = app.user_mobile || app.email || '-';
                    const disbursedDate = app.disbursed_at ? new Date(app.disbursed_at).toLocaleDateString('en-IN') : '-';
                    const refId = app.application_ref_id || app.id;

                    row.innerHTML = `
                        <td style="color:#aaa; font-size:12px;">${escapeHtml(refId)}</td>
                        <td style="font-weight:bold;">${escapeHtml(app.user_name || app.name || 'Farmer')}</td>
                        <td style="color:#ccc;">${escapeHtml(contact)}</td>
                        <td>${escapeHtml(app.loan_type)}</td>
                        <td class="text-highlight">₹${Number(app.amount).toLocaleString('en-IN')}</td>
                        <td><span class="status-badge ${statusClass}">${escapeHtml(statusText)}</span></td>
                        <td style="color:#ccc;">${disbursedDate}</td>
                        <td>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                <button class="btn btn-secondary" style="padding: 6px 10px; font-size:12px;" onclick="viewAdminLoanDetails(${Number(app.id)})">View Details</button>
                                ${app.status === 'Pending' ? `
                                    <button class="btn" style="padding: 6px 10px; font-size:12px;" onclick="updateStatus(this, 'Active')">Disburse</button>
                                    <button class="btn btn-danger" style="padding: 6px 10px; font-size:12px;" onclick="updateStatus(this, 'Rejected')">Reject</button>
                                ` : ''}
                            </div>
                        </td>
                    `;

                    tbody.appendChild(row);
                });
            } catch (error) {
                tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 40px; color: #666;">Unable to load loan applications.</td></tr>';
                showToast(error.message, 'error');
            }
        }

        async function loadAdminFarmers() {
            const tbody = document.getElementById('admin-farmers-body');
            const summary = document.getElementById('admin-summary');
            const tableView = document.getElementById('admin-table-view');
            const farmersView = document.getElementById('admin-farmers-view');
            const analyticsView = document.getElementById('admin-analytics-view');
            const titleEl = document.getElementById('admin-section-title');

            if (tableView) tableView.style.display = 'none';
            if (analyticsView) analyticsView.style.display = 'none';
            if (farmersView) farmersView.style.display = 'block';
            if (titleEl) titleEl.textContent = 'All Registered Farmers';
            if (tbody) tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:30px; color:#aaa;">Loading farmers...</td></tr>';

            try {
                const data = await apiRequest('/api/admin/farmers');
                const farmers = data.farmers || [];
                const totalLoans = farmers.reduce((s, f) => s + Number(f.total_loans || 0), 0);
                const totalRequested = farmers.reduce((s, f) => s + Number(f.total_requested_amount || 0), 0);

                if (summary) {
                    summary.innerHTML = `
                        <div style="padding: 18px; background: rgba(255,255,255,0.06); border-radius: 14px; border-left: 4px solid #00e5ff;">
                            <h4 style="margin:0 0 8px; color:#ccc; font-size:13px;">Total Farmers</h4>
                            <p style="margin:0; font-size: 26px; color:#00e5ff; font-weight:700;">${farmers.length}</p>
                        </div>
                        <div style="padding: 18px; background: rgba(255,255,255,0.06); border-radius: 14px; border-left: 4px solid #ffd54f;">
                            <h4 style="margin:0 0 8px; color:#ccc; font-size:13px;">Total Applications</h4>
                            <p style="margin:0; font-size: 26px; color:#fff; font-weight:700;">${totalLoans}</p>
                        </div>
                        <div style="padding: 18px; background: rgba(255,255,255,0.06); border-radius: 14px; border-left: 4px solid #81c784;">
                            <h4 style="margin:0 0 8px; color:#ccc; font-size:13px;">Total Requested Amount</h4>
                            <p style="margin:0; font-size: 22px; color:#81c784; font-weight:700;">${formatCurrency(totalRequested)}</p>
                        </div>
                    `;
                }

                if (!farmers.length) {
                    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:30px; color:#888;">No registered farmers found.</td></tr>';
                    return;
                }

                tbody.innerHTML = farmers.map(f => {
                    const loc = [f.village_or_city, f.district, f.state].filter(Boolean).join(', ') || '-';
                    return `
                        <tr>
                            <td style="color:#aaa;">${Number(f.id)}</td>
                            <td style="font-weight:bold;">${escapeHtml(f.name)}</td>
                            <td style="color:#ccc;">${escapeHtml(f.mobile || '-')}</td>
                            <td style="color:#ccc;">${escapeHtml(f.email || '-')}</td>
                            <td style="color:#ccc;">${escapeHtml(loc)}</td>
                            <td style="color:#ffd54f;">${f.annual_income ? formatCurrency(f.annual_income) : '-'}</td>
                            <td>${Number(f.total_loans || 0)}</td>
                            <td class="text-highlight">${formatCurrency(f.total_requested_amount || 0)}</td>
                            <td style="color:#aaa;">${new Date(f.created_at).toLocaleDateString('en-IN')}</td>
                        </tr>
                    `;
                }).join('');
            } catch (error) {
                tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:30px; color:#ff8a80;">${escapeHtml(error.message)}</td></tr>`;
                showToast(error.message, 'error');
            }
        }

        async function viewAdminLoanDetails(loanId) {
            const modal = document.getElementById('admin-loan-details-modal');
            const content = document.getElementById('admin-loan-details-content');
            if (!modal || !content) return;
            content.innerHTML = '<p style="color:#ccc;">Loading complete applicant details...</p>';
            modal.style.display = 'flex';

            try {
                const data = await apiRequest(`/api/admin/loans/${encodeURIComponent(loanId)}`);
                const app = data.application;
                const loan = app.loan;
                const statusClass = loan.status === 'Approved' ? 'bg-approved' : loan.status === 'Active' ? 'bg-active' : loan.status === 'Rejected' ? 'bg-rejected' : 'bg-pending';

                const docsHtml = (app.documents && app.documents.length)
                    ? `<div style="margin-top: 16px;">
                        <h4 style="margin: 0 0 8px 0; color: #ff8a80;">Uploaded Documents (Secure Verification)</h4>
                        <div style="display:flex; flex-direction:column; gap:8px;">
                            ${app.documents.map(d => `<div style="padding:10px 12px; background:rgba(255,255,255,0.05); border-radius:8px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                                <div>
                                    <div><strong>${escapeHtml(d.document_type)}</strong>: ${escapeHtml(d.original_file_name)}</div>
                                    <div style="color:#999; font-size:11px;">Storage Ref: ${escapeHtml(d.storage_key)} | Size: ${d.file_size_bytes ? Math.round(d.file_size_bytes / 1024) + ' KB' : 'N/A'} | Status: <strong style="color:#ffd54f;">${escapeHtml(d.verification_status)}</strong></div>
                                </div>
                                <div style="display:flex; gap:6px;">
                                    <button class="btn" style="padding:4px 10px; font-size:12px;" onclick="verifyDocument(${Number(d.id)}, 'Verified', ${Number(loan.id)})">Verify</button>
                                    <button class="btn btn-danger" style="padding:4px 10px; font-size:12px;" onclick="verifyDocument(${Number(d.id)}, 'Rejected', ${Number(loan.id)})">Reject</button>
                                </div>
                            </div>`).join('')}
                        </div>
                       </div>`
                    : `<div style="margin-top: 16px;"><h4 style="margin: 0 0 6px 0; color: #ff8a80;">Uploaded Documents</h4><p style="color:#888; margin:0;">No documents uploaded for this application.</p></div>`;

                const historyHtml = (app.status_history && app.status_history.length)
                    ? `<div style="margin-top: 16px;">
                        <h4 style="margin: 0 0 8px 0; color: #ff8a80;">Application Status History</h4>
                        <div style="display:flex; flex-direction:column; gap:8px;">
                            ${app.status_history.map(h => `<div style="padding:8px 12px; background:rgba(255,255,255,0.05); border-left:3px solid ${h.admin_username ? '#ffd54f' : '#00e5ff'}; border-radius:6px;">
                                <div style="display:flex; justify-content:space-between; font-size:13px;">
                                    <strong>${escapeHtml(h.old_status ? `${h.old_status} → ${h.new_status}` : h.new_status)}</strong>
                                    <span style="color:#aaa;">${new Date(h.changed_at).toLocaleString()}</span>
                                </div>
                                ${h.remarks ? `<div style="color:#e0e0e0; font-size:13px; margin-top:4px;">${escapeHtml(h.remarks)}</div>` : ''}
                                ${h.admin_username ? `<div style="color:#ffd54f; font-size:11px; margin-top:2px;">Updated by Admin: ${escapeHtml(h.admin_username)}</div>` : ''}
                            </div>`).join('')}
                        </div>
                       </div>`
                    : '';

                content.innerHTML = `
                    <div style="padding: 12px; background: rgba(255,255,255,0.06); border-radius: 10px; display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px;">
                        <div><span style="color:#aaa; font-size:12px;">Ref ID</span><div style="color:#fff; font-weight:bold;">${escapeHtml(loan.application_ref_id || loan.id)}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Applicant</span><div style="color:#fff; font-weight:bold;">${escapeHtml(loan.farmer_name)}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Contact</span><div style="color:#ccc;">${escapeHtml(loan.farmer_mobile || loan.farmer_email || '-')}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Category</span><div style="color:#fff;">${escapeHtml(loan.loan_type)}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Requested Amount</span><div style="color:#ffd54f; font-weight:bold;">₹${Number(loan.amount).toLocaleString('en-IN')}</div></div>
                        <div><span style="color:#aaa; font-size:12px;">Status</span><div><span class="status-badge ${statusClass}" style="display:inline-block;">${escapeHtml(loan.status)}</span></div></div>
                    </div>

                    <div style="margin-top: 16px; padding: 14px; background: rgba(255,82,82,0.08); border: 1px solid rgba(255,82,82,0.3); border-radius: 10px;">
                        <h4 style="margin: 0 0 10px 0; color: #ff8a80;">Update Status &amp; Add Remarks</h4>
                        <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 10px; align-items: start;">
                            <select id="admin-modal-status" class="form-control">
                                <option value="Pending" ${loan.status === 'Pending' ? 'selected' : ''}>Pending</option>
                                <option value="Approved" ${loan.status === 'Approved' ? 'selected' : ''}>Approved</option>
                                <option value="Active" ${loan.status === 'Active' ? 'selected' : ''}>Active (Disbursed)</option>
                                <option value="Rejected" ${loan.status === 'Rejected' ? 'selected' : ''}>Rejected</option>
                            </select>
                            <textarea id="admin-modal-remarks" class="form-control" rows="2" placeholder="Enter admin remarks (saved to MySQL history & visible to farmer)..."></textarea>
                        </div>
                        <div style="margin-top: 10px; display:flex; gap:8px; flex-wrap:wrap;">
                            <button class="btn" onclick="submitAdminStatusUpdate(${Number(loan.id)})">Save Status Update</button>
                            <button class="btn" style="background:#2e7d32;" onclick="submitAdminStatusUpdate(${Number(loan.id)}, 'Approved')">Approve</button>
                            <button class="btn btn-secondary" onclick="submitAdminStatusUpdate(${Number(loan.id)}, 'Pending')">Keep Pending</button>
                            <button class="btn btn-danger" onclick="submitAdminStatusUpdate(${Number(loan.id)}, 'Rejected')">Reject</button>
                        </div>
                    </div>

                    ${formatDetailSection('Personal & Address Details', app.farmer_profile)}
                    ${formatDetailSection('Agricultural Details', app.agricultural_details)}
                    ${formatDetailSection('Financial Details', app.financial_details)}
                    ${app.specific_details ? formatDetailSection(app.specific_type || 'Loan Details', app.specific_details) : ''}
                    ${docsHtml}
                    ${historyHtml}
                `;
            } catch (error) {
                content.innerHTML = `<p style="color:#ff5252;">${escapeHtml(error.message)}</p>`;
                showToast(error.message, 'error');
            }
        }

        function closeAdminLoanModal() {
            const modal = document.getElementById('admin-loan-details-modal');
            if (modal) modal.style.display = 'none';
        }

        async function submitAdminStatusUpdate(loanId, overrideStatus = null) {
            const statusEl = document.getElementById('admin-modal-status');
            const remarksEl = document.getElementById('admin-modal-remarks');
            const status = overrideStatus || (statusEl ? statusEl.value : 'Pending');
            const remarks = remarksEl ? remarksEl.value.trim() : '';

            try {
                await apiRequest('/api/admin/update-status', {
                    method: 'PUT',
                    body: JSON.stringify({ loan_id: loanId, status, remarks }),
                });
                showToast(`Loan updated to ${status} and saved to MySQL.`);
                await viewAdminLoanDetails(loanId);
                loadAdminApplications(lastAdminFilter);
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        async function verifyDocument(docId, verification_status, loanId) {
            try {
                await apiRequest(`/api/admin/documents/${encodeURIComponent(docId)}/verify`, {
                    method: 'PUT',
                    body: JSON.stringify({ verification_status }),
                });
                showToast(`Document marked as ${verification_status}.`);
                await viewAdminLoanDetails(loanId);
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        async function loadAdminAnalytics() {
            const tableView = document.getElementById('admin-table-view');
            const farmersView = document.getElementById('admin-farmers-view');
            const analyticsView = document.getElementById('admin-analytics-view');
            const titleEl = document.getElementById('admin-section-title');
            
            if (tableView) tableView.style.display = 'none';
            if (farmersView) farmersView.style.display = 'none';
            if (analyticsView) analyticsView.style.display = 'grid';
            if (titleEl) titleEl.textContent = 'System Analytics';

            try {
                const data = await apiRequest('/api/admin/loans');
                const applications = data.loans || [];

                const total = applications.length;
                const approved = applications.filter(app => app.status === 'Approved' || app.status === 'Active').length;
                const rejected = applications.filter(app => app.status === 'Rejected').length;
                const pending = applications.filter(app => app.status === 'Pending').length;
                
                const totalAmount = applications.reduce((sum, app) => sum + (parseFloat(app.amount) || 0), 0);
                const approvedAmount = applications
                    .filter(app => app.status === 'Approved' || app.status === 'Active')
                    .reduce((sum, app) => sum + (parseFloat(app.amount) || 0), 0);

                document.getElementById('stat-total').textContent = total;
                document.getElementById('stat-total-amount').textContent = formatCurrency(totalAmount);
                document.getElementById('stat-approved').textContent = approved;
                document.getElementById('stat-rejected').textContent = rejected;
                document.getElementById('stat-pending').textContent = pending;
                document.getElementById('stat-disbursed').textContent = formatCurrency(approvedAmount);
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        // --- EMI Calculator Logic ---
        function formatCurrency(num) {
            return "₹" + Math.round(num).toLocaleString('en-IN');
        }

        function updateEmi() {
            let p = parseFloat(document.getElementById('emi-amount').value);
            let annualRate = parseFloat(document.getElementById('emi-rate').value);
            let years = parseFloat(document.getElementById('emi-tenure').value);

            // Update UI Labels
            document.getElementById('val-amount').innerText = formatCurrency(p);
            document.getElementById('val-rate').innerText = annualRate + '%';
            document.getElementById('val-tenure').innerText = years + (years > 1 ? ' Yrs' : ' Yr');

            // Calculation
            let r = annualRate / 12 / 100; // monthly rate
            let n = years * 12; // months
            
            let emi = 0;
            let totalAmount = 0;
            let totalInterest = 0;

            if (r === 0) {
                emi = p / n;
                totalAmount = p;
            } else {
                emi = (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
                totalAmount = emi * n;
                totalInterest = totalAmount - p;
            }

            // Update Results
            document.getElementById('res-emi').innerText = formatCurrency(emi);
            document.getElementById('res-principal').innerText = formatCurrency(p);
            document.getElementById('res-interest').innerText = formatCurrency(totalInterest);
            document.getElementById('res-total').innerText = formatCurrency(totalAmount);

            // Update Visual Bar
            let principalPercent = (p / totalAmount) * 100;
            let interestPercent = (totalInterest / totalAmount) * 100;
            document.getElementById('bar-principal').style.width = principalPercent + '%';
            document.getElementById('bar-interest').style.width = interestPercent + '%';
        }

        // Init EMI on load
        window.onload = function() {
            updateEmi();
            restoreSession();
            updateBackendStatus();
            // Load theme from localStorage
            const savedTheme = localStorage.getItem('theme');
            if (savedTheme === 'light') {
                document.body.classList.add('light-mode');
                document.getElementById('theme-toggle').innerHTML = 'Light';
            }
        };

        // --- Theme Toggle ---
        function toggleTheme() {
            const body = document.body;
            const toggleBtn = document.getElementById('theme-toggle');
            body.classList.toggle('light-mode');
            if (body.classList.contains('light-mode')) {
                toggleBtn.innerHTML = 'Light';
                localStorage.setItem('theme', 'light');
            } else {
                toggleBtn.innerHTML = 'Dark';
                localStorage.setItem('theme', 'dark');
            }
        }

        // --- Voice Assistant ---
        function startVoiceAssistant() {
            if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
                showToast('Voice recognition not supported in this browser. Please use Chrome or Edge.', 'error');
                return;
            }

            // Check if we have microphone permission
            if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                navigator.mediaDevices.getUserMedia({ audio: true })
                    .then(function(stream) {
                        // Stop the stream immediately, we just needed permission
                        stream.getTracks().forEach(track => track.stop());
                        startRecognition();
                    })
                    .catch(function(err) {
                        showToast('Microphone access denied. Please allow microphone access and try again.', 'error');
                    });
            } else {
                startRecognition();
            }
        }

        function startRecognition() {
            const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
            recognition.lang = 'en-US';
            recognition.interimResults = false;
            recognition.maxAlternatives = 1;
            recognition.continuous = false;

            recognition.onstart = function() {
                showToast('🎤 Listening... Speak a command like "go to EMI calculator" or "login".');
            };

            recognition.onresult = function(event) {
                const command = event.results[0][0].transcript.toLowerCase().trim();
                showToast(`🎯 You said: "${command}"`);
                processVoiceCommand(command);
            };

            recognition.onerror = function(event) {
                let errorMessage = 'Voice recognition error.';
                switch(event.error) {
                    case 'no-speech':
                        errorMessage = 'No speech detected. Please try speaking again.';
                        break;
                    case 'audio-capture':
                        errorMessage = 'Audio capture failed. Check your microphone.';
                        break;
                    case 'not-allowed':
                        errorMessage = 'Microphone access denied. Please allow access and try again.';
                        break;
                    case 'network':
                        errorMessage = 'Network error. Check your internet connection.';
                        break;
                    case 'service-not-allowed':
                        errorMessage = 'Voice recognition service not available.';
                        break;
                    default:
                        errorMessage = `Voice recognition error: ${event.error}`;
                }
                showToast(errorMessage, 'error');
            };

            recognition.onend = function() {
                // Recognition ended, could restart if needed
            };

            try {
                recognition.start();
            } catch (e) {
                showToast('Failed to start voice recognition. Please try again.', 'error');
            }
        }

        function processVoiceCommand(command) {
            if (command.includes('emi') || command.includes('calculator')) {
                navTo('emi-calc');
            } else if (command.includes('login')) {
                navTo('user-login');
            } else if (command.includes('register') || command.includes('sign up')) {
                navTo('user-register');
            } else if (command.includes('apply') || command.includes('loan')) {
                navTo('loan-types');
            } else if (command.includes('home') || command.includes('landing')) {
                navTo('landing');
            } else if (command.includes('dashboard')) {
                navTo('user-dash');
            } else if (command.includes('eligibility')) {
                navTo('eligibility');
            } else if (command.includes('ai') || command.includes('suggestion')) {
                navTo('ai-suggestions');
            } else {
                showToast('Command not recognized. Try "go to EMI calculator" or "login".', 'error');
            }
        }

        // --- Download Summary ---
        function downloadSummary(loanType, amount, status) {
            const summary = `
Smart Agri Loan Portal - Loan Summary
====================================

Loan Type: ${loanType}
Amount: ₹${amount.toLocaleString('en-IN')}
Status: ${status}
Application Date: ${new Date().toLocaleDateString()}

EMI Calculation (assuming 8.5% p.a., 5 years):
- Monthly EMI: ₹${Math.round(amount * 0.085 / 12 / (1 - Math.pow(1 + 0.085 / 12, -60)) + amount / 60)}
- Total Interest: ₹${Math.round(amount * 0.085 / 12 * 60)}
- Total Payment: ₹${Math.round(amount + amount * 0.085 / 12 * 60)}

Thank you for using Smart Agri Loan Portal!
            `;
            const blob = new Blob([summary], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${loanType.replace(' ', '_')}_Summary.txt`;
            a.click();
            URL.revokeObjectURL(url);
            showToast('Summary downloaded successfully.');
        }

        // --- Check Login for Apply ---
        function checkLoginThenApply() {
            if (!localStorage.getItem('loggedIn')) {
                showLoginModal();
            } else {
                navTo('loan-types');
            }
        }

        function showLoginModal() {
            document.getElementById('login-modal').style.display = 'flex';
            document.getElementById('modal-login-id').value = '';
            document.getElementById('modal-login-pass').value = '';
        }

        function closeLoginModal() {
            document.getElementById('login-modal').style.display = 'none';
        }

        async function loginUserModal() {
            const contact = document.getElementById('modal-login-id').value.trim();
            const pass = document.getElementById('modal-login-pass').value.trim();
            if (!contact || !pass) {
                showToast('Please enter both mobile/email and password.', 'error');
                return;
            }
            if (!isValidContact(contact)) {
                showToast('Please enter a valid 10-digit mobile number or email address.', 'error');
                return;
            }

            try {
                const data = await apiRequest('/api/login', {
                    method: 'POST',
                    body: JSON.stringify({ contact, password: pass }),
                });
                setLoggedUser(data.user, data.token);
                showToast('Login successful! Welcome to Smart Portal.');
                document.getElementById('modal-login-id').value = '';
                document.getElementById('modal-login-pass').value = '';
                closeLoginModal();
                navTo('loan-types');
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        // --- Dynamic Multi-step Form System ---
        const commonSteps = ['step-personal', 'step-address', 'step-land', 'step-financial'];
        const docStep = ['step-docs'];
        
        const formFlows = {
            'irrigation': {
                steps: [...commonSteps, 'step-irrigation', ...docStep],
                title: 'Irrigation Finance Application',
                bg: 'https://images.unsplash.com/photo-1563514227147-6d2ff665a6a0?w=1920'
            },
            'vehicle': {
                steps: [...commonSteps, 'step-vehicle-1', 'step-vehicle-2', ...docStep],
                title: 'Machinery Loan Application',
                bg: 'https://images.unsplash.com/photo-1592982537447-6f2334816174?w=1920'
            },
            'animal': {
                steps: [...commonSteps, 'step-animal-1', 'step-animal-2', ...docStep],
                title: 'Livestock Loan Application',
                bg: 'https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?w=1920'
            },
            'land': {
                steps: [...commonSteps, 'step-land-specific', ...docStep],
                title: 'Land Management Loan',
      bg: 'https://images.unsplash.com/photo-1605000797499-95a51c5269ae?w=1920'
            }
        };

        let currentSequence = [];
        let currentStepIndex = 0;
        let currentLoanFlowType = '';

        function initLoanFlow(type) {
            if (!localStorage.getItem('loggedIn')) {
                showLoginModal();
                return;
            }
            const flow = formFlows[type];
            currentLoanFlowType = type;
            currentSequence = flow.steps;
            currentStepIndex = 0;
            
            // Set UI
            document.getElementById('form-title').innerHTML = flow.title;
            document.body.style.backgroundImage = `url('${flow.bg}')`;
            
            // Clear inputs purely for demo feel
            document.querySelectorAll('#form-container input').forEach(inp => { if(inp.type !== 'file') inp.value = ''; });
            
            navTo('loan-flow');
            renderStep();
        }

        function renderStep() {
            document.querySelectorAll('.step').forEach(el => el.classList.remove('active'));
            
            const stepId = currentSequence[currentStepIndex];
            document.getElementById(stepId).classList.add('active');

            // Progress Bar & Counter
            const progress = ((currentStepIndex + 1) / currentSequence.length) * 100;
            document.getElementById('progress-bar').style.width = progress + '%';
            document.getElementById('step-counter').innerText = `Step ${currentStepIndex + 1} of ${currentSequence.length}`;

            // Button Control
            const btnPrev = document.getElementById('btn-prev');
            const btnNext = document.getElementById('btn-next');

            btnPrev.style.visibility = (currentStepIndex === 0) ? 'hidden' : 'visible';
            
            if (currentStepIndex === currentSequence.length - 1) {
                btnNext.innerHTML = 'Submit Securely';
                btnNext.style.background = 'linear-gradient(135deg, #f57f17, #fbc02d)'; 
                btnNext.style.color = '#000';
            } else {
                btnNext.innerHTML = 'Continue';
                btnNext.style.background = 'linear-gradient(135deg, var(--primary), var(--primary-light))';
                btnNext.style.color = '#fff';
            }
            
            // Scroll to form top smoothly
            document.getElementById('form-container').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function nextStep() {
            // Basic validation simulation on step 1
            if(currentStepIndex === 0) {
                const name = document.getElementById('f-name').value;
                if(!name) {
                    showToast('Please enter your Full Name to proceed.', 'error');
                    document.getElementById('f-name').focus();
                    return;
                }
            }

            if (currentStepIndex < currentSequence.length - 1) {
                currentStepIndex++;
                renderStep();
            } else {
                submitApplication();
            }
        }

        function prevStep() {
            if (currentStepIndex > 0) {
                currentStepIndex--;
                renderStep();
            }
        }

        function getStepValues(stepId) {
            const stepEl = document.getElementById(stepId);
            const result = {};
            if (!stepEl) return result;
            stepEl.querySelectorAll('.form-group').forEach(group => {
                const label = group.querySelector('label');
                const field = group.querySelector('input, select, textarea');
                if (!label || !field) return;
                const rawLabel = window.getOriginalLabelText ? window.getOriginalLabelText(label) : label.textContent;
                const key = rawLabel.trim().toLowerCase();
                if (field.type === 'file') {
                    const file = field.files && field.files[0];
                    if (file) {
                        result[key] = {
                            original_file_name: file.name,
                            mime_type: file.type || null,
                            file_size_bytes: file.size || null,
                        };
                    }
                } else {
                    result[key] = field.value ? field.value.trim() : '';
                }
            });
            return result;
        }

        function findVal(map, keyword) {
            for (const [k, v] of Object.entries(map)) {
                if (k.includes(keyword)) return v;
            }
            return '';
        }

        function collectApplicationPayload(user, loanType, amount) {
            const personal = getStepValues('step-personal');
            const address = getStepValues('step-address');
            const land = getStepValues('step-land');
            const financial = getStepValues('step-financial');
            const irrigation = getStepValues('step-irrigation');
            const vehicle1 = getStepValues('step-vehicle-1');
            const vehicle2 = getStepValues('step-vehicle-2');
            const animal1 = getStepValues('step-animal-1');
            const animal2 = getStepValues('step-animal-2');
            const landSpecific = getStepValues('step-land-specific');
            const docsMap = getStepValues('step-docs');

            const documents = Object.entries(docsMap)
                .filter(([, meta]) => meta && meta.original_file_name)
                .map(([labelKey, meta]) => ({
                    document_type: labelKey,
                    original_file_name: meta.original_file_name,
                    mime_type: meta.mime_type,
                    file_size_bytes: meta.file_size_bytes,
                }));

            const payload = {
                user_id: user.id,
                loan_type: loanType,
                loan_flow_type: currentLoanFlowType || loanType,
                amount,
                farmer_profile: {
                    date_of_birth: findVal(personal, 'date of birth'),
                    gender: findVal(personal, 'gender'),
                    aadhaar_number: findVal(personal, 'aadhaar'),
                    pan_number: findVal(personal, 'pan'),
                    address_line1: findVal(address, 'complete address'),
                    village_or_city: findVal(address, 'village'),
                    taluk_or_block: findVal(address, 'taluk'),
                    district: findVal(address, 'district'),
                    state: findVal(address, 'state'),
                    pincode: findVal(address, 'pincode'),
                },
                agricultural_details: {
                    land_ownership: findVal(land, 'ownership'),
                    land_area: findVal(land, 'cultivable area'),
                    soil_type: findVal(land, 'soil type'),
                    primary_crop: findVal(land, 'primary crops'),
                },
                financial_details: {
                    annual_income: findVal(financial, 'annual income'),
                    existing_loan_balance: findVal(financial, 'outstanding loan'),
                    account_number: findVal(financial, 'account number'),
                    ifsc_code: findVal(financial, 'ifsc'),
                },
                documents,
            };

            const flowKey = String(currentLoanFlowType || loanType).toLowerCase();
            if (flowKey.includes('irrigation')) {
                payload.irrigation_details = {
                    irrigation_system: findVal(irrigation, 'system type'),
                    supplier_name: findVal(irrigation, 'vendor') || findVal(irrigation, 'supplier'),
                    quotation_amount: findVal(irrigation, 'quotation'),
                };
            } else if (flowKey.includes('vehicle') || flowKey.includes('machinery')) {
                payload.vehicle_details = {
                    vehicle_type: findVal(vehicle1, 'asset type'),
                    brand: findVal(vehicle1, 'brand'),
                    dealer_name: findVal(vehicle1, 'dealer'),
                    vehicle_price: findVal(vehicle2, 'on-road price') || amount,
                    down_payment: findVal(vehicle2, 'down payment'),
                };
            } else if (flowKey.includes('animal') || flowKey.includes('livestock')) {
                payload.livestock_details = {
                    animal_category: findVal(animal1, 'category'),
                    breed: findVal(animal1, 'breed'),
                    quantity: findVal(animal1, 'quantity'),
                    cost_per_unit: findVal(animal2, 'cost per animal'),
                    total_estimated_cost: findVal(animal2, 'total capital') || amount,
                    shed_expense: findVal(animal2, 'shed'),
                    purpose: findVal(animal2, 'yield'),
                };
            } else if (flowKey.includes('land')) {
                payload.land_details = {
                    land_purpose: findVal(landSpecific, 'purpose'),
                    land_area: findVal(landSpecific, 'area involved'),
                    survey_number: findVal(landSpecific, 'survey number'),
                    land_location: findVal(landSpecific, 'survey number'),
                    land_value: findVal(landSpecific, 'capital required') || amount,
                };
            }

            return payload;
        }

        async function submitApplication() {
            const user = getLoggedUser();
            if (!user || !user.id) {
                showToast('Please login before submitting a loan application.', 'error');
                showLoginModal();
                return;
            }

            const flowTitleMap = {
                irrigation: 'Irrigation Loan',
                vehicle: 'Machinery Loan',
                animal: 'Livestock Loan',
                land: 'Land Management Loan',
            };
            const titleEl = document.getElementById('form-title');
            const origTitle = titleEl && window.getOriginalLabelText ? window.getOriginalLabelText(titleEl) : (titleEl ? titleEl.innerText : '');
            const loanType = flowTitleMap[currentLoanFlowType] || origTitle.replace(' Application', '').trim();
            const amount = getLoanAmount();
            if (!amount || amount <= 0) {
                showToast('Please enter a valid loan amount before submitting.', 'error');
                return;
            }

            try {
                const payload = collectApplicationPayload(user, loanType, amount);
                await apiRequest('/api/apply-loan', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });
                showToast('Success! Your application has been submitted and is pending verification.');
                navTo('user-dash');
                updateDashboardAnalytics();
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        function getLoanAmount() {
            const labels = document.querySelectorAll('#form-container label');
            const amountKeywords = [
                'loan amount required',
                'net loan required',
                'on-road price quotation',
                'total estimated quotation',
                'total capital required',
                'capital required',
                'requested',
                'amount req.',
            ];

            for (let label of labels) {
                const rawLabel = window.getOriginalLabelText ? window.getOriginalLabelText(label) : label.textContent;
                const labelText = rawLabel.toLowerCase();
                if (amountKeywords.some(keyword => labelText.includes(keyword))) {
                    const input = label.nextElementSibling;
                    if (input && input.tagName === 'INPUT' && input.type === 'number' && input.value) {
                        return parseFloat(input.value) || 0;
                    }
                }
            }

            // Fallback: find any number input with a value in the form container
            const numberInputs = document.querySelectorAll('#form-container input[type="number"]');
            for (let input of numberInputs) {
                if (input.value) {
                    const value = parseFloat(input.value);
                    if (value > 0) return value;
                }
            }

            return 0;
        }

        // --- AI Suggestions System ---
        function getAISuggestions() {
            const income = parseFloat(document.getElementById('ai-income').value) || 0;
            const land = parseFloat(document.getElementById('ai-land').value) || 0;
            const crop = document.getElementById('ai-crop').value;
            const equip = document.getElementById('ai-equip').value.toLowerCase();

            if (!income || !land) {
                showToast('Please provide income and land size for AI suggestions.', 'error');
                return;
            }

            const suggestions = [];
            let score = 0;

            score += Math.min(100, Math.round((income / 10000) * 5));
            score += Math.min(100, Math.round(land * 5));

            if (crop === 'Rice' || crop === 'Wheat') score += 10;
            if (equip.includes('none')) score -= 15;
            if (equip.includes('old')) score -= 5;
            if (land > 20) score += 15;

            score = Math.max(0, Math.min(100, score));

            if (income > 300000 && land > 5) suggestions.push('Irrigation Loan - High priority for large productive farms with water needs');
            if (equip.includes('none') || equip.includes('old')) suggestions.push('Vehicle Loan - Replace or upgrade farm equipment for maximum efficiency');
            if (crop === 'Rice' || crop === 'Wheat') suggestions.push('Livestock Loan - Add dairy or poultry to stabilize revenue streams');
            if (land < 5) suggestions.push('Land Purchase Loan - Expand land holdings to reach better economic scale');
            if (suggestions.length === 0) suggestions.push('General Agricultural Loan - Balanced diversification option');

            const list = document.getElementById('suggestions-list');
            list.innerHTML = '';
            suggestions.forEach((s) => {
                const item = document.createElement('li');
                item.innerText = s;
                item.style.marginBottom = '12px';
                item.style.color = '#fff';
                item.style.fontSize = '15px';
                item.style.lineHeight = '1.6';
                list.appendChild(item);
            });

            document.getElementById('ai-result').style.display = 'block';
            document.getElementById('ai-score').innerHTML = `<strong>AI Score:</strong> ${score}/100`;

            const advice = score > 75 ? 'Excellent profile. Strong credit signal and immediate approval ready.' : 
                          score > 50 ? 'Good profile. Improve equipment and scale for better rates.' : 
                          'Needs improvement; consider small loans and training support.';
            document.getElementById('ai-advice').innerText = advice;

            renderAIChart(score);
        }

        function renderAIChart(score) {
            const canvas = document.getElementById('ai-chart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const width = canvas.width;
            const height = canvas.height;
            ctx.clearRect(0, 0, width, height);

            const barHeight = (score / 100) * (height - 40);

            // Tesla-style cyan gradient
            const gradient = ctx.createLinearGradient(0, height, 0, 0);
            gradient.addColorStop(0, '#00e5ff');
            gradient.addColorStop(0.5, '#46f7ff');
            gradient.addColorStop(1, '#00b8d4');

            ctx.fillStyle = '#0a0e27';
            ctx.fillRect(0, 0, width, height);
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(30, 10, width - 60, height - 20);

            ctx.fillStyle = gradient;
            ctx.fillRect(80, height - 20 - barHeight, 120, barHeight);

            ctx.fillStyle = '#fff';
            ctx.font = 'bold 14px Segoe UI';
            ctx.fillText('AI Loan Readiness Score', 160, 30);
            ctx.font = 'bold 28px Segoe UI';
            ctx.fillText(score + '%', 160, 55);

            ctx.fillStyle = '#888';
            ctx.font = '12px Segoe UI';
            ctx.fillText('0', 80, height - 3);
            ctx.fillText('100', 195, height - 3);
        }

        // --- Dashboard Analytics ---
        async function updateDashboardAnalytics() {
            const user = getLoggedUser();
            if (!user || !user.id) return;

            const userNameEl = document.getElementById('dashboard-user-name');
            if (userNameEl) {
                userNameEl.innerText = user.name || user.mobile || 'Farmer';
            }

            try {
                const data = await apiRequest(`/api/my-loans?user_id=${encodeURIComponent(user.id)}`);
                const loans = data.loans || [];
                const totalLoans = loans.length;
                const activeLoans = loans.filter(loan => loan.status === 'Active').length;
                const approvedLoans = loans.filter(loan => loan.status === 'Approved').length;
                const totalAmount = loans.reduce((sum, loan) => sum + Number(loan.amount || 0), 0);
                const approvalRate = totalLoans ? Math.round((approvedLoans / totalLoans) * 100) : 0;

                document.getElementById('analytics-total-loans').innerText = totalLoans;
                document.getElementById('analytics-active-amount').innerText = '₹' + totalAmount.toLocaleString('en-IN');
                document.getElementById('analytics-approval-rate').innerText = approvalRate + '%';

                renderDashboardChart({ totalLoans, activeLoans, approvedLoans });
                renderUserLoans(loans);
                loadFarmerAuditLogs();
                refreshNotificationBadge('user');
            } catch (error) {
                showToast(error.message, 'error');
            }
        }

        function renderDashboardChart(stats = { totalLoans: 0, activeLoans: 0, approvedLoans: 0 }) {
            const canvas = document.getElementById('analytics-chart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const width = canvas.width;
            const height = canvas.height;
            ctx.clearRect(0, 0, width, height);

            // Background
            ctx.fillStyle = 'rgba(0,0,0,0.16)';
            ctx.fillRect(0, 0, width, height);

            const values = [stats.totalLoans, stats.activeLoans, stats.approvedLoans];
            const labels = ['Total', 'Active', 'Approved'];
            const maxVal = Math.max(3, ...values);
            const padding = 60;
            const barWidth = (width - padding * 2) / values.length * 0.65;
            const gap = ((width - padding * 2) - values.length * barWidth) / (values.length - 1);

            for (let i = 0; i < values.length; i++) {
                const x = padding + i * (barWidth + gap);
                const barHeight = (values[i] / maxVal) * (height - 120);
                const y = height - 40 - barHeight;

                const gradients = [
                    ctx.createLinearGradient(x, y, x, y + barHeight),
                    ctx.createLinearGradient(x, y, x, y + barHeight),
                    ctx.createLinearGradient(x, y, x, y + barHeight)
                ];
                
                gradients[0].addColorStop(0, '#80deea');
                gradients[0].addColorStop(1, '#006064');
                
                gradients[1].addColorStop(0, '#ffd54f');
                gradients[1].addColorStop(1, '#f57f17');
                
                gradients[2].addColorStop(0, '#81c784');
                gradients[2].addColorStop(1, '#2e7d32');

                ctx.fillStyle = gradients[i];
                ctx.fillRect(x, y, barWidth, barHeight);

                ctx.fillStyle = '#fff';
                ctx.font = 'bold 16px Segoe UI';
                ctx.fillText(values[i], x + barWidth / 2 - 8, y - 8);

                ctx.fillStyle = '#ccc';
                ctx.font = '13px Segoe UI';
                ctx.fillText(labels[i], x + barWidth / 2 - 20, height - 10);
            }

            // Grid lines
            ctx.strokeStyle = 'rgba(255,255,255,0.15)';
            ctx.lineWidth = 1;
            for (let i = 0; i < 4; i++) {
                const y = 40 + i * ((height - 70) / 4);
                ctx.beginPath();
                ctx.moveTo(50, y);
                ctx.lineTo(width - 30, y);
                ctx.stroke();
            }

            // Title
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 16px Segoe UI';
            ctx.fillText('Loan Portfolio Analytics', 50, 27);
        }

