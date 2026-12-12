const database = db.getSiblingDB("megashop_db");

const recentOrders = database.pedidos.find(
  { cliente_id: "CLI-9901" },
  { _id: 0, numero_orden: 1, estado: 1, total: 1, fecha_creacion: 1 }
).sort({ fecha_creacion: -1 }).limit(5).toArray();

const expensiveProducts = database.productos.find(
  { precio: { $gt: 25 } },
  { _id: 0, sku: 1, nombre: 1, precio: 1, stock: 1 }
).sort({ precio: -1 }).toArray();

const septemberOrders = database.pedidos.find(
  {
    fecha_creacion: {
      $gte: new Date("2026-09-01T00:00:00Z"),
      $lt: new Date("2026-10-01T00:00:00Z")
    }
  },
  { _id: 0, numero_orden: 1, cliente_id: 1, estado: 1, fecha_creacion: 1 }
).sort({ fecha_creacion: 1 }).limit(10).toArray();

const matchingOrders = database.pedidos.find(
  { items: { $elemMatch: { precio_unitario: { $gte: 30 }, cantidad: { $gte: 1 } } } },
  { _id: 0, numero_orden: 1, estado: 1, items: 1 }
).limit(10).toArray();

print("\n--- Consultas avanzadas ---");
print("Pedidos recientes del cliente CLI-9901:");
printjson(recentOrders);
print("Productos con precio mayor a 25:");
printjson(expensiveProducts);
print("Pedidos creados en septiembre de 2026:");
printjson(septemberOrders);
print("Pedidos con ítems que cumplen ambas condiciones:");
printjson(matchingOrders);

const demoOrderNumber = "ORD-DEMO-CRUD-001";
const demoMarker = "03_consultas_crud_avanzadas";

const previousDemoOrder = database.pedidos.deleteOne({
  numero_orden: demoOrderNumber,
  demo_script: demoMarker
});
print("\n--- Operaciones CRUD de demostración ---");
print("Pedidos de demostración anteriores eliminados:");
printjson({ deletedCount: previousDemoOrder.deletedCount });

const cliente = database.clientes.findOne({ cliente_id: "CLI-9901" });
const producto = database.productos.findOne({ sku: "BM-001" });
if (!cliente || !producto) {
  throw new Error("Faltan datos base. Ejecuta primero 02_seed_catalogo_pedidos.js.");
}

const createdDemoOrder = database.pedidos.insertOne({
  numero_orden: demoOrderNumber,
  cliente_id: cliente.cliente_id,
  comercio_id: producto.comercio_id,
  ubicacion: { distrito: "Miraflores", ciudad: "Lima", direccion: "Pedido de demostracion" },
  items: [{
    producto_id: producto._id,
    nombre: producto.nombre,
    cantidad: NumberInt(1),
    precio_unitario: producto.precio,
    subtotal: producto.precio
  }],
  total: producto.precio,
  estado: "PENDIENTE",
  metodo_pago: "EFECTIVO",
  fecha_creacion: new Date(),
  demo_script: demoMarker
});
print("Pedido de demostración insertado:");
printjson(database.pedidos.findOne({
  numero_orden: demoOrderNumber,
  demo_script: demoMarker
}));

const updatedDemoOrder = database.pedidos.updateOne(
  { numero_orden: demoOrderNumber, demo_script: demoMarker },
  {
    $set: { estado: "CANCELADO" },
    $inc: { total: 1 },
    $push: { historial_estados: "CANCELADO" }
  }
);
print("Resultado de la actualización:");
printjson({
  matchedCount: updatedDemoOrder.matchedCount,
  modifiedCount: updatedDemoOrder.modifiedCount
});

const removedDemoOrder = database.pedidos.deleteOne({
  numero_orden: demoOrderNumber,
  demo_script: demoMarker,
  estado: "CANCELADO"
});
print("Resultado de la eliminación del pedido de demostración:");
printjson({ deletedCount: removedDemoOrder.deletedCount });
