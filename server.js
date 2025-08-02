// server.js
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = 'mongodb://localhost:27017/humitasDB'; // Cambiar por tu URI de MongoDB
const JWT_SECRET = 'your_jwt_secret'; // ¡Cambia esto por una cadena segura!

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Conexión a MongoDB
mongoose.connect(MONGO_URI)
  .then(() => console.log('Conectado a MongoDB...'))
  .catch(err => console.error('No se pudo conectar a MongoDB...', err));

// Esquemas y Modelos de Mongoose
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['client', 'admin'], default: 'client' },
});

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  stock: { type: Number, default: 0 },
});

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  customerInfo: {
    name: String,
    phone: String,
    address: String,
  },
  items: [{
    productId: mongoose.Schema.Types.ObjectId,
    name: String,
    price: Number,
    quantity: Number,
  }],
  total: Number,
  status: { type: String, enum: ['Pendiente', 'En Preparación', 'Entregado'], default: 'Pendiente' },
  createdAt: { type: Date, default: Date.now },
});

const productionSchema = new mongoose.Schema({
  date: { type: Date, default: Date.now },
  sal: Number,
  dulce: Number,
});

const User = mongoose.model('User', userSchema);
const Product = mongoose.model('Product', productSchema);
const Order = mongoose.model('Order', orderSchema);
const Production = mongoose.model('Production', productionSchema);

// Inicializar datos si no existen
const initializeData = async () => {
  try {
    const productCount = await Product.countDocuments();
    if (productCount === 0) {
      await Product.insertMany([
        { 
          name: 'Humita de Sal', 
          price: 1.50, 
          stock: 100
        },
        { 
          name: 'Humita de Dulce', 
          price: 1.60, 
          stock: 80
        },
      ]);
      console.log('Productos inicializados.');
    }
    
    const adminUser = await User.findOne({ email: 'admin@humitas.com' });
    if (!adminUser) {
      const hashedPassword = await bcrypt.hash('adminpassword', 10);
      await User.create({
          name: 'Administrador',
          email: 'admin@humitas.com',
          password: hashedPassword,
          role: 'admin'
      });
      console.log('Usuario administrador creado: admin@humitas.com / adminpassword');
    }
  } catch (err) {
    console.error('Error al inicializar datos:', err);
  }
};
initializeData();

// Middleware de autenticación con JWT
const authMiddleware = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).send({ error: 'Acceso denegado. No se proporcionó token.' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).send({ error: 'Token inválido.' });
  }
};

const adminMiddleware = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send({ error: 'Acceso denegado. Se requiere rol de administrador.' });
  }
  next();
};

// Rutas API
app.post('/api/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ name, email, password: hashedPassword, role });
    await user.save();
    res.status(201).send({ message: 'Usuario registrado con éxito.' });
  } catch (err) {
    res.status(400).send({ error: 'Error al registrar el usuario.' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).send({ error: 'Credenciales inválidas.' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).send({ error: 'Credenciales inválidas.' });
    }
    const token = jwt.sign({ userId: user._id, role: user.role }, JWT_SECRET, { expiresIn: '1h' });
    res.send({ token, role: user.role, userId: user._id });
  } catch (err) {
    res.status(500).send({ error: 'Error en el servidor.' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const products = await Product.find();
    res.send(products);
  } catch (err) {
    res.status(500).send({ error: 'Error al obtener productos.' });
  }
});

app.post('/api/orders', authMiddleware, async (req, res) => {
  try {
    const { customerInfo, items } = req.body;
    const productIds = items.map(item => item.productId);
    const products = await Product.find({ '_id': { $in: productIds } });

    const newOrderItems = [];
    let total = 0;

    for (const item of items) {
      const product = products.find(p => p._id.toString() === item.productId);
      if (!product || product.stock < item.quantity) {
        return res.status(400).send({ error: `Stock insuficiente para ${product.name}.` });
      }
      product.stock -= item.quantity;
      await product.save();

      newOrderItems.push({
        productId: product._id,
        name: product.name,
        price: product.price,
        quantity: item.quantity,
      });
      total += product.price * item.quantity;
    }

    const order = new Order({
      userId: req.user.userId,
      customerInfo,
      items: newOrderItems,
      total,
    });
    await order.save();
    res.status(201).send(order);
  } catch (err) {
    res.status(500).send({ error: 'Error al crear el pedido.' });
  }
});

app.get('/api/orders/client', authMiddleware, async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user.userId });
    res.send(orders);
  } catch (err) {
    res.status(500).send({ error: 'Error al obtener los pedidos del cliente.' });
  }
});

app.get('/api/orders/admin', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const orders = await Order.find().populate('userId', 'name email');
    res.send(orders);
  } catch (err) {
    res.status(500).send({ error: 'Error al obtener los pedidos del administrador.' });
  }
});

app.patch('/api/orders/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!order) {
      return res.status(404).send({ error: 'Pedido no encontrado.' });
    }
    res.send(order);
  } catch (err) {
    res.status(500).send({ error: 'Error al actualizar el estado del pedido.' });
  }
});

app.post('/api/production', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { sal, dulce } = req.body;
    const production = new Production({ sal, dulce });
    await production.save();

    // Actualizar stock de productos
    await Product.updateOne({ name: 'Humita de Sal' }, { $inc: { stock: sal } });
    await Product.updateOne({ name: 'Humita de Dulce' }, { $inc: { stock: dulce } });

    res.status(201).send(production);
  } catch (err) {
    res.status(500).send({ error: 'Error al registrar la producción.' });
  }
});

app.get('/api/production', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const production = await Production.find().sort({ date: -1 });
    res.send(production);
  } catch (err) {
    res.status(500).send({ error: 'Error al obtener el historial de producción.' });
  }
});

// Ruta principal para servir index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Iniciar el servidor
app.listen(PORT, () => {
  console.log(`Servidor iniciado en http://localhost:${PORT}`);
});
