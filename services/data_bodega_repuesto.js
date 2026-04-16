const database = require("../db/dbconf");

async function get_all_repuesto_bodegas() {
  try {
    console.log("Obteniendo todas las repuesto_bodegas...");
    await database.connect_db_metrica_op();

    const data = await database.db.sequelize.query(
      `
             SELECT rb.id_repuesto_bodega, rb.id_repuesto, rb.id_bodega, rb.cantidad, r.nombre as 'nombre_repuesto', r.id_softland, b.nombre as 'nombre_bodega' FROM [DB_MANTPURAHOJA_DEV2].[dbo].[Repuesto_bodegas] rb 
             INNER JOIN [DB_MANTPURAHOJA_DEV2].dbo.Repuestos r ON rb.id_repuesto = r.id_repuesto AND r.estado = 1
             INNER JOIN [DB_MANTPURAHOJA_DEV2].dbo.Bodegas b ON rb.id_bodega = b.id_bodega
             GROUP BY rb.id_repuesto_bodega, rb.id_repuesto, rb.id_bodega, rb.cantidad, r.nombre, r.id_softland, b.nombre
             ORDER BY rb.id_repuesto_bodega
            `,
      {
        type: database.db.queryTypes.SELECT,
        raw: true,
      }
    );

    await database.disconnect_db_metrica_op();

    return { repuesto_bodegas: data };
  } catch (error) {
    console.error("Error al obtener las repuesto_bodegas:", error);
    await database.disconnect_db_metrica_op();
    return error;
  }
}

module.exports = {
  get_all_repuesto_bodegas,
};
