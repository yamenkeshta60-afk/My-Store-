/* ==========================================
   متجري - نظام إدارة المحل
   Main JavaScript
========================================== */

'use strict';

/* ---------- إعدادات النظام ---------- */

const STORE_KEY = 'matjari_store_data_v3';
const AUTH_KEY = 'matjari_local_account_v1';

const defaultData = {
    settings: {
        shopName: 'متجري',
        phone: '',
        address: '',
        currency: 'ج.م',
        tax: 0
    },
    products: [],
    customers: [],
    suppliers: [],
    invoices: [],
    expenses: [],
    activities: []
};

let data = loadData();
let currentPage = 'dashboard';
let editingId = null;
let appInitialized = false;

// Expose live state for the optional enhancements script.
Object.defineProperties(window, {
    data: {
        configurable: true,
        get: () => data,
        set: value => { data = value; }
    },
    currentPage: {
        configurable: true,
        get: () => currentPage,
        set: value => { currentPage = value; }
    }
});

/* ---------- أدوات مساعدة ---------- */

function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[char]);
}

function money(value) {
    const amount = Number(value) || 0;
    return amount.toLocaleString('ar-EG', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }) + ' ' + escapeHTML(data.settings?.currency || 'ج.م');
}

function formatDate(date = new Date()) {
    return new Date(date).toLocaleDateString('ar-EG');
}

function dateTime(date = new Date()) {
    return new Date(date).toLocaleString('ar-EG');
}

function todayISO() {
    return new Date().toISOString().slice(0, 10);
}

function getById(list, id) {
    return list.find(item => String(item.id) === String(id));
}

function toast(message, type = 'success') {
    const element = document.getElementById('toast');
    if (!element) return;

    element.textContent = message;
    element.className = 'toast show ' + type;

    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(() => {
        element.classList.remove('show');
    }, 3000);
}

/* ---------- التخزين ---------- */

function loadData() {
    try {
        const saved = localStorage.getItem(STORE_KEY);
        if (!saved) return clone(defaultData);

        const parsed = JSON.parse(saved);

        return {
            ...clone(defaultData),
            ...parsed,
            settings: {
                ...defaultData.settings,
                ...(parsed.settings || {})
            },
            products: Array.isArray(parsed.products) ? parsed.products : [],
            customers: Array.isArray(parsed.customers) ? parsed.customers : [],
            suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
            invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
            expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
            activities: Array.isArray(parsed.activities) ? parsed.activities : []
        };
    } catch (error) {
        console.error('خطأ في قراءة البيانات:', error);
        return clone(defaultData);
    }
}

function save() {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error(error);
        toast('تعذر حفظ البيانات. قد تكون مساحة التخزين ممتلئة.', 'error');
        return false;
    }
}

function addActivity(title, details = '') {
    data.activities.unshift({
        id: uid(),
        title,
        details,
        date: new Date().toISOString()
    });

    data.activities = data.activities.slice(0, 100);
    save();
}

/* ---------- تسجيل الدخول المحلي ---------- */

function readSavedAccount() {
    try {
        const account = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
        return account && typeof account.username === 'string' && typeof account.password === 'string'
            ? account
            : null;
    } catch {
        return null;
    }
}

function enterApp(username) {
    const gate = document.getElementById('authGate');
    const shell = document.getElementById('appShell');

    try {
        sessionStorage.setItem('matjari_auth_session', 'active');
    } catch {}

    if (gate) gate.hidden = true;
    if (shell) shell.hidden = false;

    const nameLabel = document.querySelector('.user-info strong');
    if (nameLabel && username) nameLabel.textContent = username;

    if (!appInitialized) {
        initializeApp();
        appInitialized = true;
    } else {
        renderPage();
    }
}

function renderAuth(message = '') {
    const gate = document.getElementById('authGate');
    const shell = document.getElementById('appShell');

    if (!gate || !shell) return;

    gate.hidden = false;
    shell.hidden = true;

    let account = readSavedAccount();
    let mode = account ? 'login' : 'create';

    const drawForm = () => {
        account = readSavedAccount();

        gate.innerHTML = `
            <div class="auth-card">
                <div class="auth-brand"><span class="brand-mark">م</span><strong>متجري</strong></div>
                <h1>${mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}</h1>
                <p>${mode === 'login' ? 'سجّل الدخول بالحساب المحفوظ على هذا الجهاز.' : 'أنشئ حسابًا لحفظ بيانات الدخول على هذا الجهاز.'}</p>
                ${message ? `<div class="auth-error" role="alert">${escapeHTML(message)}</div>` : ''}
                <form id="authForm" class="auth-form">
                    <label for="authUsername">اسم المستخدم</label>
                    <input id="authUsername" name="username" autocomplete="username" required minlength="3" placeholder="اسم المستخدم" ${mode === 'login' ? `value="${escapeHTML(account?.username || '')}"` : ''}>
                    <label for="authPassword">كلمة المرور</label>
                    <input id="authPassword" name="password" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" required minlength="4" placeholder="4 أحرف على الأقل">
                    <button class="btn btn-primary" type="submit">${mode === 'login' ? 'دخول' : 'إنشاء الحساب والدخول'}</button>
                </form>
                <button type="button" class="btn btn-secondary auth-switch" id="authSwitch">${mode === 'login' ? 'إنشاء حساب جديد' : 'لدي حساب بالفعل'}</button>
                ${account ? '<button type="button" class="btn btn-secondary auth-delete" id="deleteSavedAccount">حذف الحساب المحفوظ</button>' : ''}
                <small class="auth-note">الحساب محفوظ محليًا على هذا الجهاز فقط. لا تستخدم كلمة مرور مهمة؛ المزامنة بين الأجهزة تتطلب خادمًا آمنًا.</small>
            </div>
        `;

        document.getElementById('authSwitch').addEventListener('click', () => {
            mode = mode === 'login' ? 'create' : 'login';
            message = '';
            drawForm();
        });

        document.getElementById('authForm').addEventListener('submit', event => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const username = String(form.get('username') || '').trim();
            const password = String(form.get('password') || '');

            if (username.length < 3 || password.length < 4) {
                message = 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل وكلمة المرور 4 أحرف على الأقل.';
                drawForm();
                return;
            }

            if (mode === 'create') {
                if (readSavedAccount()) {
                    message = 'يوجد حساب محفوظ بالفعل. سجّل الدخول أو احذف الحساب الحالي أولًا.';
                    mode = 'login';
                    drawForm();
                    return;
                }

                try {
                    localStorage.setItem(AUTH_KEY, JSON.stringify({ username, password }));
                } catch {
                    message = 'تعذر حفظ الحساب في هذا المتصفح.';
                    drawForm();
                    return;
                }

                enterApp(username);
                toast('تم إنشاء الحساب بنجاح');
                return;
            }

            const savedAccount = readSavedAccount();
            if (!savedAccount || savedAccount.username.toLowerCase() !== username.toLowerCase() || savedAccount.password !== password) {
                message = 'اسم المستخدم أو كلمة المرور غير صحيحة.';
                drawForm();
                return;
            }

            enterApp(savedAccount.username);
            toast('تم تسجيل الدخول بنجاح');
        });

        const deleteButton = document.getElementById('deleteSavedAccount');
        if (deleteButton) {
            deleteButton.addEventListener('click', () => {
                if (!confirm('هل تريد حذف الحساب المحفوظ؟ ستحتاج إلى إنشاء حساب جديد للدخول، ولن تُحذف بيانات المحل.')) return;
                localStorage.removeItem(AUTH_KEY);
                try { sessionStorage.removeItem('matjari_auth_session'); } catch {}
                message = '';
                mode = 'create';
                drawForm();
                toast('تم حذف الحساب المحفوظ');
            });
        }
    };

    drawForm();
}

/* ---------- النوافذ المنبثقة ---------- */

function showModal(content) {
    const backdrop = document.getElementById('modalBackdrop');
    const modal = document.getElementById('modal');

    if (!backdrop || !modal) return;

    modal.innerHTML = content;
    backdrop.hidden = false;
    document.body.classList.add('modal-open');
}

function closeModal() {
    const backdrop = document.getElementById('modalBackdrop');
    if (backdrop) backdrop.hidden = true;

    document.body.classList.remove('modal-open');
    editingId = null;
}

/* ---------- التنقل ---------- */

const pageNames = {
    dashboard: 'لوحة التحكم',
    sales: 'المبيعات والفواتير',
    products: 'المنتجات والمخزون',
    customers: 'العملاء',
    suppliers: 'الموردون',
    expenses: 'المصروفات والإيرادات',
    reports: 'التقارير',
    settings: 'إعدادات المحل'
};

function changePage(page) {
    if (!pageNames[page]) return;

    currentPage = page;

    document.querySelectorAll('[data-page]').forEach(button => {
        button.classList.toggle('active', button.dataset.page === page);
    });

    const title = document.getElementById('breadcrumbTitle');
    if (title) title.textContent = pageNames[page];

    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('open');

    renderPage();
}

function renderPage() {
    const container = document.getElementById('pageContent');
    if (!container) return;

    const pages = {
        dashboard: renderDashboard,
        sales: renderSales,
        products: renderProducts,
        customers: renderCustomers,
        suppliers: renderSuppliers,
        expenses: renderExpenses,
        reports: renderReports,
        settings: renderSettings
    };

    container.innerHTML = '';
    pages[currentPage]?.();
}

/* ---------- عناصر الواجهة ---------- */

function pageHeader(title, subtitle, buttonText = '', buttonAction = '') {
    return `
        <div class="page-header">
            <div>
                <h1>${escapeHTML(title)}</h1>
                <p>${escapeHTML(subtitle)}</p>
            </div>
            ${buttonText ? `
                <button class="btn btn-primary" onclick="${buttonAction}">
                    + ${escapeHTML(buttonText)}
                </button>
            ` : ''}
        </div>
    `;
}

function statCard(title, value, icon, note = '') {
    return `
        <div class="stat-card">
            <div class="stat-info">
                <span>${escapeHTML(title)}</span>
                <strong>${value}</strong>
                <small>${escapeHTML(note)}</small>
            </div>
            <div class="stat-icon">${icon}</div>
        </div>
    `;
}

function emptyState(message) {
    return `
        <div class="empty-state">
            <div>📦</div>
            <h3>${escapeHTML(message)}</h3>
        </div>
    `;
}

/* ---------- لوحة التحكم ---------- */

function getValidInvoices() {
    return data.invoices.filter(invoice => invoice.status !== 'cancelled');
}

function getSalesTotal() {
    return getValidInvoices().reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
}

function getExpensesTotal() {
    return data.expenses.filter(item => item.type !== 'income')
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);
}

function getIncomeTotal() {
    return data.expenses.filter(item => item.type === 'income')
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);
}

function renderDashboard() {
    const container = document.getElementById('pageContent');
    const sales = getSalesTotal();
    const expenses = getExpensesTotal();
    const income = getIncomeTotal();
    const profit = sales + income - expenses;

    const lowStock = data.products.filter(product =>
        Number(product.quantity || 0) <= Number(product.minStock || 5)
    );

    const recentInvoices = getValidInvoices().slice()
        .sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

    container.innerHTML = `
        ${pageHeader('لوحة التحكم', 'نظرة عامة على نشاط المحل اليوم.')}
        <div class="stats-grid">
            ${statCard('إجمالي المبيعات', money(sales), '💰', 'كل الفواتير غير الملغاة')}
            ${statCard('المصروفات', money(expenses), '📤', 'إجمالي المصروفات')}
            ${statCard('الإيرادات الإضافية', money(income), '📥', 'إيرادات أخرى')}
            ${statCard('صافي الفرق', money(profit), '📊', 'المبيعات + الإيرادات - المصروفات')}
        </div>
        <div class="stats-grid">
            ${statCard('الديون المستحقة', money(getValidInvoices().reduce((sum, invoice) => sum + Math.max(0, Number(invoice.remaining ?? (Number(invoice.total || 0) - Number(invoice.paid || 0)))), 0)), '⏳', 'إجمالي مبالغ الفواتير غير المسددة')}
            ${statCard('تنبيهات المخزون', lowStock.length.toLocaleString('ar-EG'), '⚠️', 'منتجات وصلت لحد التنبيه')}
        </div>
        <div class="dashboard-grid">
            <section class="panel">
                <div class="panel-header"><h3>آخر الفواتير</h3><button class="text-btn" onclick="changePage('sales')">عرض الكل</button></div>
                ${recentInvoices.length ? `
                    <div class="table-wrap"><table><thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>التاريخ</th><th>الإجمالي</th></tr></thead>
                    <tbody>${recentInvoices.map(invoice => `
                        <tr><td>${escapeHTML(invoice.number)}</td><td>${escapeHTML(invoice.customerName || 'عميل نقدي')}</td><td>${formatDate(invoice.date)}</td><td>${money(invoice.total)}</td></tr>
                    `).join('')}</tbody></table></div>
                ` : emptyState('لا توجد فواتير حتى الآن')}
            </section>
            <section class="panel">
                <div class="panel-header"><h3>تنبيهات المخزون</h3><button class="text-btn" onclick="changePage('products')">المنتجات</button></div>
                ${lowStock.length ? lowStock.map(product => `
                    <div class="alert-row"><span>⚠️ ${escapeHTML(product.name)}</span><strong>${Number(product.quantity || 0)} قطعة</strong></div>
                `).join('') : emptyState('المخزون بحالة جيدة')}
            </section>
        </div>
        <section class="panel"><div class="panel-header"><h3>اختصارات سريعة</h3></div>
            <div class="quick-actions">
                <button class="btn btn-primary" onclick="openInvoiceForm()">فاتورة جديدة</button>
                <button class="btn btn-secondary" onclick="openProductForm()">إضافة منتج</button>
                <button class="btn btn-secondary" onclick="openCustomerForm()">إضافة عميل</button>
                <button class="btn btn-secondary" onclick="openExpenseForm()">تسجيل مصروف</button>
            </div>
        </section>
        <section class="panel">
            <div class="panel-header"><h3>آخر حركة للمحل</h3><button class="text-btn" onclick="changePage('reports')">سجل الحركة الكامل</button></div>
            ${data.activities.length ? `<div>${data.activities.slice(0, 5).map(activity => `<div class="alert-row"><span><strong>${escapeHTML(activity.title)}</strong><small style="display:block;color:var(--muted)">${escapeHTML(activity.details || '')}</small></span><time>${dateTime(activity.date)}</time></div>`).join('')}</div>` : emptyState('لا توجد حركات مسجلة بعد')}
        </section>
    `;
}

/* ---------- المنتجات ---------- */

function renderProducts() {
    const container = document.getElementById('pageContent');
    container.innerHTML = `
        ${pageHeader('المنتجات والمخزون', 'إدارة المنتجات والكميات والأسعار.', 'إضافة منتج', 'openProductForm()')}
        <div class="toolbar"><input id="productSearch" placeholder="ابحث عن منتج بالاسم أو الكود..."><button class="btn btn-secondary" onclick="exportCSV('products')">تصدير CSV</button></div>
        <section class="panel"><div id="productsTable"></div></section>
    `;
    document.getElementById('productSearch').addEventListener('input', renderProductsTable);
    renderProductsTable();
}

function renderProductsTable() {
    const target = document.getElementById('productsTable');
    if (!target) return;
    const search = (document.getElementById('productSearch')?.value || '').toLowerCase();
    const products = data.products.filter(product =>
        `${product.name} ${product.code || ''} ${product.category || ''}`.toLowerCase().includes(search)
    );
    if (!products.length) {
        target.innerHTML = emptyState('لا توجد منتجات مطابقة');
        return;
    }
    target.innerHTML = `
        <div class="table-wrap"><table><thead><tr><th>المنتج</th><th>الكود</th><th>التصنيف</th><th>سعر الشراء</th><th>سعر البيع</th><th>الكمية</th><th>الإجراءات</th></tr></thead><tbody>
        ${products.map(product => `
            <tr><td><div style="display:flex;align-items:center;gap:9px">
                ${product.image ? `<img src="${escapeHTML(product.image)}" alt="" style="width:38px;height:38px;object-fit:cover;border-radius:8px">` : '<span style="width:38px;height:38px;display:grid;place-items:center;background:var(--bg);border-radius:8px">📦</span>'}
                <strong>${escapeHTML(product.name)}</strong></div></td>
                <td>${escapeHTML(product.code || '-')}</td><td>${escapeHTML(product.category || '-')}</td><td>${money(product.cost)}</td><td>${money(product.price)}</td>
                <td><span class="${Number(product.quantity) <= Number(product.minStock || 5) ? 'status-warning' : ''}">${Number(product.quantity || 0)}</span></td>
                <td><button class="table-btn" onclick="editProduct('${product.id}')">تعديل</button><button class="table-btn danger" onclick="deleteProduct('${product.id}')">حذف</button></td></tr>
        `).join('')}</tbody></table></div>
    `;
}

function openProductForm(id = null) {
    const product = id ? getById(data.products, id) : null;
    editingId = id;
    showModal(`
        <div class="modal-header"><h2>${product ? 'تعديل المنتج' : 'إضافة منتج جديد'}</h2><button onclick="closeModal()">✕</button></div>
        <form id="productForm" class="form-grid">
            <label>اسم المنتج<input name="name" required value="${escapeHTML(product?.name || '')}"></label>
            <label>كود المنتج<input name="code" value="${escapeHTML(product?.code || '')}"></label>
            <label>التصنيف<input name="category" value="${escapeHTML(product?.category || '')}"></label>
            <label>صورة المنتج<input name="imageFile" id="productImageFile" type="file" accept="image/*"></label>
            <div id="productImagePreview" style="grid-column:1/-1;margin-top:-8px">${product?.image ? `<img src="${escapeHTML(product.image)}" alt="معاينة صورة المنتج" style="width:90px;height:90px;object-fit:cover;border-radius:12px;border:1px solid var(--line)">` : '<span style="color:var(--muted)">لا توجد صورة مضافة</span>'}</div>
            <label>سعر الشراء<input name="cost" type="number" min="0" step="0.01" required value="${product?.cost ?? 0}"></label>
            <label>سعر البيع<input name="price" type="number" min="0" step="0.01" required value="${product?.price ?? 0}"></label>
            <label>الكمية<input name="quantity" type="number" min="0" required value="${product?.quantity ?? 0}"></label>
            <label>حد التنبيه للمخزون<input name="minStock" type="number" min="0" value="${product?.minStock ?? 5}"></label>
            <label>الوصف<textarea name="description">${escapeHTML(product?.description || '')}</textarea></label>
            <div class="modal-actions"><button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button><button class="btn btn-primary" type="submit">حفظ المنتج</button></div>
        </form>
    `);

    let selectedImage = product?.image || '';
    const imageInput = document.getElementById('productImageFile');
    imageInput.addEventListener('change', event => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
            toast('اختر صورة صحيحة لا يتجاوز حجمها 5 ميجابايت.', 'error');
            imageInput.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const image = new Image();
            image.onload = () => {
                const scale = Math.min(500 / image.width, 500 / image.height, 1);
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(image.width * scale));
                canvas.height = Math.max(1, Math.round(image.height * scale));
                canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
                selectedImage = canvas.toDataURL('image/webp', 0.82);
                document.getElementById('productImagePreview').innerHTML = `<img src="${selectedImage}" alt="معاينة صورة المنتج" style="width:90px;height:90px;object-fit:cover;border-radius:12px;border:1px solid var(--line)">`;
            };
            image.onerror = () => toast('تعذر قراءة الصورة.', 'error');
            image.src = reader.result;
        };
        reader.readAsDataURL(file);
    });

    document.getElementById('productForm').addEventListener('submit', event => {
        event.preventDefault();
        const form = new FormData(event.target);
        const item = {
            id: product?.id || uid(), name: String(form.get('name')).trim(),
            code: String(form.get('code')).trim(), category: String(form.get('category')).trim(),
            image: selectedImage, cost: Number(form.get('cost')), price: Number(form.get('price')),
            quantity: Number(form.get('quantity')), minStock: Number(form.get('minStock')),
            description: String(form.get('description')).trim()
        };
        if (item.cost < 0 || item.price < 0 || item.quantity < 0) {
            toast('لا يمكن إدخال قيم سالبة.', 'error');
            return;
        }
        if (product) {
            Object.assign(product, item);
            addActivity('تعديل منتج', item.name);
        } else {
            data.products.push(item);
            addActivity('إضافة منتج', item.name);
        }
        save(); closeModal(); renderPage(); toast('تم حفظ المنتج بنجاح');
    });
}

function editProduct(id) { openProductForm(id); }

function deleteProduct(id) {
    const product = getById(data.products, id);
    if (!product || !confirm(`هل تريد حذف المنتج "${product.name}"؟`)) return;
    const used = data.invoices.some(invoice => invoice.items?.some(item => String(item.productId) === String(id)));
    if (used) { toast('هذا المنتج موجود في فواتير سابقة. لا يمكن حذفه.', 'error'); return; }
    data.products = data.products.filter(item => item.id !== id);
    save(); addActivity('حذف منتج', product.name); renderPage(); toast('تم حذف المنتج');
}

/* ---------- العملاء ---------- */

function renderCustomers() {
    const container = document.getElementById('pageContent');
    container.innerHTML = `${pageHeader('العملاء', 'إدارة بيانات العملاء.', 'إضافة عميل', 'openCustomerForm()')}
        <div class="toolbar"><input id="customerSearch" placeholder="ابحث عن عميل..."><button class="btn btn-secondary" onclick="exportCSV('customers')">تصدير CSV</button></div>
        <section class="panel"><div id="customersTable"></div></section>`;
    document.getElementById('customerSearch').addEventListener('input', renderCustomersTable);
    renderCustomersTable();
}

function renderCustomersTable() {
    const target = document.getElementById('customersTable');
    if (!target) return;
    const search = (document.getElementById('customerSearch')?.value || '').toLowerCase();
    const customers = data.customers.filter(customer => `${customer.name} ${customer.phone || ''}`.toLowerCase().includes(search));
    if (!customers.length) { target.innerHTML = emptyState('لا يوجد عملاء حتى الآن'); return; }
    target.innerHTML = `<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>رقم الهاتف</th><th>العنوان</th><th>إجمالي المشتريات</th><th>الإجراءات</th></tr></thead><tbody>
        ${customers.map(customer => `<tr><td>${escapeHTML(customer.name)}</td><td>${escapeHTML(customer.phone || '-')}</td><td>${escapeHTML(customer.address || '-')}</td><td>${money(customer.spent || 0)}</td><td><button class="table-btn" onclick="editCustomer('${customer.id}')">تعديل</button><button class="table-btn danger" onclick="deleteCustomer('${customer.id}')">حذف</button></td></tr>`).join('')}
        </tbody></table></div>`;
}

function openCustomerForm(id = null) {
    const customer = id ? getById(data.customers, id) : null;
    editingId = id;
    showModal(`<div class="modal-header"><h2>${customer ? 'تعديل عميل' : 'إضافة عميل جديد'}</h2><button onclick="closeModal()">✕</button></div>
        <form id="customerForm" class="form-grid">
            <label>اسم العميل<input name="name" required value="${escapeHTML(customer?.name || '')}"></label>
            <label>رقم الهاتف<input name="phone" value="${escapeHTML(customer?.phone || '')}"></label>
            <label>العنوان<input name="address" value="${escapeHTML(customer?.address || '')}"></label>
            <label>ملاحظات<textarea name="notes">${escapeHTML(customer?.notes || '')}</textarea></label>
            <div class="modal-actions"><button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button><button type="submit" class="btn btn-primary">حفظ العميل</button></div>
        </form>`);
    document.getElementById('customerForm').addEventListener('submit', event => {
        event.preventDefault();
        const form = new FormData(event.target);
        const item = { id: customer?.id || uid(), name: String(form.get('name')).trim(), phone: String(form.get('phone')).trim(), address: String(form.get('address')).trim(), notes: String(form.get('notes')).trim(), spent: Number(customer?.spent || 0) };
        if (customer) Object.assign(customer, item); else data.customers.push(item);
        save(); closeModal(); renderPage(); toast('تم حفظ بيانات العميل');
    });
}

function editCustomer(id) { openCustomerForm(id); }

function deleteCustomer(id) {
    const customer = getById(data.customers, id);
    if (!customer) return;
    if (data.invoices.some(invoice => String(invoice.customerId) === String(id))) { toast('لا يمكن حذف عميل لديه فواتير مسجلة.', 'error'); return; }
    if (!confirm('هل تريد حذف هذا العميل؟')) return;
    data.customers = data.customers.filter(item => item.id !== id);
    save(); renderPage(); toast('تم حذف العميل');
}

/* ---------- الموردون ---------- */

function renderSuppliers() {
    const container = document.getElementById('pageContent');
    container.innerHTML = `${pageHeader('الموردون', 'إدارة بيانات الموردين.', 'إضافة مورد', 'openSupplierForm()')}
        <div class="toolbar"><input id="supplierSearch" placeholder="ابحث عن مورد..."><button class="btn btn-secondary" onclick="exportCSV('suppliers')">تصدير CSV</button></div>
        <section class="panel"><div id="suppliersTable"></div></section>`;
    document.getElementById('supplierSearch').addEventListener('input', renderSuppliersTable);
    renderSuppliersTable();
}

function renderSuppliersTable() {
    const target = document.getElementById('suppliersTable');
    if (!target) return;
    const search = (document.getElementById('supplierSearch')?.value || '').toLowerCase();
    const suppliers = data.suppliers.filter(supplier => `${supplier.name} ${supplier.phone || ''}`.toLowerCase().includes(search));
    if (!suppliers.length) { target.innerHTML = emptyState('لا يوجد موردون حتى الآن'); return; }
    target.innerHTML = `<div class="table-wrap"><table><thead><tr><th>اسم المورد</th><th>الهاتف</th><th>العنوان</th><th>ملاحظات</th><th>الإجراءات</th></tr></thead><tbody>
        ${suppliers.map(supplier => `<tr><td>${escapeHTML(supplier.name)}</td><td>${escapeHTML(supplier.phone || '-')}</td><td>${escapeHTML(supplier.address || '-')}</td><td>${escapeHTML(supplier.notes || '-')}</td><td><button class="table-btn" onclick="editSupplier('${supplier.id}')">تعديل</button><button class="table-btn danger" onclick="deleteSupplier('${supplier.id}')">حذف</button></td></tr>`).join('')}
        </tbody></table></div>`;
}

function openSupplierForm(id = null) {
    const supplier = id ? getById(data.suppliers, id) : null;
    showModal(`<div class="modal-header"><h2>${supplier ? 'تعديل مورد' : 'إضافة مورد جديد'}</h2><button onclick="closeModal()">✕</button></div>
        <form id="supplierForm" class="form-grid">
            <label>اسم المورد<input name="name" required value="${escapeHTML(supplier?.name || '')}"></label>
            <label>رقم الهاتف<input name="phone" value="${escapeHTML(supplier?.phone || '')}"></label>
            <label>العنوان<input name="address" value="${escapeHTML(supplier?.address || '')}"></label>
            <label>ملاحظات<textarea name="notes">${escapeHTML(supplier?.notes || '')}</textarea></label>
            <div class="modal-actions"><button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button><button type="submit" class="btn btn-primary">حفظ المورد</button></div>
        </form>`);
    document.getElementById('supplierForm').addEventListener('submit', event => {
        event.preventDefault();
        const form = new FormData(event.target);
        const item = { id: supplier?.id || uid(), name: String(form.get('name')).trim(), phone: String(form.get('phone')).trim(), address: String(form.get('address')).trim(), notes: String(form.get('notes')).trim() };
        if (supplier) Object.assign(supplier, item); else data.suppliers.push(item);
        save(); closeModal(); renderPage(); toast('تم حفظ المورد');
    });
}

function editSupplier(id) { openSupplierForm(id); }
function deleteSupplier(id) {
    if (!confirm('هل تريد حذف هذا المورد؟')) return;
    data.suppliers = data.suppliers.filter(item => item.id !== id);
    save(); renderPage(); toast('تم حذف المورد');
}

/* ---------- المبيعات والفواتير ---------- */

function renderSales() {
    const container = document.getElementById('pageContent');
    container.innerHTML = `${pageHeader('المبيعات والفواتير', 'متابعة جميع عمليات البيع.', 'فاتورة جديدة', 'openInvoiceForm()')}
        <div class="stats-grid">${statCard('إجمالي الديون', money(data.invoices.filter(i => i.status !== 'cancelled').reduce((sum, i) => sum + Math.max(0, Number(i.remaining ?? (Number(i.total || 0) - Number(i.paid || 0)))), 0)), '⏳')}${statCard('فواتير غير مسددة', data.invoices.filter(i => i.status !== 'cancelled' && Number(i.remaining ?? (Number(i.total || 0) - Number(i.paid || 0))) > 0).length.toLocaleString('ar-EG'), '🧾')}</div>
        <div class="toolbar"><input id="invoiceSearch" placeholder="ابحث برقم الفاتورة أو اسم العميل..."><button class="btn btn-secondary" onclick="exportCSV('invoices')">تصدير CSV</button></div>
        <section class="panel"><div id="invoicesTable"></div></section>`;
    document.getElementById('invoiceSearch').addEventListener('input', renderInvoicesTable);
    renderInvoicesTable();
}

function renderInvoicesTable() {
    const target = document.getElementById('invoicesTable');
    if (!target) return;
    const search = (document.getElementById('invoiceSearch')?.value || '').toLowerCase();
    const invoices = data.invoices.filter(invoice => `${invoice.number} ${invoice.customerName || ''}`.toLowerCase().includes(search)).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    if (!invoices.length) { target.innerHTML = emptyState('لا توجد فواتير حتى الآن'); return; }
    target.innerHTML = `<div class="table-wrap"><table><thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>
        ${invoices.map(invoice => { const remaining = Math.max(0, Number(invoice.remaining ?? (Number(invoice.total || 0) - Number(invoice.paid || 0)))); return `<tr><td>${escapeHTML(invoice.number)}</td><td>${escapeHTML(invoice.customerName || 'عميل نقدي')}</td><td>${dateTime(invoice.date)}</td><td>${money(invoice.total)}</td><td>${money(invoice.paid || 0)}</td><td>${invoice.status === 'cancelled' ? '<span class="status-danger">ملغاة</span>' : remaining <= 0 ? '<span class="status-success">مدفوعة</span>' : '<span class="status-warning">متبقي</span>'}</td><td><button class="table-btn" onclick="printInvoice('${invoice.id}')">طباعة</button>${invoice.status !== 'cancelled' ? `${remaining > 0 ? `<button class="table-btn" onclick="recordInvoicePayment('${invoice.id}')">تسجيل دفعة</button>` : ''}<button class="table-btn" onclick="openInvoiceForm('${invoice.id}')">تعديل</button><button class="table-btn danger" onclick="cancelInvoice('${invoice.id}')">إلغاء</button>` : ''}</td></tr>`; }).join('')}
        </tbody></table></div>`;
}

function saleLine(index, item = null) {
    return `<div class="sale-line" data-index="${index}">
        <select class="sale-product" onchange="calculateInvoice()"><option value="">اختر المنتج</option>${data.products.map(product => `<option value="${product.id}" ${String(product.id) === String(item?.productId) ? 'selected' : ''}>${escapeHTML(product.name)} - المتاح: ${Number(product.quantity)}</option>`).join('')}</select>
        <input class="sale-qty" type="number" min="1" value="${item?.qty ?? 1}" onchange="calculateInvoice()" placeholder="الكمية">
        <input class="sale-price" type="number" min="0" step="0.01" value="${item?.price ?? 0}" onchange="calculateInvoice()" placeholder="السعر">
        <button type="button" onclick="removeSaleLine(this)">✕</button>
    </div>`;
}

function openInvoiceForm(id = null) {
    const invoice = id ? getById(data.invoices, id) : null;
    if (id && (!invoice || invoice.status === 'cancelled')) return;
    if (!data.products.length) { toast('أضف منتجات إلى المخزون أولاً.', 'error'); return; }
    showModal(`<div class="modal-header"><h2>${invoice ? 'تعديل الفاتورة ' + escapeHTML(invoice.number) : 'إنشاء فاتورة جديدة'}</h2><button onclick="closeModal()">✕</button></div>
        <form id="invoiceForm" data-invoice-id="${invoice ? escapeHTML(invoice.id) : ''}">
            <div class="form-grid"><label>العميل<select name="customerId" id="invoiceCustomer"><option value="">عميل نقدي</option>${data.customers.map(customer => `<option value="${customer.id}" ${String(customer.id) === String(invoice?.customerId) ? 'selected' : ''}>${escapeHTML(customer.name)}</option>`).join('')}</select></label>
            <label>طريقة الدفع<select name="paymentMethod"><option value="نقدي" ${invoice?.paymentMethod === 'نقدي' ? 'selected' : ''}>نقدي</option><option value="بطاقة" ${invoice?.paymentMethod === 'بطاقة' ? 'selected' : ''}>بطاقة</option><option value="تحويل" ${invoice?.paymentMethod === 'تحويل' ? 'selected' : ''}>تحويل</option><option value="آجل" ${invoice?.paymentMethod === 'آجل' ? 'selected' : ''}>آجل</option></select></label></div>
            <div class="panel-header"><h3>المنتجات</h3><button type="button" class="btn btn-secondary" onclick="addSaleLine()">+ إضافة منتج</button></div>
            <div id="saleLines">${invoice?.items?.length ? invoice.items.map((item, index) => saleLine(index, item)).join('') : saleLine(0)}</div>
            <div class="form-grid"><label>الخصم<input type="number" id="invoiceDiscount" min="0" value="${invoice?.discount ?? 0}" step="0.01" oninput="calculateInvoice()"></label><label>المبلغ المدفوع<input type="number" id="invoicePaid" min="0" value="${invoice?.paid ?? 0}" step="0.01" oninput="calculateInvoice()"></label></div>
            <div class="invoice-summary"><div>الإجمالي قبل الخصم: <strong id="invoiceSubtotal">${money(0)}</strong></div><div>قيمة الخصم: <strong id="invoiceDiscountValue">${money(0)}</strong></div><div>الضريبة: <strong id="invoiceTax">${money(0)}</strong></div><div class="total-row">الإجمالي النهائي: <strong id="invoiceTotal">${money(0)}</strong></div><div>المتبقي: <strong id="invoiceRemaining">${money(0)}</strong></div></div>
            <div class="modal-actions"><button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button><button type="submit" class="btn btn-primary">حفظ الفاتورة</button></div>
        </form>`);
    document.getElementById('invoiceForm').addEventListener('submit', saveInvoice);
    calculateInvoice();
}

function addSaleLine() {
    const container = document.getElementById('saleLines');
    if (container) container.insertAdjacentHTML('beforeend', saleLine(container.children.length));
}

function removeSaleLine(button) {
    const container = document.getElementById('saleLines');
    if (!container || container.children.length <= 1) { toast('يجب أن تحتوي الفاتورة على منتج واحد على الأقل.', 'error'); return; }
    button.closest('.sale-line').remove();
    calculateInvoice();
}

function getInvoiceValues() {
    const lines = [...document.querySelectorAll('.sale-line')];
    let subtotal = 0;
    const items = [];
    lines.forEach(line => {
        const productId = line.querySelector('.sale-product')?.value;
        const qty = Number(line.querySelector('.sale-qty')?.value || 0);
        const price = Number(line.querySelector('.sale-price')?.value || 0);
        if (!productId || qty <= 0) return;
        const product = getById(data.products, productId);
        if (!product) return;
        subtotal += qty * price;
        items.push({ productId, name: product.name, qty, price, cost: Number(product.cost || 0), total: qty * price });
    });
    const discount = Math.max(0, Number(document.getElementById('invoiceDiscount')?.value || 0));
    const taxable = Math.max(0, subtotal - discount);
    const taxRate = Math.max(0, Number(data.settings.tax || 0));
    const tax = taxable * taxRate / 100;
    const total = taxable + tax;
    const paid = Math.min(total, Math.max(0, Number(document.getElementById('invoicePaid')?.value || 0)));
    return { items, subtotal, discount, tax, total, paid, remaining: total - paid };
}

function calculateInvoice() {
    document.querySelectorAll('.sale-line').forEach(line => {
        const select = line.querySelector('.sale-product');
        const priceInput = line.querySelector('.sale-price');
        if (!select || !priceInput) return;
        const product = getById(data.products, select.value);
        if (product) priceInput.value = product.price;
    });
    const values = getInvoiceValues();
    const set = (id, value) => { const element = document.getElementById(id); if (element) element.textContent = money(value); };
    set('invoiceSubtotal', values.subtotal);
    set('invoiceDiscountValue', values.discount);
    set('invoiceTax', values.tax);
    set('invoiceTotal', values.total);
    set('invoiceRemaining', values.remaining);
}

function saveInvoice(event) {
    event.preventDefault();
    const existingInvoice = event.currentTarget.dataset.invoiceId ? getById(data.invoices, event.currentTarget.dataset.invoiceId) : null;
    const values = getInvoiceValues();
    if (!values.items.length) { toast('اختر منتجاً واحداً على الأقل.', 'error'); return; }
    const previousQuantities = new Map();
    (existingInvoice?.items || []).forEach(item => { const key = String(item.productId); previousQuantities.set(key, (previousQuantities.get(key) || 0) + Number(item.qty || 0)); });
    const requestedQuantities = new Map();
    values.items.forEach(item => { const key = String(item.productId); requestedQuantities.set(key, (requestedQuantities.get(key) || 0) + Number(item.qty || 0)); });
    for (const item of values.items) {
        const product = getById(data.products, item.productId);
        const available = Number(product?.quantity || 0) + (previousQuantities.get(String(item.productId)) || 0);
        if (!product || requestedQuantities.get(String(item.productId)) > available) { toast(`الكمية المطلوبة من ${item.name} غير متاحة.`, 'error'); return; }
        if (item.price < 0) { toast('السعر غير صحيح.', 'error'); return; }
    }
    if (values.discount > values.subtotal) { toast('الخصم لا يمكن أن يكون أكبر من قيمة المنتجات.', 'error'); return; }
    const customerId = document.getElementById('invoiceCustomer').value;
    const customer = getById(data.customers, customerId);
    const invoice = {
        ...(existingInvoice || {}), id: existingInvoice?.id || uid(),
        number: existingInvoice?.number || 'INV-' + Date.now().toString().slice(-8),
        date: existingInvoice?.date || new Date().toISOString(), customerId: customerId || '',
        customerName: customer?.name || 'عميل نقدي', paymentMethod: event.target.paymentMethod.value,
        items: values.items, subtotal: values.subtotal, discount: values.discount, tax: values.tax,
        total: values.total, paid: values.paid, remaining: values.remaining, status: 'active'
    };
    if (existingInvoice) {
        existingInvoice.items.forEach(item => {
            const product = getById(data.products, item.productId);
            if (product) { product.quantity += Number(item.qty || 0); product.sold = Math.max(0, Number(product.sold || 0) - Number(item.qty || 0)); }
        });
    }
    values.items.forEach(item => {
        const product = getById(data.products, item.productId);
        product.quantity -= item.qty;
        product.sold = Number(product.sold || 0) + item.qty;
    });
    const previousCustomer = existingInvoice ? getById(data.customers, existingInvoice.customerId) : null;
    if (previousCustomer) previousCustomer.spent = Math.max(0, Number(previousCustomer.spent || 0) - Number(existingInvoice.total || 0));
    if (customer) customer.spent = Number(customer.spent || 0) + invoice.total;
    if (existingInvoice) Object.assign(existingInvoice, invoice); else data.invoices.unshift(invoice);
    save(); addActivity(existingInvoice ? 'تعديل فاتورة' : 'إنشاء فاتورة', invoice.number);
    closeModal(); renderPage(); toast(existingInvoice ? 'تم تعديل الفاتورة بنجاح' : 'تم إنشاء الفاتورة بنجاح');
}

function recordInvoicePayment(id) {
    const invoice = getById(data.invoices, id);
    if (!invoice || invoice.status === 'cancelled') return;
    const remaining = Math.max(0, Number(invoice.remaining ?? (Number(invoice.total || 0) - Number(invoice.paid || 0))));
    if (!remaining) { toast('الفاتورة مسددة بالكامل.'); return; }
    showModal(`<div class="modal-header"><h2>تسجيل دفعة - ${escapeHTML(invoice.number)}</h2><button type="button" onclick="closeModal()">✕</button></div>
        <p>المبلغ المتبقي: <strong>${money(remaining)}</strong></p>
        <form id="paymentForm" class="form-grid"><label>مبلغ الدفعة<input name="amount" type="number" min="0.01" max="${remaining}" step="0.01" required autofocus></label><label>طريقة الدفع<select name="method"><option>نقدي</option><option>بطاقة</option><option>تحويل</option></select></label><label>ملاحظات<input name="note" maxlength="160"></label><div class="modal-actions"><button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button><button type="submit" class="btn btn-primary">حفظ الدفعة</button></div></form>`);
    document.getElementById('paymentForm').addEventListener('submit', event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const amount = Number(form.get('amount'));
        const currentRemaining = Math.max(0, Number(invoice.remaining ?? (Number(invoice.total || 0) - Number(invoice.paid || 0))));
        if (!Number.isFinite(amount) || amount <= 0 || amount > currentRemaining) { toast('تحقق من قيمة الدفعة؛ يجب ألا تتجاوز المبلغ المتبقي.', 'error'); return; }
        invoice.payments = Array.isArray(invoice.payments) ? invoice.payments : [];
        invoice.payments.push({ id: uid(), amount, method: String(form.get('method')), note: String(form.get('note') || '').trim(), date: new Date().toISOString() });
        invoice.paid = Number(invoice.paid || 0) + amount;
        invoice.remaining = Math.max(0, Number(invoice.total || 0) - invoice.paid);
        addActivity('استلام دفعة', `${invoice.number} · ${money(amount)}`);
        save(); closeModal(); renderPage(); toast('تم تسجيل الدفعة بنجاح');
    });
}

function cancelInvoice(id) {
    const invoice = getById(data.invoices, id);
    if (!invoice || invoice.status === 'cancelled') return;
    if (!confirm('هل تريد إلغاء الفاتورة وإرجاع الكميات للمخزون؟')) return;
    invoice.items.forEach(item => {
        const product = getById(data.products, item.productId);
        if (product) { product.quantity += Number(item.qty); product.sold = Math.max(0, Number(product.sold || 0) - Number(item.qty)); }
    });
    const customer = getById(data.customers, invoice.customerId);
    if (customer) customer.spent = Math.max(0, Number(customer.spent || 0) - Number(invoice.total || 0));
    invoice.status = 'cancelled'; invoice.cancelledAt = new Date().toISOString();
    save(); addActivity('إلغاء فاتورة', invoice.number); renderPage(); toast('تم إلغاء الفاتورة وإرجاع المخزون');
}

/* ---------- طباعة الفواتير ---------- */

function printInvoice(id) {
    const invoice = getById(data.invoices, id);
    if (!invoice) return;
    const shopName = data.settings.shopName || 'متجري';
    let shopLogo = '';
    try { shopLogo = localStorage.getItem('matjari_shop_logo') || ''; } catch {}
    const rows = (invoice.items || []).map(item => `<tr><td>${escapeHTML(item.name)}</td><td>${Number(item.qty)}</td><td>${money(item.price)}</td><td>${money(item.total)}</td></tr>`).join('');
    const win = window.open('', '_blank');
    if (!win) { toast('اسمح بفتح النوافذ المنبثقة للطباعة.', 'error'); return; }
    win.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>فاتورة ${escapeHTML(invoice.number)}</title><style>
        body{font-family:Tahoma,Arial,sans-serif;padding:30px;color:#222}h1,h2,p{text-align:center}table{width:100%;border-collapse:collapse;margin-top:25px}th,td{border:1px solid #ddd;padding:12px;text-align:center}th{background:#f1f2f7}.summary{margin-top:25px;width:320px;margin-right:auto}.summary p{display:flex;justify-content:space-between}.footer{margin-top:50px;text-align:center}@media print{button{display:none}}
        </style></head><body><h1>${escapeHTML(shopName)}</h1>${shopLogo ? `<img src="${escapeHTML(shopLogo)}" alt="شعار المحل" style="display:block;max-width:150px;max-height:90px;object-fit:contain;margin:0 auto 16px">` : ''}
        <h2>فاتورة بيع</h2><p>رقم الفاتورة: ${escapeHTML(invoice.number)}</p><p>العميل: ${escapeHTML(invoice.customerName)}</p><p>التاريخ: ${dateTime(invoice.date)}</p><p>طريقة الدفع: ${escapeHTML(invoice.paymentMethod)}</p>
        <table><thead><tr><th>المنتج</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="summary"><p><span>الإجمالي قبل الخصم:</span><strong>${money(invoice.subtotal)}</strong></p><p><span>الخصم:</span><strong>${money(invoice.discount)}</strong></p><p><span>الضريبة:</span><strong>${money(invoice.tax)}</strong></p><p><span>الإجمالي:</span><strong>${money(invoice.total)}</strong></p><p><span>المدفوع:</span><strong>${money(invoice.paid)}</strong></p><p><span>المتبقي:</span><strong>${money(invoice.remaining)}</strong></p></div>
        <div class="footer"><p>شكراً لزيارتكم ❤️</p></div><script>window.onload=function(){window.print();};<\/script></body></html>`);
    win.document.close();
}

/* ---------- المصروفات والإيرادات ---------- */

function renderExpenses() {
    const container = document.getElementById('pageContent');
    container.innerHTML = `${pageHeader('المصروفات والإيرادات', 'تسجيل ومتابعة الأموال الداخلة والخارجة.', 'إضافة حركة مالية', 'openExpenseForm()')}
        <div class="stats-grid">${statCard('المصروفات', money(getExpensesTotal()), '📤')}${statCard('الإيرادات الإضافية', money(getIncomeTotal()), '📥')}</div>
        <div class="toolbar"><button class="btn btn-secondary" onclick="exportCSV('expenses')">تصدير CSV</button></div>
        <section class="panel"><div id="expensesTable"></div></section>`;
    renderExpensesTable();
}

function renderExpensesTable() {
    const target = document.getElementById('expensesTable');
    if (!target) return;
    const entries = data.expenses.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    if (!entries.length) { target.innerHTML = emptyState('لا توجد حركات مالية'); return; }
    target.innerHTML = `<div class="table-wrap"><table><thead><tr><th>النوع</th><th>البيان</th><th>التاريخ</th><th>المبلغ</th><th>الإجراءات</th></tr></thead><tbody>
        ${entries.map(item => `<tr><td>${item.type === 'income' ? 'إيراد' : 'مصروف'}</td><td>${escapeHTML(item.title)}</td><td>${dateTime(item.date)}</td><td>${money(item.amount)}</td><td><button class="table-btn danger" onclick="deleteExpense('${item.id}')">حذف</button></td></tr>`).join('')}
        </tbody></table></div>`;
}

function openExpenseForm() {
    showModal(`<div class="modal-header"><h2>إضافة حركة مالية</h2><button onclick="closeModal()">✕</button></div>
        <form id="expenseForm" class="form-grid"><label>نوع الحركة<select name="type"><option value="expense">مصروف</option><option value="income">إيراد إضافي</option></select></label>
        <label>البيان<input name="title" required placeholder="مثلاً: فاتورة كهرباء"></label><label>المبلغ<input name="amount" type="number" min="0.01" step="0.01" required></label>
        <label>التاريخ<input name="date" type="date" value="${todayISO()}" required></label><label>ملاحظات<textarea name="notes"></textarea></label>
        <div class="modal-actions"><button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button><button type="submit" class="btn btn-primary">حفظ</button></div></form>`);
    document.getElementById('expenseForm').addEventListener('submit', event => {
        event.preventDefault();
        const form = new FormData(event.target);
        const amount = Number(form.get('amount'));
        if (amount <= 0) { toast('أدخل مبلغاً صحيحاً.', 'error'); return; }
        data.expenses.unshift({ id: uid(), type: form.get('type'), title: String(form.get('title')).trim(), amount, date: new Date(form.get('date') + 'T12:00:00').toISOString(), notes: String(form.get('notes')).trim() });
        save(); closeModal(); renderPage(); toast('تم تسجيل الحركة المالية');
    });
}

function deleteExpense(id) {
    if (!confirm('هل تريد حذف هذه الحركة المالية؟')) return;
    data.expenses = data.expenses.filter(item => item.id !== id);
    save(); renderPage(); toast('تم حذف الحركة');
}

/* ---------- التقارير ---------- */

function renderReports() {
    const container = document.getElementById('pageContent');
    const invoices = getValidInvoices();
    const sales = invoices.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
    const paid = invoices.reduce((sum, invoice) => sum + Number(invoice.paid || 0), 0);
    const remaining = invoices.reduce((sum, invoice) => sum + Math.max(0, Number(invoice.remaining ?? (Number(invoice.total || 0) - Number(invoice.paid || 0))), 0), 0);
    const unitsSold = invoices.reduce((sum, invoice) => sum + (invoice.items || []).reduce((s, item) => s + Number(item.qty || 0), 0), 0);
    const costOfGoods = invoices.reduce((sum, invoice) => sum + (invoice.items || []).reduce((s, item) => s + Number(item.qty || 0) * Number(item.cost || 0), 0), 0);
    const grossProfit = sales - costOfGoods;
    const netProfit = grossProfit + getIncomeTotal() - getExpensesTotal();
    const monthlySales = Array.from({ length: 6 }, (_, index) => {
        const date = new Date(); date.setMonth(date.getMonth() - (5 - index));
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const amount = invoices.filter(invoice => String(invoice.date || '').slice(0, 7) === key).reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
        return { label: date.toLocaleDateString('ar-EG', { month: 'short' }), amount };
    });
    const maxMonthlySales = Math.max(1, ...monthlySales.map(item => item.amount));
    container.innerHTML = `${pageHeader('التقارير', 'ملخص أداء المحل والمبيعات والمخزون.')}
        <div class="stats-grid">${statCard('إجمالي المبيعات', money(sales), '💰')}${statCard('المبالغ المحصلة', money(paid), '✅')}${statCard('المبالغ المتبقية', money(remaining), '⏳')}${statCard('صافي الربح التقديري', money(netProfit), '📈', `مجمل الربح قبل المصروفات: ${money(grossProfit)}`)}</div>
        <section class="panel"><div class="panel-header"><h3>المبيعات الشهرية</h3><button class="btn btn-secondary" onclick="exportCSV('invoices')">تصدير CSV متوافق مع Excel</button></div><div class="sales-chart" role="img" aria-label="مقارنة المبيعات خلال آخر ستة أشهر">${monthlySales.map(item => `<div class="sales-chart-column" title="${escapeHTML(item.label)}: ${money(item.amount)}"><span>${money(item.amount)}</span><div class="sales-chart-track"><i style="height:${Math.max(item.amount ? 6 : 0, item.amount / maxMonthlySales * 100)}%"></i></div><small>${escapeHTML(item.label)}</small></div>`).join('')}</div></section>
        <div class="dashboard-grid"><section class="panel"><h3>ملخص المخزون</h3><p>عدد المنتجات: <strong>${data.products.length}</strong></p><p>إجمالي القطع: <strong>${data.products.reduce((sum, p) => sum + Number(p.quantity || 0), 0)}</strong></p><p>المنتجات منخفضة المخزون: <strong>${data.products.filter(p => Number(p.quantity) <= Number(p.minStock || 5)).length}</strong></p></section>
        <section class="panel"><h3>ملخص العملاء</h3><p>عدد العملاء: <strong>${data.customers.length}</strong></p><p>عدد الموردين: <strong>${data.suppliers.length}</strong></p><p>عدد الفواتير: <strong>${invoices.length}</strong></p></section></div>
        <section class="panel"><div class="panel-header"><h3>سجل حركة المحل</h3><button class="btn btn-secondary" onclick="exportCSV('activities')">تصدير السجل</button></div>${data.activities.length ? `<div class="table-wrap"><table><thead><tr><th>الحركة</th><th>التفاصيل</th><th>التاريخ</th></tr></thead><tbody>${data.activities.map(activity => `<tr><td>${escapeHTML(activity.title)}</td><td>${escapeHTML(activity.details || '-')}</td><td>${dateTime(activity.date)}</td></tr>`).join('')}</tbody></table></div>` : emptyState('لا توجد حركات مسجلة')}</section>
        <section class="panel"><h3>تصدير التقارير</h3><p>ملفات CSV تستخدم ترميز UTF-8 ويمكن فتحها في Excel.</p><div class="quick-actions"><button class="btn btn-secondary" onclick="exportCSV('invoices')">تقرير المبيعات</button><button class="btn btn-secondary" onclick="exportCSV('products')">تقرير المنتجات</button><button class="btn btn-secondary" onclick="exportCSV('expenses')">تقرير المصروفات</button><button class="btn btn-secondary" onclick="exportCSV('customers')">تقرير العملاء</button></div></section>`;
}

/* ---------- الإعدادات ---------- */

function renderSettings() {
    const container = document.getElementById('pageContent');
    container.innerHTML = `${pageHeader('إعدادات المحل', 'تخصيص بيانات المحل وإدارة النسخ الاحتياطية.')}
        <section class="panel"><h3>بيانات المحل</h3><form id="settingsForm" class="form-grid">
            <label>اسم المحل<input name="shopName" value="${escapeHTML(data.settings.shopName || '')}"></label><label>رقم الهاتف<input name="phone" value="${escapeHTML(data.settings.phone || '')}"></label>
            <label>العنوان<input name="address" value="${escapeHTML(data.settings.address || '')}"></label><label>العملة<input name="currency" value="${escapeHTML(data.settings.currency || 'ج.م')}"></label>
            <label>نسبة الضريبة %<input name="tax" type="number" min="0" max="100" step="0.01" value="${Number(data.settings.tax || 0)}"></label>
            <div class="modal-actions"><button type="submit" class="btn btn-primary">حفظ الإعدادات</button></div></form></section>
        <section class="panel"><h3>إدارة البيانات</h3><p>يمكنك حفظ نسخة احتياطية أو استعادة نسخة سابقة.</p><div class="quick-actions">
            <button class="btn btn-primary" onclick="downloadBackup()">تحميل نسخة احتياطية</button><button class="btn btn-secondary" onclick="document.getElementById('backupInput').click()">استعادة نسخة</button><button class="btn btn-secondary" onclick="printReport()">طباعة ملخص المحل</button>
        </div><input type="file" id="backupInput" accept=".json,application/json" hidden></section>
        <section class="panel"><h3>معلومات النظام</h3><p>اسم النظام: متجري</p><p>الإصدار: 2.0</p><p>مكان حفظ البيانات: هذا المتصفح على هذا الجهاز.</p><p class="warning-text">احرص على تحميل نسخة احتياطية بشكل دوري.</p></section>`;
    document.getElementById('settingsForm').addEventListener('submit', event => {
        event.preventDefault();
        const form = new FormData(event.target);
        data.settings = { ...data.settings, shopName: String(form.get('shopName')).trim() || 'متجري', phone: String(form.get('phone')).trim(), address: String(form.get('address')).trim(), currency: String(form.get('currency')).trim() || 'ج.م', tax: Math.max(0, Math.min(100, Number(form.get('tax') || 0))) };
        save(); updateShopName(); toast('تم حفظ الإعدادات'); renderPage();
    });
    document.getElementById('backupInput').addEventListener('change', restoreBackup);
}

function updateShopName() {
    const name = data.settings.shopName || 'متجري';
    const brand = document.querySelector('.brand strong');
    if (brand) brand.textContent = name;
    document.title = name + ' | لوحة التحكم';
}

/* ---------- النسخ الاحتياطي ---------- */

function downloadBackup() {
    const backup = { app: 'Matjari', version: 3, exportedAt: new Date().toISOString(), shopLogo: (() => { try { return localStorage.getItem('matjari_shop_logo') || ''; } catch { return ''; } })(), theme: (() => { try { return localStorage.getItem('matjari_theme') || 'light'; } catch { return 'light'; } })(), data };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `matjari-backup-${todayISO()}.json`; link.click();
    URL.revokeObjectURL(url); toast('تم تجهيز النسخة الاحتياطية');
}

function restoreBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(reader.result);
            const restored = parsed.data || parsed;
            for (const key of ['products', 'customers', 'suppliers', 'invoices', 'expenses', 'activities']) {
                if (!Array.isArray(restored[key])) throw new Error('ملف النسخة الاحتياطية غير مكتمل.');
            }
            if (!confirm('سيتم استبدال البيانات الحالية بالنسخة الاحتياطية. هل تريد المتابعة؟')) { event.target.value = ''; return; }
            data = { ...clone(defaultData), ...restored, settings: { ...defaultData.settings, ...(restored.settings || {}) } };
            if (!save()) return;
            try {
                if (typeof parsed.shopLogo === 'string') localStorage.setItem('matjari_shop_logo', parsed.shopLogo);
                if (parsed.theme === 'dark' || parsed.theme === 'light') { localStorage.setItem('matjari_theme', parsed.theme); document.documentElement.dataset.theme = parsed.theme; }
            } catch { toast('تمت استعادة البيانات، لكن تعذر استعادة بعض تفضيلات العرض.', 'error'); }
            toast('تمت استعادة النسخة الاحتياطية'); renderPage(); updateShopName();
        } catch (error) {
            console.error(error); toast('ملف النسخة الاحتياطية غير صالح.', 'error');
        }
        event.target.value = '';
    };
    reader.readAsText(file);
}

/* ---------- تصدير CSV ---------- */

function exportCSV(type) {
    const configs = {
        products: { filename: 'products.csv', headers: ['الاسم', 'الكود', 'التصنيف', 'سعر الشراء', 'سعر البيع', 'الكمية'], rows: data.products.map(p => [p.name, p.code, p.category, p.cost, p.price, p.quantity]) },
        customers: { filename: 'customers.csv', headers: ['الاسم', 'الهاتف', 'العنوان', 'إجمالي المشتريات'], rows: data.customers.map(c => [c.name, c.phone, c.address, c.spent]) },
        suppliers: { filename: 'suppliers.csv', headers: ['الاسم', 'الهاتف', 'العنوان', 'ملاحظات'], rows: data.suppliers.map(s => [s.name, s.phone, s.address, s.notes]) },
        invoices: { filename: 'invoices.csv', headers: ['رقم الفاتورة', 'العميل', 'التاريخ', 'الإجمالي', 'المدفوع', 'المتبقي', 'الحالة'], rows: data.invoices.map(i => [i.number, i.customerName, dateTime(i.date), i.total, i.paid, i.remaining, i.status]) },
        expenses: { filename: 'expenses.csv', headers: ['النوع', 'البيان', 'التاريخ', 'المبلغ'], rows: data.expenses.map(e => [e.type === 'income' ? 'إيراد' : 'مصروف', e.title, dateTime(e.date), e.amount]) },
        activities: { filename: 'activities.csv', headers: ['الحركة', 'التفاصيل', 'التاريخ'], rows: data.activities.map(a => [a.title, a.details, dateTime(a.date)]) }
    };
    const config = configs[type];
    if (!config) return;
    const escapeCell = value => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = '\uFEFF' + [config.headers, ...config.rows].map(row => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = config.filename; link.click();
    URL.revokeObjectURL(url); toast('تم تصدير الملف');
}

/* ---------- طباعة ملخص المحل ---------- */

function printReport() {
    const win = window.open('', '_blank');
    if (!win) { toast('اسمح بفتح النوافذ المنبثقة للطباعة.', 'error'); return; }
    win.document.write(`<html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>ملخص المحل</title><style>body{font-family:Tahoma,Arial;padding:30px}h1,h2{text-align:center}.row{display:flex;justify-content:space-between;padding:12px;border-bottom:1px solid #ddd}</style></head><body>
        <h1>${escapeHTML(data.settings.shopName)}</h1><h2>ملخص المحل</h2><p>تاريخ التقرير: ${dateTime()}</p>
        <div class="row"><span>المبيعات</span><strong>${money(getSalesTotal())}</strong></div><div class="row"><span>المصروفات</span><strong>${money(getExpensesTotal())}</strong></div><div class="row"><span>الإيرادات الإضافية</span><strong>${money(getIncomeTotal())}</strong></div><div class="row"><span>عدد المنتجات</span><strong>${data.products.length}</strong></div><div class="row"><span>عدد العملاء</span><strong>${data.customers.length}</strong></div><div class="row"><span>عدد الفواتير</span><strong>${getValidInvoices().length}</strong></div>
        <script>window.onload=()=>window.print();<\/script></body></html>`);
    win.document.close();
}

/* ---------- أحداث عامة ---------- */

function initializeApp() {
    const date = document.getElementById('todayDate');
    if (date) date.textContent = new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    updateShopName();
    document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => changePage(button.dataset.page)));
    const menuToggle = document.getElementById('menuToggle');
    if (menuToggle) menuToggle.addEventListener('click', () => document.getElementById('sidebar')?.classList.toggle('open'));
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => {
        if (!confirm('هل تريد تسجيل الخروج؟ سيبقى حسابك محفوظًا على هذا الجهاز.')) return;
        try { sessionStorage.removeItem('matjari_auth_session'); } catch {}
        renderAuth();
    });
    const backdrop = document.getElementById('modalBackdrop');
    if (backdrop) backdrop.addEventListener('click', event => { if (event.target === backdrop) closeModal(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
    renderPage();
}

/* ---------- تشغيل البرنامج ---------- */

document.addEventListener('DOMContentLoaded', () => {
    let hasSession = false;
    try { hasSession = sessionStorage.getItem('matjari_auth_session') === 'active' && !!readSavedAccount(); } catch {}
    if (hasSession) {
        const account = readSavedAccount();
        enterApp(account?.username || '');
    } else {
        renderAuth();
    }
});
