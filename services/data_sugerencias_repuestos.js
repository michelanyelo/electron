const database = require('../db/dbconf');

/**
 * Obtiene sugerencias de repuestos basadas en histórico de órdenes de trabajo
 * Busca en todos los id_ot asociados al id_equipo
 * @param {number} id_equipo - ID del equipo (hardcodeado = 242)
 * @returns {Promise<Array>} Lista de repuestos sugeridos con id_repuesto, nombre y frecuencia
 */
async function get_sugerencias_repuestos(id_equipo) {
  try {
    await database.connect_db_metrica_op();

    // Paso 1: Buscar todos los id_ot asociados al id_equipo en Orden_trabajos
    // Paso 2: Buscar repuestos en Ot_repuestos para todos esos id_ot
    // Paso 3: Obtener nombres desde Repuestos
    // DISTINCT para asegurar que cada id_repuesto aparezca solo una vez
    const repuestosQuery = `
      SELECT DISTINCT
        r.id_repuesto,
        r.nombre as nombre_repuesto,
        COUNT(orp.id_repuesto) as frecuencia
      FROM [DB_MANTPURAHOJA_DEV2].[dbo].[Orden_trabajos] ot
      INNER JOIN [DB_MANTPURAHOJA_DEV2].[dbo].[Ot_repuestos] orp 
        ON ot.id_ot = orp.id_ot
      INNER JOIN [DB_MANTPURAHOJA_DEV2].[dbo].[Repuestos] r 
        ON orp.id_repuesto = r.id_repuesto
      WHERE ot.id_equipo = ${id_equipo}
      GROUP BY r.id_repuesto, r.nombre
      ORDER BY frecuencia DESC
    `;

    const repuestos = await database.db.sequelize.query(repuestosQuery, {
      type: database.db.queryTypes.SELECT,
      raw: true,
    });

    await database.disconnect_db_metrica_op();

    return repuestos;
  } catch (error) {
    try {
      await database.disconnect_db_metrica_op();
    } catch (disconnectError) {
      // Silenciar error de desconexión
    }
    throw error;
  }
}

module.exports = {
  get_sugerencias_repuestos,
};

