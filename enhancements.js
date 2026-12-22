/* ==========================================
   متجري - إضافات وتحسينات متقدمة
   Enhancements JavaScript
========================================== */

(() => {
    'use strict';

    /* ---------- أدوات مساعدة ---------- */

    const safeText = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[char]);

    const getSetting = key => {
        try {
            return localStorage.getItem(key) || '';
        } catch {
            return '';
        }
    };

    /* ---------- شعار واسم المحل ---------- */

    function updateShopBrand() {
        const name = window.data?.settings?.shopName || getSetting('matjari_shop_name') || 'متجري';
        const logo = getSetting('matjari_shop_logo');

        document.querySelectorAll('.brand-mark').forEach(mark => {
            mark.classList.toggle('has-shop-logo', Boolean(logo));
            if (logo) {
                mark.innerHTML = `<img src="${safeText(logo)}" alt="أيقونة ${safeText(name)}" style="width:100%;height:100%;object-fit:contain;border-radius:inherit">`;
            } else {
                mark.textContent = 'م';
            }
        });

        document.querySelectorAll('.brand').forEach(brand => {
            const title = brand.querySelector('strong');
            if (title) title.textContent = name;
        });

        let favicon = document.getElementById('shopFavicon');
        if (!favicon) {
            favicon = document.createElement('link');
            favicon.id = 'shopFavicon';
            favicon.rel = 'icon';
            document.head.appendChild(favicon);
        }
        if (logo) favicon.href = logo;
        else favicon.removeAttribute('href');

        document.title = name + ' | لوحة التحكم';
    }

    /* ---------- بطاقة تخصيص الشعار ---------- */

    function renderBrandSettings() {
        const container = document.getElementById('pageContent');
        if (!container || document.getElementById('shopBrandCard')) return;

        const logo = getSetting('matjari_shop_logo');
        const storedName = getSetting('matjari_shop_name');
        const card = document.createElement('section');
        card.className = 'panel';
        card.id = 'shopBrandCard';

        card.innerHTML = `
            <div class="panel-header">
                <div>
                    <h3>هوية المحل</h3>
                    <p>خصص اسم المحل وارفع أيقونتك لتظهر في واجهة النظام وفي تبويب المتصفح.</p>
                </div>
            </div>
            <div class="form-grid">
                <label>اسم المحل الظاهر
                    <input id="customShopName" value="${safeText(window.data?.settings?.shopName || storedName || 'متجري')}" placeholder="اسم المحل">
                </label>
                <label>أيقونة المحل (PNG أو JPG أو WEBP)
                    <input type="file" id="customShopLogo" accept="image/png,image/jpeg,image/webp">
                </label>
            </div>
            <div style="display:flex;align-items:center;gap:15px;margin-top:18px;flex-wrap:wrap">
                <div id="shopLogoPreview" style="width:85px;height:85px;border:1px solid var(--line);border-radius:18px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--bg)">
                    ${logo ? `<img src="${safeText(logo)}" alt="معاينة شعار المحل" style="width:100%;height:100%;object-fit:contain">` : '<span style="font-size:30px">م</span>'}
                </div>
                <div class="quick-actions">
                    <button class="btn btn-primary" type="button" id="saveShopBrand">حفظ الهوية والأيقونة</button>
                    <button class="btn btn-secondary" type="button" id="removeShopLogo">إزالة الأيقونة</button>
                </div>
            </div>
        `;

        container.appendChild(card);
        let selectedLogo = logo;
        const fileInput = document.getElementById('customShopLogo');

        fileInput.addEventListener('change', event => {
            const file = event.target.files?.[0];
            if (!file) return;

            if (!file.type.startsWith('image/')) {
                toast('اختر ملف صورة صحيحاً.', 'error');
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                toast('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.', 'error');
                return;
            }

            const reader = new FileReader();
            reader.onload = () => {
                const image = new Image();
                image.onload = () => {
                    const canvas = document.createElement('canvas');
                    const ratio = Math.min(400 / image.width, 400 / image.height, 1);
                    canvas.width = Math.max(1, Math.round(image.width * ratio));
                    canvas.height = Math.max(1, Math.round(image.height * ratio));
                    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
                    selectedLogo = canvas.toDataURL('image/png');
                    document.getElementById('shopLogoPreview').innerHTML = `<img src="${selectedLogo}" alt="معاينة شعار المحل" style="width:100%;height:100%;object-fit:contain">`;
                };
                image.onerror = () => toast('تعذر قراءة الصورة.', 'error');
                image.src = reader.result;
            };
            reader.readAsDataURL(file);
        });

        document.getElementById('saveShopBrand').addEventListener('click', () => {
            const customName = document.getElementById('customShopName').value.trim();
            if (!customName) {
                toast('اكتب اسم المحل أولاً.', 'error');
                return;
            }

            try {
                localStorage.setItem('matjari_shop_name', customName);
                localStorage.setItem('matjari_shop_logo', selectedLogo || '');
                if (window.data?.settings) {
                    window.data.settings.shopName = customName;
                    if (!save()) return;
                }
                updateShopBrand();
                toast('تم حفظ هوية المحل بنجاح');
            } catch {
                toast('تعذر حفظ الشعار. قد تكون مساحة التخزين ممتلئة.', 'error');
            }
        });

        document.getElementById('removeShopLogo').addEventListener('click', () => {
            if (!confirm('هل تريد إزالة شعار المحل؟')) return;
            localStorage.removeItem('matjari_shop_logo');
            selectedLogo = '';
            document.getElementById('shopLogoPreview').innerHTML = '<span style="font-size:30px">م</span>';
            updateShopBrand();
            toast('تمت إزالة الشعار');
        });
    }

    /* ---------- ربط الإعدادات ---------- */

    const originalRenderSettings = window.renderSettings;
    if (typeof originalRenderSettings === 'function') {
        window.renderSettings = function () {
            originalRenderSettings();
            renderBrandSettings();
        };
    }

    /* ---------- البحث العام ---------- */

    function addGlobalSearch() {
        const topbar = document.querySelector('.topbar-actions');
        if (!topbar || document.getElementById('globalSearch')) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'global-search-wrapper';
        wrapper.innerHTML = `
            <input type="search" id="globalSearch" placeholder="بحث سريع..." aria-label="بحث سريع">
            <div id="globalSearchResults" class="global-search-results"></div>
        `;
        topbar.insertBefore(wrapper, topbar.firstChild);

        const input = document.getElementById('globalSearch');
        const results = document.getElementById('globalSearchResults');

        input.addEventListener('input', () => {
            const query = input.value.trim().toLowerCase();
            if (query.length < 2) {
                results.innerHTML = '';
                results.classList.remove('show');
                return;
            }

            const matches = [];
            (window.data?.products || []).forEach(product => {
                if (`${product.name} ${product.code || ''}`.toLowerCase().includes(query)) {
                    matches.push({ type: 'منتج', name: product.name, detail: `المخزون: ${product.quantity}`, page: 'products' });
                }
            });
            (window.data?.customers || []).forEach(customer => {
                if (`${customer.name} ${customer.phone || ''}`.toLowerCase().includes(query)) {
                    matches.push({ type: 'عميل', name: customer.name, detail: customer.phone || '', page: 'customers' });
                }
            });
            (window.data?.suppliers || []).forEach(supplier => {
                if (`${supplier.name} ${supplier.phone || ''}`.toLowerCase().includes(query)) {
                    matches.push({ type: 'مورد', name: supplier.name, detail: supplier.phone || '', page: 'suppliers' });
                }
            });
            (window.data?.invoices || []).forEach(invoice => {
                if (`${invoice.number || ''} ${invoice.customerName || ''}`.toLowerCase().includes(query)) {
                    matches.push({ type: 'فاتورة', name: invoice.number || 'فاتورة', detail: `${invoice.customerName || 'عميل نقدي'} · المتبقي ${Number(invoice.remaining || 0)}`, page: 'sales' });
                }
            });
            (window.data?.expenses || []).forEach(entry => {
                if (`${entry.title || ''} ${entry.notes || ''}`.toLowerCase().includes(query)) {
                    matches.push({ type: entry.type === 'income' ? 'إيراد' : 'مصروف', name: entry.title || 'حركة مالية', detail: `${Number(entry.amount || 0)}`, page: 'expenses' });
                }
            });
            (window.data?.activities || []).forEach(activity => {
                if (`${activity.title || ''} ${activity.details || ''}`.toLowerCase().includes(query)) {
                    matches.push({ type: 'سجل الحركة', name: activity.title || 'حركة', detail: activity.details || '', page: 'reports' });
                }
            });

            results.innerHTML = matches.length
                ? matches.slice(0, 10).map(item => `<button type="button" class="global-search-result" data-result-page="${item.page}"><strong>${safeText(item.name)}</strong><small>${safeText(item.type)} · ${safeText(item.detail)}</small></button>`).join('')
                : '<div class="search-empty">لا توجد نتائج</div>';
            results.classList.add('show');

            results.querySelectorAll('[data-result-page]').forEach(button => {
                button.addEventListener('click', () => {
                    changePage(button.dataset.resultPage);
                    input.value = '';
                    results.classList.remove('show');
                });
            });
        });

        document.addEventListener('click', event => {
            if (!wrapper.contains(event.target)) results.classList.remove('show');
        });
    }

    /* ---------- زر الوضع الليلي ---------- */

    function addThemeButton() {
        const actions = document.querySelector('.topbar-actions');
        if (!actions || document.getElementById('themeToggle')) return;

        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'themeToggle';
        button.className = 'icon-button';
        button.title = 'تغيير المظهر';

        const savedTheme = getSetting('matjari_theme') || 'light';
        document.documentElement.dataset.theme = savedTheme;
        button.textContent = savedTheme === 'dark' ? '☀' : '☾';

        button.addEventListener('click', () => {
            const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
            document.documentElement.dataset.theme = next;
            try {
                localStorage.setItem('matjari_theme', next);
            } catch {
                toast('تعذر حفظ تفضيل المظهر.', 'error');
                return;
            }
            button.textContent = next === 'dark' ? '☀' : '☾';
            toast(next === 'dark' ? 'تم تفعيل الوضع الليلي' : 'تم تفعيل الوضع النهاري');
        });

        actions.insertBefore(button, actions.firstChild);
    }

    /* ---------- اختيار شكل عرض الجهاز ---------- */

    function addDeviceViewSelector() {
        const actions = document.querySelector('.topbar-actions');
        if (!actions || document.getElementById('deviceViewSelect')) return;

        const wrapper = document.createElement('label');
        wrapper.className = 'device-view-control';
        wrapper.innerHTML = `
            <span>عرض:</span>
            <select id="deviceViewSelect" aria-label="اختيار شكل عرض الجهاز">
                <option value="auto">تلقائي</option>
                <option value="computer">كمبيوتر</option>
                <option value="tablet">تابلت</option>
                <option value="phone">تليفون</option>
            </select>
        `;
        actions.appendChild(wrapper);

        const selector = wrapper.querySelector('select');
        const applyView = view => {
            if (view === 'auto') document.body.removeAttribute('data-device-view');
            else document.body.dataset.deviceView = view;
            selector.value = view;
        };

        let savedView = getSetting('matjari_device_view') || 'auto';
        if (!['auto', 'computer', 'tablet', 'phone'].includes(savedView)) savedView = 'auto';
        applyView(savedView);

        selector.addEventListener('change', () => {
            const view = selector.value;
            applyView(view);
            try {
                localStorage.setItem('matjari_device_view', view);
            } catch {
                toast('تعذر حفظ اختيار شكل العرض.', 'error');
            }
        });
    }

    /* ---------- تنبيهات المخزون ---------- */

    function addStockNotifications() {
        const lowStock = (window.data?.products || []).filter(product =>
            Number(product.quantity || 0) <= Number(product.minStock || 5)
        );
        const button = document.querySelector('.notification');
        if (!button) return;

        button.title = `المنتجات منخفضة المخزون: ${lowStock.length}`;
        button.onclick = () => {
            if (!lowStock.length) {
                toast('كل المنتجات متوفرة بكميات مناسبة.');
                return;
            }
            showModal(`
                <div class="modal-header"><h2>تنبيهات المخزون</h2><button onclick="closeModal()">✕</button></div>
                <div class="stock-alert-list">
                    ${lowStock.map(product => `<div class="alert-row"><strong>${safeText(product.name)}</strong><span>المتاح: ${Number(product.quantity)}</span></div>`).join('')}
                </div>
                <div class="modal-actions"><button class="btn btn-primary" onclick="closeModal();changePage('products')">عرض المنتجات</button></div>
            `);
        };
    }

    /* ---------- تحسينات الواجهة ---------- */

    function addEnhancementStyles() {
        if (document.getElementById('enhancementStyles')) return;
        const style = document.createElement('style');
        style.id = 'enhancementStyles';
        style.textContent = `
            .global-search-wrapper{position:relative;width:min(260px,28vw)}
            .global-search-wrapper input{width:100%;border:1px solid var(--line);border-radius:12px;padding:10px 13px;background:var(--surface);color:var(--ink);outline:none}
            .global-search-results{display:none;position:absolute;z-index:1000;top:calc(100% + 8px);right:0;width:290px;max-height:320px;overflow-y:auto;background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 35px #172b4d20}
            .global-search-results.show{display:block}
            .global-search-result{display:flex;flex-direction:column;gap:5px;width:100%;padding:12px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);text-align:right;cursor:pointer}
            .global-search-result:hover{background:var(--bg)}
            .global-search-result small,.search-empty{color:var(--muted)}
            .search-empty{padding:20px;text-align:center}
            .alert-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid var(--line)}
            .device-view-control{display:flex;align-items:center;gap:5px;white-space:nowrap;color:var(--muted);font-size:11px}
            .device-view-control select{max-width:105px;padding:7px 8px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink)}
            body[data-device-view="phone"],body[data-device-view="tablet"]{min-height:100vh;background:#e9edf5}
            body[data-device-view="phone"] .app-shell{width:min(390px,100%);min-height:100vh;margin:0 auto;background:var(--bg);box-shadow:0 0 35px #172b4d20}
            body[data-device-view="tablet"] .app-shell{width:min(768px,100%);min-height:100vh;margin:0 auto;background:var(--bg);box-shadow:0 0 35px #172b4d20}
            body[data-device-view="phone"] .sidebar,body[data-device-view="tablet"] .sidebar{width:min(290px,84vw);transform:translateX(100%)}
            body[data-device-view="phone"] .sidebar.open,body[data-device-view="tablet"] .sidebar.open{transform:translateX(0);box-shadow:0 0 0 100vw #172b4d55}
            body[data-device-view="phone"] .main-area,body[data-device-view="tablet"] .main-area{margin-right:0}
            body[data-device-view="phone"] .menu-toggle,body[data-device-view="tablet"] .menu-toggle{display:block}
            body[data-device-view="phone"] .topbar,body[data-device-view="tablet"] .topbar{height:62px;padding-inline:14px}
            body[data-device-view="phone"] .topbar-actions,body[data-device-view="tablet"] .topbar-actions{gap:8px}
            body[data-device-view="phone"] .date-chip,body[data-device-view="tablet"] .date-chip{display:none}
            body[data-device-view="phone"] .page-content{padding:20px 14px 32px}
            body[data-device-view="tablet"] .page-content{padding:22px 20px 34px}
            body[data-device-view="phone"] .dashboard-grid,body[data-device-view="phone"] .dashboard-middle,body[data-device-view="phone"] .lower-grid{grid-template-columns:1fr}
            body[data-device-view="tablet"] .dashboard-grid,body[data-device-view="tablet"] .dashboard-middle{grid-template-columns:repeat(2,minmax(0,1fr))}
            body[data-device-view="phone"] .stats-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
            body[data-device-view="phone"] .panel{padding:16px}
            body[data-device-view="phone"] .form-grid{grid-template-columns:1fr}
            body[data-device-view="computer"]{overflow-x:auto}
            body[data-device-view="computer"] .app-shell{width:100%;min-width:1000px}
            body[data-device-view="computer"] .sidebar{width:250px;transform:none}
            body[data-device-view="computer"] .main-area{margin-right:250px}
            body[data-device-view="computer"] .menu-toggle{display:none}
            body[data-device-view="computer"] .topbar{height:70px}
            @media(max-width:650px){.global-search-wrapper{width:145px}.global-search-results{width:min(290px,85vw)}.sales-chart{gap:5px}.sales-chart-column{min-width:52px}}
            .sales-chart{display:flex;align-items:stretch;gap:12px;min-height:210px;padding:14px 4px 0;overflow-x:auto}
            .sales-chart-column{display:flex;flex:1;min-width:62px;flex-direction:column;align-items:center;justify-content:flex-end;gap:8px;color:var(--muted);font-size:10px;text-align:center}
            .sales-chart-column>span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9px}
            .sales-chart-track{display:flex;width:min(42px,70%);height:130px;align-items:flex-end;overflow:hidden;border-radius:8px;background:var(--bg)}
            .sales-chart-track i{display:block;width:100%;min-height:0;border-radius:7px;background:linear-gradient(180deg,var(--purple),#948af2);transition:height .3s}
            @media(max-width:650px){.global-search-wrapper{width:145px}.global-search-results{width:min(290px,85vw)}.sales-chart{gap:5px}.sales-chart-column{min-width:52px}}
            @media(max-width:650px){.global-search-wrapper{width:145px}.global-search-results{width:min(290px,85vw)}}
        `;
        document.head.appendChild(style);
    }

    /* ---------- تحديث الإضافات ---------- */

    function runEnhancements() {
        if (!window.data) return;
        updateShopBrand();
        addGlobalSearch();
        addThemeButton();
        addDeviceViewSelector();
        addStockNotifications();
        addEnhancementStyles();
        if (window.currentPage === 'settings') renderBrandSettings();
    }

    /* ---------- مراقبة تغيير الصفحات ---------- */

    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(runEnhancements, 100);
        document.querySelectorAll('[data-page]').forEach(button => {
            button.addEventListener('click', () => setTimeout(runEnhancements, 80));
        });

        const pageContent = document.getElementById('pageContent');
        if (pageContent) {
            const observer = new MutationObserver(() => {
                if (window.currentPage === 'settings') renderBrandSettings();
            });
            observer.observe(pageContent, { childList: true, subtree: false });
        }
    });

    /* ---------- مزامنة الاسم والشعار بين النوافذ ---------- */

    window.addEventListener('storage', event => {
        if (event.key === 'matjari_shop_name' || event.key === 'matjari_shop_logo') updateShopBrand();
    });
})();
