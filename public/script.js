// script.js
document.addEventListener('DOMContentLoaded', () => {
    // Definición de elementos del DOM
    const pages = {
        home: document.getElementById('home-page'),
        login: document.getElementById('login-page'),
        register: document.getElementById('register-page'),
        client: document.getElementById('client-page'),
        admin: document.getElementById('admin-page'),
    };
    const authBtn = document.getElementById('auth-btn');
    const navClientBtn = document.getElementById('nav-client-btn');
    const navAdminBtn = document.getElementById('nav-admin-btn');

    // Formularios
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const orderForm = document.getElementById('order-form');
    const productionForm = document.getElementById('production-form');

    // Listas de productos y carritos
    const productList = document.getElementById('product-list');
    const cartList = document.getElementById('cart-list');
    const cartTotal = document.getElementById('cart-total');
    const clientOrdersList = document.getElementById('client-orders-list');
    const adminOrdersList = document.getElementById('admin-orders-list');
    const adminInventoryList = document.getElementById('admin-inventory-list');
    const productionLogList = document.getElementById('production-log-list');

    // Mensajes
    const messageBoxes = {
        login: document.getElementById('login-message-box'),
        register: document.getElementById('register-message-box'),
        client: document.getElementById('client-message-box'),
        order: document.getElementById('order-message-box'),
        adminOrder: document.getElementById('admin-order-message-box'),
        production: document.getElementById('production-message-box'),
    };

    // Modal
    const statusModal = document.getElementById('status-modal');
    const newStatusSelect = document.getElementById('new-status-select');
    const modalSaveBtn = document.getElementById('modal-save-btn');
    const modalCancelBtn = document.getElementById('modal-cancel-btn');

    // Variables de estado
    let state = {
        token: localStorage.getItem('token') || null,
        role: localStorage.getItem('role') || null,
        userId: localStorage.getItem('userId') || null,
        cart: JSON.parse(localStorage.getItem('cart')) || [],
        products: [],
        currentOrderId: null,
    };

    // Función para mostrar/ocultar páginas
    const showPage = (pageName) => {
        Object.values(pages).forEach(page => page.classList.remove('active'));
        if (pages[pageName]) {
            pages[pageName].classList.add('active');
        }
    };

    // Función para mostrar mensajes
    const showMessage = (box, message, type = 'success') => {
        box.textContent = message;
        box.classList.remove('hidden', 'success-message', 'error-message');
        box.classList.add(`${type}-message`);
        box.classList.remove('hidden');
        setTimeout(() => box.classList.add('hidden'), 5000);
    };

    // Función para actualizar la UI del navegador según el rol
    const updateUI = () => {
        if (state.token && state.role) {
            authBtn.textContent = 'Cerrar Sesión';
            navClientBtn.classList.remove('hidden');
            if (state.role === 'admin') {
                navAdminBtn.classList.remove('hidden');
                showPage('admin');
                fetchAdminData();
            } else {
                navAdminBtn.classList.add('hidden');
                showPage('client');
                fetchProducts();
                fetchClientOrders();
            }
        } else {
            authBtn.textContent = 'Iniciar Sesión';
            navClientBtn.classList.add('hidden');
            navAdminBtn.classList.add('hidden');
            showPage('home');
        }
    };

    // Fetch products
    const fetchProducts = async () => {
        try {
            const response = await fetch('/api/products');
            if (!response.ok) throw new Error('Error al obtener productos.');
            state.products = await response.json();
            renderProducts();
            renderCart();
        } catch (error) {
            showMessage(messageBoxes.client, error.message, 'error');
        }
    };

    // Renderizar productos
    const renderProducts = () => {
        productList.innerHTML = '';
        state.products.forEach(product => {
            const imgPath = product.name === 'Humita de Sal' ? '/images/humita_sal.jpg' :
                            product.name === 'Humita de Dulce' ? '/images/humita_dulce.jpg' :
                            'https://placehold.co/250x192/E5E7EB/6B7280?text=No+Image';

            const card = document.createElement('div');
            card.classList.add('card');
            card.innerHTML = `
                <img src="${imgPath}" alt="${product.name}">
                <div class="card-body">
                    <h3>${product.name}</h3>
                    <p><strong>Precio:</strong> $${product.price.toFixed(2)}</p>
                    <p><strong>Stock:</strong> ${product.stock}</p>
                    <button class="btn btn-primary add-to-cart-btn" data-id="${product._id}">Agregar al Carrito</button>
                </div>
            `;
            productList.appendChild(card);
        });
    };

    // Renderizar carrito
    const renderCart = () => {
        cartList.innerHTML = '';
        let total = 0;
        state.cart.forEach(item => {
            const li = document.createElement('li');
            li.classList.add('cart-item');
            li.innerHTML = `
                <span>${item.name} (x${item.quantity})</span>
                <span>$${(item.price * item.quantity).toFixed(2)}</span>
                <button class="btn btn-danger remove-from-cart-btn" data-id="${item.productId}">X</button>
            `;
            cartList.appendChild(li);
            total += item.price * item.quantity;
        });
        cartTotal.textContent = `$${total.toFixed(2)}`;
        localStorage.setItem('cart', JSON.stringify(state.cart));
    };

    // Añadir al carrito
    const addToCart = (productId) => {
        const product = state.products.find(p => p._id === productId);
        if (product && product.stock > 0) {
            const cartItem = state.cart.find(item => item.productId === productId);
            if (cartItem) {
                cartItem.quantity++;
            } else {
                state.cart.push({
                    productId,
                    name: product.name,
                    price: product.price,
                    quantity: 1,
                });
            }
            renderCart();
        } else {
            showMessage(messageBoxes.client, '¡Producto sin stock!', 'error');
        }
    };

    // Eliminar del carrito
    const removeFromCart = (productId) => {
        state.cart = state.cart.filter(item => item.productId !== productId);
        renderCart();
    };

    // Fetch client orders
    const fetchClientOrders = async () => {
        try {
            const response = await fetch('/api/orders/client', {
                headers: { 'Authorization': `Bearer ${state.token}` }
            });
            if (!response.ok) throw new Error('Error al obtener pedidos.');
            const orders = await response.json();
            renderClientOrders(orders);
        } catch (error) {
            showMessage(messageBoxes.client, error.message, 'error');
        }
    };

    // Render client orders
    const renderClientOrders = (orders) => {
        clientOrdersList.innerHTML = '';
        if (orders.length === 0) {
            clientOrdersList.innerHTML = '<p>No tienes pedidos realizados aún.</p>';
            return;
        }
        orders.forEach(order => {
            const card = document.createElement('div');
            card.classList.add('card');
            card.style.marginBottom = '1rem';
            card.innerHTML = `
                <div class="card-body">
                    <p><strong>Pedido ID:</strong> ${order._id}</p>
                    <p><strong>Fecha:</strong> ${new Date(order.createdAt).toLocaleString()}</p>
                    <p><strong>Estado:</strong> ${order.status}</p>
                    <p><strong>Total:</strong> $${order.total.toFixed(2)}</p>
                </div>
            `;
            clientOrdersList.appendChild(card);
        });
    };

    // Fetch admin data
    const fetchAdminData = async () => {
        try {
            await fetchAdminOrders();
            await fetchAdminInventory();
            await fetchProductionLog();
        } catch (error) {
            showMessage(messageBoxes.adminOrder, error.message, 'error');
        }
    };

    // Fetch admin orders
    const fetchAdminOrders = async () => {
        try {
            const response = await fetch('/api/orders/admin', {
                headers: { 'Authorization': `Bearer ${state.token}` }
            });
            if (!response.ok) throw new Error('Error al obtener pedidos de administrador.');
            const orders = await response.json();
            renderAdminOrders(orders);
        } catch (error) {
            showMessage(messageBoxes.adminOrder, error.message, 'error');
        }
    };

    // Render admin orders
    const renderAdminOrders = (orders) => {
        adminOrdersList.innerHTML = '';
        if (orders.length === 0) {
            adminOrdersList.innerHTML = '<p>No hay pedidos pendientes.</p>';
            return;
        }
        const table = document.createElement('table');
        table.classList.add('table-responsive');
        table.innerHTML = `
            <thead>
                <tr>
                    <th>ID Pedido</th>
                    <th>Cliente</th>
                    <th>Estado</th>
                    <th>Total</th>
                    <th>Acción</th>
                </tr>
            </thead>
            <tbody>
                ${orders.map(order => `
                    <tr data-id="${order._id}" data-status="${order.status}">
                        <td>${order._id.substring(0, 8)}...</td>
                        <td>${order.userId.name} (${order.userId.email})</td>
                        <td>${order.status}</td>
                        <td>$${order.total.toFixed(2)}</td>
                        <td>
                            <button class="btn btn-secondary update-status-btn" data-id="${order._id}">Actualizar</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        `;
        adminOrdersList.appendChild(table);
    };

    // Fetch admin inventory
    const fetchAdminInventory = async () => {
        try {
            const response = await fetch('/api/products');
            if (!response.ok) throw new Error('Error al obtener inventario.');
            const products = await response.json();
            renderAdminInventory(products);
        } catch (error) {
            showMessage(messageBoxes.adminOrder, error.message, 'error');
        }
    };

    // Render admin inventory
    const renderAdminInventory = (products) => {
        adminInventoryList.innerHTML = '';
        products.forEach(product => {
            const card = document.createElement('div');
            card.classList.add('card');
            card.style.flex = '1 1 calc(50% - 1rem)';
            card.style.marginBottom = '1rem';
            card.innerHTML = `
                <div class="card-body">
                    <h3>${product.name}</h3>
                    <p><strong>Stock actual:</strong> ${product.stock}</p>
                </div>
            `;
            adminInventoryList.appendChild(card);
        });
    };

    // Fetch production log
    const fetchProductionLog = async () => {
        try {
            const response = await fetch('/api/production', {
                headers: { 'Authorization': `Bearer ${state.token}` }
            });
            if (!response.ok) throw new Error('Error al obtener historial de producción.');
            const logs = await response.json();
            renderProductionLog(logs);
        } catch (error) {
            showMessage(messageBoxes.production, error.message, 'error');
        }
    };

    // Render production log
    const renderProductionLog = (logs) => {
        productionLogList.innerHTML = '';
        if (logs.length === 0) {
            productionLogList.innerHTML = '<p>No hay registro de producción.</p>';
            return;
        }
        logs.forEach(log => {
            const card = document.createElement('div');
            card.classList.add('card');
            card.style.marginBottom = '0.5rem';
            card.innerHTML = `
                <div class="card-body">
                    <p><strong>Fecha:</strong> ${new Date(log.date).toLocaleDateString()}</p>
                    <p><strong>Humitas de Sal:</strong> ${log.sal}</p>
                    <p><strong>Humitas de Dulce:</strong> ${log.dulce}</p>
                </div>
            `;
            productionLogList.appendChild(card);
        });
    };

    // Event Listeners

    // Navegación
    authBtn.addEventListener('click', () => {
        if (state.token) {
            // Logout
            state.token = null;
            state.role = null;
            state.userId = null;
            state.cart = [];
            localStorage.removeItem('token');
            localStorage.removeItem('role');
            localStorage.removeItem('userId');
            localStorage.removeItem('cart');
            updateUI();
        } else {
            showPage('login');
        }
    });

    navClientBtn.addEventListener('click', () => showPage('client'));
    navAdminBtn.addEventListener('click', () => showPage('admin'));
    document.getElementById('show-login-btn').addEventListener('click', () => showPage('login'));
    document.getElementById('show-register-btn').addEventListener('click', () => showPage('register'));
    document.getElementById('back-to-home-from-login').addEventListener('click', () => showPage('home'));
    document.getElementById('back-to-home-from-register').addEventListener('click', () => showPage('home'));

    // Formularios
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Error al iniciar sesión.');

            state.token = data.token;
            state.role = data.role;
            state.userId = data.userId;
            localStorage.setItem('token', state.token);
            localStorage.setItem('role', state.role);
            localStorage.setItem('userId', state.userId);
            updateUI();
        } catch (error) {
            showMessage(messageBoxes.login, error.message, 'error');
        }
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('register-name').value;
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;
        const role = document.getElementById('register-role').value;

        // Validación de correo electrónico
        const emailRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/;
        if (!emailRegex.test(email)) {
            showMessage(messageBoxes.register, 'Formato de correo electrónico inválido.', 'error');
            return;
        }

        // Validación de contraseña
        const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[a-zA-Z]).{6,}$/;
        if (!passwordRegex.test(password)) {
            showMessage(messageBoxes.register, 'La contraseña debe tener al menos 6 caracteres, incluyendo una letra mayúscula y un número.', 'error');
            return;
        }

        try {
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, role })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Error al registrar.');
            showMessage(messageBoxes.register, data.message, 'success');
            registerForm.reset();
        } catch (error) {
            showMessage(messageBoxes.register, error.message, 'error');
        }
    });

    productList.addEventListener('click', (e) => {
        if (e.target.classList.contains('add-to-cart-btn')) {
            const productId = e.target.dataset.id;
            addToCart(productId);
        }
    });

    cartList.addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-from-cart-btn')) {
            const productId = e.target.dataset.id;
            removeFromCart(productId);
        }
    });

    orderForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (state.cart.length === 0) {
            showMessage(messageBoxes.order, 'El carrito está vacío.', 'error');
            return;
        }

        const customerPhone = document.getElementById('customer-phone').value;
        if (customerPhone.length !== 10) {
            showMessage(messageBoxes.order, 'El número de teléfono debe tener 10 dígitos.', 'error');
            return;
        }

        const customerInfo = {
            name: document.getElementById('customer-name').value,
            phone: customerPhone,
            address: document.getElementById('customer-address').value,
        };
        const items = state.cart.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
        }));

        try {
            const response = await fetch('/api/orders', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${state.token}`
                },
                body: JSON.stringify({ customerInfo, items })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Error al crear el pedido.');

            showMessage(messageBoxes.order, '¡Pedido realizado con éxito!', 'success');
            state.cart = [];
            renderCart();
            orderForm.reset();
            fetchProducts(); // Refresh products to show updated stock
            fetchClientOrders(); // Refresh client orders
        } catch (error) {
            showMessage(messageBoxes.order, error.message, 'error');
        }
    });

    adminOrdersList.addEventListener('click', (e) => {
        if (e.target.classList.contains('update-status-btn')) {
            const orderId = e.target.dataset.id;
            const row = e.target.closest('tr');
            const currentStatus = row.dataset.status;
            
            state.currentOrderId = orderId;
            document.getElementById('modal-current-status').textContent = currentStatus;
            newStatusSelect.value = currentStatus;
            statusModal.classList.remove('hidden');
        }
    });
    
    modalCancelBtn.addEventListener('click', () => {
        statusModal.classList.add('hidden');
        state.currentOrderId = null;
    });

    modalSaveBtn.addEventListener('click', async () => {
        const newStatus = newStatusSelect.value;
        const orderId = state.currentOrderId;
        
        try {
            const response = await fetch(`/api/orders/${orderId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${state.token}`
                },
                body: JSON.stringify({ status: newStatus })
            });

            if (!response.ok) throw new Error('Error al actualizar el estado.');
            
            showMessage(messageBoxes.adminOrder, 'Estado del pedido actualizado.', 'success');
            statusModal.classList.add('hidden');
            fetchAdminOrders();
        } catch (error) {
            showMessage(messageBoxes.adminOrder, error.message, 'error');
        }
    });

    productionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const sal = parseInt(document.getElementById('sal-quantity').value, 10) || 0;
        const dulce = parseInt(document.getElementById('dulce-quantity').value, 10) || 0;

        if (sal <= 0 && dulce <= 0) {
            showMessage(messageBoxes.production, 'Ingresa una cantidad válida.', 'error');
            return;
        }

        try {
            const response = await fetch('/api/production', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${state.token}`
                },
                body: JSON.stringify({ sal, dulce })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Error al registrar producción.');

            showMessage(messageBoxes.production, 'Producción registrada con éxito.', 'success');
            productionForm.reset();
            fetchAdminData();
        } catch (error) {
            showMessage(messageBoxes.production, error.message, 'error');
        }
    });

    // Initial load
    updateUI();
});
