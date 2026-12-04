/**
 * ============================================================================
 * MEGAPSHOP - MONGODB 7.0 SCRIPT 08: LABORATORIO AGGREGATION FRAMEWORK
 * Bases de Datos no Relacionales | Zegel (Ciclo 2026-II)
 * Sesión 06: Pipelines multietapa probados y consistentes con los datos
 * ============================================================================
 */

db = db.getSiblingDB("megashop_db");

print("\n" + "=".repeat(75));
print("📊 MEGAPSHOP - EJECUTANDO LABORATORIO DE AGREGACIÓN ANALÍTICA (SESIÓN 06)");
print("=".repeat(75));

// ============================================================================
// PIPELINE 1: FILTRADO TEMPRANO Y PROYECCIÓN LIMPIA ($match + $project)
// ============================================================================
print("\n--- [PIPELINE 1] Auditoría de Despacho: Pedidos Entregados en Miraflores y San Isidro ---");
const p1Result = db.pedidos.aggregate([
  {
    $match: {
      "ubicacion.distrito": { $in: ["Miraflores", "San Isidro"] },
      "estado": "ENTREGADO"
    }
  },
  {
    $project: {
      _id: 0,
      orden: "$numero_orden",
      cliente: "$cliente_id",
      distrito: "$ubicacion.distrito",
      total_pagado: "$total",
      cantidad_items: { $size: "$items" }
    }
  }
]).toArray();
printjson(p1Result);

// ============================================================================
// PIPELINE 2: TABLERO DE CONTROL DE VENTAS POR DISTRITO ($group + $sort)
// ============================================================================
print("\n--- [PIPELINE 2] Tablero de Control: Facturación y Ticket Promedio por Distrito ---");
const p2Result = db.pedidos.aggregate([
  {
    $group: {
      _id: "$ubicacion.distrito",
      total_facturado: { $sum: "$total" },
      ticket_promedio: { $avg: "$total" },
      cantidad_pedidos: { $sum: 1 },
      metodos_pago: { $addToSet: "$metodo_pago" }
    }
  },
  {
    $sort: { total_facturado: -1 }
  }
]).toArray();
printjson(p2Result);

// ============================================================================
// PIPELINE 3: TOP PRODUCTOS VENDIDOS CON CRUCE DE COMERCIO ($unwind + $lookup + $group)
// ============================================================================
print("\n--- [PIPELINE 3] Ranking Top Productos con Datos del Comercio Emisor ($lookup) ---");
const p3Result = db.pedidos.aggregate([
  { $match: { estado: "ENTREGADO" } },
  { $unwind: "$items" },
  {
    $lookup: {
      from: "comercios",
      localField: "comercio_id",
      foreignField: "_id",
      as: "comercio_info"
    }
  },
  { $unwind: "$comercio_info" },
  {
    $group: {
      _id: "$items.nombre",
      comercio: { $first: "$comercio_info.nombre" },
      categoria: { $first: "$comercio_info.categoria" },
      unidades_vendidas: { $sum: "$items.cantidad" },
      ingresos_totales: { $sum: "$items.subtotal" }
    }
  },
  { $sort: { ingresos_totales: -1 } },
  { $limit: 5 }
]).toArray();
printjson(p3Result);

// ============================================================================
// PIPELINE 4: AGREGACIÓN BIG DATA SOBRE 1,000,000 REGISTROS (pedidos_benchmark)
// ============================================================================
const benchmarkCount = db.pedidos_benchmark.countDocuments();
if (benchmarkCount > 0) {
  print("\n--- [PIPELINE 4] Big Data Analytics sobre " + benchmarkCount.toLocaleString() + " Pedidos ---");
  const t0 = new Date();
  const p4Result = db.pedidos_benchmark.aggregate([
    { $match: { estado: "ENTREGADO" } },
    {
      $group: {
        _id: { distrito: "$ubicacion.distrito", metodo_pago: "$metodo_pago" },
        facturacion_total: { $sum: "$total" },
        ticket_promedio: { $avg: "$total" },
        total_ordenes: { $sum: 1 }
      }
    },
    { $sort: { facturacion_total: -1 } },
    { $limit: 5 }
  ], { allowDiskUse: true }).toArray();
  const duracion = new Date() - t0;

  printjson(p4Result);
  print(`⚡ Procesamiento analítico completado en: ${duracion} ms con { allowDiskUse: true }`);
} else {
  print("\n💡 Para probar Pipeline 4 con Big Data, ejecute antes: load('/scripts/mongodb/04_benchmark_1m_pedidos.js')");
}

print("\n" + "=".repeat(75));
print("✅ LABORATORIO DE AGREGACIÓN FINALIZADO CON ÉXITO");
print("=".repeat(75) + "\n");
