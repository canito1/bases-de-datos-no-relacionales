/**
 * ============================================================================
 * MEGAPSHOP - MONGODB 7.0 SEED DATASET GENERATOR
 * Bases de Datos no Relacionales | Zegel (Ciclo 2026-II)
 * Genera comercios, catálogo de productos y pedidos distribuidos consistentes
 * con los esquemas y las consultas de clase de las Sesiones 05 y 06.
 * ============================================================================
 */

db = db.getSiblingDB("megashop_db");

print("--- Insertando datos semilla en MegaShop ---");

// Limpiar datos anteriores para inserción limpia
db.pedidos.deleteMany({});
db.productos.deleteMany({});
db.comercios.deleteMany({});
db.clientes.deleteMany({});

// ============================================================================
// INSERTAR CLIENTES
// ============================================================================
const clientesDocs = [];
const distritosClientes = ["Miraflores", "San Isidro", "Surco", "Barranco", "La Molina"];
for (let i = 9901; i <= 9940; i++) {
  clientesDocs.push({
    cliente_id: `CLI-${i}`,
    nombre: `Cliente MegaShop ${i}`,
    email: `cliente.${i}@megashop.pe`,
    telefono: `999${String(i).slice(-6)}`,
    distrito: distritosClientes[(i - 9901) % distritosClientes.length],
    activo: true
  });
}
db.clientes.insertMany(clientesDocs, { ordered: false });
print(`✅ ${clientesDocs.length} clientes insertados.`);

// ============================================================================
// 1. INSERTAR COMERCIOS
// ============================================================================
const r1 = db.comercios.insertOne({
  nombre: "Burger Master Gourmet",
  categoria: "Restaurante",
  ruc: "20123456789",
  direccion: { distrito: "Miraflores", ciudad: "Lima", coordenadas: [-12.1215, -77.0305] },
  activo: true
});

const r2 = db.comercios.insertOne({
  nombre: "SuperMarket Express",
  categoria: "Supermercado",
  ruc: "20987654321",
  direccion: { distrito: "San Isidro", ciudad: "Lima", coordenadas: [-12.0975, -77.0360] },
  activo: true
});

const r3 = db.comercios.insertOne({
  nombre: "PharmaSalud 24h",
  categoria: "Farmacia",
  ruc: "20555666777",
  direccion: { distrito: "Surco", ciudad: "Lima", coordenadas: [-12.1450, -76.9950] },
  activo: true
});

const r4 = db.comercios.insertOne({
  nombre: "Polleria Criolla Real",
  categoria: "Restaurante",
  ruc: "20888999111",
  direccion: { distrito: "Miraflores", ciudad: "Lima", coordenadas: [-12.1220, -77.0310] },
  activo: true
});

const c1_id = r1.insertedId;
const c2_id = r2.insertedId;
const c3_id = r3.insertedId;
const c4_id = r4.insertedId;

print("✅ 4 comercios insertados.");

// ============================================================================
// 2. INSERTAR CATÁLOGO DE PRODUCTOS
// ============================================================================
const prodDocs = [
  // Burger Master Gourmet (c1)
  { comercio_id: c1_id, sku: "BM-001", nombre: "Hamburguesa Doble Angus", precio: 34.50, stock: NumberInt(50), especificaciones: { calorias: 850, tipo_carne: "Angus" }, tags: ["hamburguesa", "gourmet", "angus"] },
  { comercio_id: c1_id, sku: "BM-002", nombre: "Papas Rusticas con Queso Cheddar", precio: 16.00, stock: NumberInt(80), especificaciones: { porcion: "Grande" }, tags: ["papas", "sides"] },
  { comercio_id: c1_id, sku: "BM-003", nombre: "Gaseosa Artesanal 500ml", precio: 8.50, stock: NumberInt(120), especificaciones: { sabor: "Maracuya" }, tags: ["bebidas", "artesanal"] },
  
  // Pollería Criolla Real (c4)
  { comercio_id: c4_id, sku: "PO-001", nombre: "1/4 Pollo a la Brasa con Papas y Ensalada", precio: 24.50, stock: NumberInt(40), especificaciones: { guarnicion: "Papas fritas", bebida_incluida: false }, tags: ["pollo", "brasas", "menu-ejecutivo"] },
  { comercio_id: c4_id, sku: "PO-002", nombre: "Jarra Chicha Morada Casera 1L", precio: 12.00, stock: NumberInt(60), especificaciones: { presentacion: "Jarra 1L" }, tags: ["bebidas", "artesanal"] },

  // SuperMarket Express (c2)
  { comercio_id: c2_id, sku: "SM-101", nombre: "Pack Leche Entera 1L x6", precio: 28.90, stock: NumberInt(200), especificaciones: { volumen_total: "6L" }, tags: ["lacteos", "desayuno"] },
  { comercio_id: c2_id, sku: "SM-102", nombre: "Aceite de Oliva Extra Virgen 500ml", precio: 32.00, stock: NumberInt(45), especificaciones: { origen: "Espana" }, tags: ["abarrotes", "gourmet"] },

  // PharmaSalud 24h (c3)
  { comercio_id: c3_id, sku: "PH-201", nombre: "Paracetamol 500mg (Caja 100 tab)", precio: 12.50, stock: NumberInt(300), especificaciones: { laboratorio: "Genfar" }, tags: ["medicamentos", "analgesicos"] },
  { comercio_id: c3_id, sku: "PH-202", nombre: "Bloqueador Solar SPF 50+ 200ml", precio: 68.00, stock: NumberInt(60), especificaciones: { proteccion: "UVA/UVB" }, tags: ["cuidado-personal"] }
];

const insertedProds = db.productos.insertMany(prodDocs);
print(`✅ ${prodDocs.length} productos insertados en catálogo.`);

// Mapear IDs para relacionar en pedidos
const p_bm001 = insertedProds.insertedIds[0];
const p_bm002 = insertedProds.insertedIds[1];
const p_bm003 = insertedProds.insertedIds[2];
const p_po001 = insertedProds.insertedIds[3];
const p_po002 = insertedProds.insertedIds[4];
const p_sm101 = insertedProds.insertedIds[5];
const p_sm102 = insertedProds.insertedIds[6];
const p_ph201 = insertedProds.insertedIds[7];
const p_ph202 = insertedProds.insertedIds[8];

// ============================================================================
// 3. INSERTAR PEDIDOS DE PRUEBA (Con ubicacion.distrito y campos estandar)
// ============================================================================
db.pedidos.insertMany([
  {
    numero_orden: "ORD-2026-0001",
    cliente_id: "CLI-9901",
    comercio_id: c1_id,
    ubicacion: { distrito: "Miraflores", ciudad: "Lima", direccion: "Av. Larco 456" },
    items: [
      { producto_id: p_bm001, nombre: "Hamburguesa Doble Angus", cantidad: NumberInt(2), precio_unitario: 34.50, subtotal: 69.00 },
      { producto_id: p_bm002, nombre: "Papas Rusticas con Queso Cheddar", cantidad: NumberInt(1), precio_unitario: 16.00, subtotal: 16.00 }
    ],
    total: 85.00,
    estado: "ENTREGADO",
    metodo_pago: "TARJETA",
    fecha_creacion: new Date("2026-08-10T19:30:00Z"),
    fecha_entrega: new Date("2026-08-10T20:15:00Z")
  },
  {
    numero_orden: "ORD-2026-0002",
    cliente_id: "CLI-9902",
    comercio_id: c1_id,
    ubicacion: { distrito: "Miraflores", ciudad: "Lima", direccion: "Calle Berlin 220" },
    items: [
      { producto_id: p_bm001, nombre: "Hamburguesa Doble Angus", cantidad: NumberInt(1), precio_unitario: 34.50, subtotal: 34.50 },
      { producto_id: p_bm003, nombre: "Gaseosa Artesanal 500ml", cantidad: NumberInt(2), precio_unitario: 8.50, subtotal: 17.00 }
    ],
    total: 51.50,
    estado: "EN_CAMINO",
    metodo_pago: "YAPE_PLIN",
    fecha_creacion: new Date("2026-08-11T13:15:00Z")
  },
  {
    numero_orden: "ORD-2026-0003",
    cliente_id: "CLI-9903",
    comercio_id: c4_id,
    ubicacion: { distrito: "Miraflores", ciudad: "Lima", direccion: "Av. Pardo 890" },
    items: [
      { producto_id: p_po001, nombre: "1/4 Pollo a la Brasa con Papas y Ensalada", cantidad: NumberInt(2), precio_unitario: 24.50, subtotal: 49.00 },
      { producto_id: p_po002, nombre: "Jarra Chicha Morada Casera 1L", cantidad: NumberInt(1), precio_unitario: 12.00, subtotal: 12.00 }
    ],
    total: 61.00,
    estado: "PENDIENTE",
    metodo_pago: "TARJETA",
    fecha_creacion: new Date("2026-08-11T14:00:00Z")
  },
  {
    numero_orden: "ORD-2026-0004",
    cliente_id: "CLI-9904",
    comercio_id: c2_id,
    ubicacion: { distrito: "San Isidro", ciudad: "Lima", direccion: "Av. Conquistadores 780" },
    items: [
      { producto_id: p_sm101, nombre: "Pack Leche Entera 1L x6", cantidad: NumberInt(1), precio_unitario: 28.90, subtotal: 28.90 },
      { producto_id: p_sm102, nombre: "Aceite de Oliva Extra Virgen 500ml", cantidad: NumberInt(1), precio_unitario: 32.00, subtotal: 32.00 }
    ],
    total: 60.90,
    estado: "PENDIENTE",
    metodo_pago: "TARJETA",
    fecha_creacion: new Date("2026-08-11T14:10:00Z")
  },
  {
    numero_orden: "ORD-2026-0005",
    cliente_id: "CLI-9905",
    comercio_id: c3_id,
    ubicacion: { distrito: "Surco", ciudad: "Lima", direccion: "Av. Benavides 4500" },
    items: [
      { producto_id: p_ph202, nombre: "Bloqueador Solar SPF 50+ 200ml", cantidad: NumberInt(1), precio_unitario: 68.00, subtotal: 68.00 }
    ],
    total: 68.00,
    estado: "ENTREGADO",
    metodo_pago: "YAPE_PLIN",
    fecha_creacion: new Date("2026-08-11T10:00:00Z"),
    fecha_entrega: new Date("2026-08-11T10:45:00Z")
  },
  {
    numero_orden: "ORD-2026-0006",
    cliente_id: "CLI-9906",
    comercio_id: c1_id,
    ubicacion: { distrito: "San Isidro", ciudad: "Lima", direccion: "Calle Las Begonias 340" },
    items: [
      { producto_id: p_bm001, nombre: "Hamburguesa Doble Angus", cantidad: NumberInt(3), precio_unitario: 34.50, subtotal: 103.50 }
    ],
    total: 103.50,
    estado: "ENTREGADO",
    metodo_pago: "TARJETA",
    fecha_creacion: new Date("2026-08-11T12:00:00Z"),
    fecha_entrega: new Date("2026-08-11T12:50:00Z")
  }
]);

print("✅ 6 pedidos base insertados con distritos y estados balanceados.");

// Generar volumen adicional para cumplir el mínimo práctico de 200 registros.
const distritos = ["Miraflores", "San Isidro", "Surco", "Barranco", "La Molina"];
const estados = ["PENDIENTE", "CONFIRMADO", "EN_PREPARACION", "EN_CAMINO", "ENTREGADO"];
const pagos = ["TARJETA", "YAPE_PLIN", "EFECTIVO"];
const comercios = [
  { id: c1_id, productos: [p_bm001, p_bm002, p_bm003] },
  { id: c2_id, productos: [p_sm101, p_sm102] },
  { id: c3_id, productos: [p_ph201, p_ph202] },
  { id: c4_id, productos: [p_po001, p_po002] }
];
const nombresPorProducto = {
  [p_bm001.toString()]: "Hamburguesa Doble Angus",
  [p_bm002.toString()]: "Papas Rusticas con Queso Cheddar",
  [p_bm003.toString()]: "Gaseosa Artesanal 500ml",
  [p_po001.toString()]: "1/4 Pollo a la Brasa con Papas y Ensalada",
  [p_po002.toString()]: "Jarra Chicha Morada Casera 1L",
  [p_sm101.toString()]: "Pack Leche Entera 1L x6",
  [p_sm102.toString()]: "Aceite de Oliva Extra Virgen 500ml",
  [p_ph201.toString()]: "Paracetamol 500mg (Caja 100 tab)",
  [p_ph202.toString()]: "Bloqueador Solar SPF 50+ 200ml"
};
const preciosPorProducto = {
  [p_bm001.toString()]: 34.50,
  [p_bm002.toString()]: 16.00,
  [p_bm003.toString()]: 8.50,
  [p_po001.toString()]: 24.50,
  [p_po002.toString()]: 12.00,
  [p_sm101.toString()]: 28.90,
  [p_sm102.toString()]: 32.00,
  [p_ph201.toString()]: 12.50,
  [p_ph202.toString()]: 68.00
};

const pedidosAdicionales = [];
for (let i = 7; i <= 210; i++) {
  const comercio = comercios[(i - 7) % comercios.length];
  const productoId = comercio.productos[(i - 7) % comercio.productos.length];
  const productoKey = productoId.toString();
  const cantidad = NumberInt((i % 3) + 1);
  const precioUnitario = preciosPorProducto[productoKey];
  const subtotal = Math.round(precioUnitario * cantidad * 100) / 100;
  const distrito = distritos[(i * 3) % distritos.length];
  const estado = estados[(i * 7) % estados.length];

  pedidosAdicionales.push({
    numero_orden: `ORD-2026-${String(i).padStart(4, "0")}`,
    cliente_id: `CLI-${String(9900 + ((i - 7) % 40) + 1)}`,
    comercio_id: comercio.id,
    ubicacion: {
      distrito: distrito,
      ciudad: "Lima",
      direccion: `Av. Prueba ${100 + i}`
    },
    items: [{
      producto_id: productoId,
      nombre: nombresPorProducto[productoKey],
      cantidad: cantidad,
      precio_unitario: precioUnitario,
      subtotal: subtotal
    }],
    total: subtotal,
    estado: estado,
    metodo_pago: pagos[i % pagos.length],
    fecha_creacion: new Date(`2026-09-${String((i % 28) + 1).padStart(2, "0")}T${String(8 + (i % 12)).padStart(2, "0")}:00:00Z`)
  });
}

db.pedidos.insertMany(pedidosAdicionales, { ordered: false });
print(`✅ ${pedidosAdicionales.length} pedidos adicionales insertados.`);
print(`✅ Dataset MongoDB listo: ${db.pedidos.countDocuments()} pedidos en total.`);
print("--- SEED DATASET COMPLETADO CON ÉXITO ---");
