/**
 * Ejemplos del Aggregation Framework con el dataset de MegaShop.
 * Ejecutar con mongosh después de cargar los datos.
 */

db = db.getSiblingDB("megashop_db");

print("\n[1] Pedidos entregados por distrito");
printjson(db.pedidos.aggregate([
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
]).toArray());

print("\n[2] Productos mas vendidos en pedidos entregados");
printjson(db.pedidos.aggregate([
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
]).toArray());

print("\n[3] Cantidad de pedidos e importe por estado");
printjson(db.pedidos.aggregate([
  {
    $group: {
      _id: "$estado",
      pedidos: { $sum: 1 },
      importe_total: { $sum: "$total" }
    }
  },
  { $sort: { pedidos: -1 } }
]).toArray());
