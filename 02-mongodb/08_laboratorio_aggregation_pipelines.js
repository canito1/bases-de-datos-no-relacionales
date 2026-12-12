const database = db.getSiblingDB("megashop_db");

const salesByDistrict = database.pedidos.aggregate([
  { $match: { estado: "ENTREGADO" } },
  {
    $group: {
      _id: "$ubicacion.distrito",
      pedidos: { $sum: 1 },
      ventas: { $sum: "$total" },
      ticket_promedio: { $avg: "$total" }
    }
  },
  { $sort: { ventas: -1 } }
]).toArray();
print("\n--- Ventas y ticket promedio por distrito ---");
printjson(salesByDistrict);

const topProducts = database.pedidos.aggregate([
  { $match: { estado: "ENTREGADO" } },
  { $unwind: "$items" },
  {
    $group: {
      _id: "$items.producto_id",
      nombre: { $first: "$items.nombre" },
      unidades: { $sum: "$items.cantidad" },
      ingresos: { $sum: "$items.subtotal" },
      comercio_id: { $first: "$comercio_id" }
    }
  },
  {
    $lookup: {
      from: "comercios",
      localField: "comercio_id",
      foreignField: "_id",
      as: "comercio"
    }
  },
  { $unwind: "$comercio" },
  {
    $project: {
      _id: 0,
      producto: "$nombre",
      comercio: "$comercio.nombre",
      unidades: 1,
      ingresos: 1
    }
  },
  { $sort: { ingresos: -1 } },
  { $limit: 5 }
]).toArray();
print("\n--- Cinco productos con mayores ingresos ---");
printjson(topProducts);

const ordersByStatus = database.pedidos.aggregate([
  {
    $group: {
      _id: "$estado",
      pedidos: { $sum: 1 },
      importe_total: { $sum: "$total" }
    }
  },
  { $sort: { pedidos: -1 } }
]).toArray();
print("\n--- Pedidos e importe total por estado ---");
printjson(ordersByStatus);
