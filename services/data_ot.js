const database = require('../db/dbconf');

/**
 * Obtiene el nombre de una orden de trabajo por su ID
 * @param {number} id_ot - ID de la orden de trabajo
 * @returns {Promise<string|null>} Nombre de la OT o null si no se encuentra
 */
async function get_ot_by_id(id_ot) {
  try {
    console.log(`Obteniendo OT con id: ${id_ot}...`);
    await database.connect_db_metrica_op();

    const data = await database.db.sequelize.query(`
      SELECT 
        id_ot,
        nombre_ot,
        numero_ot
      FROM [DB_MANTPURAHOJA_DEV2].[dbo].[Orden_trabajos]
      WHERE id_ot = ${id_ot}
    `, {
      type: database.db.queryTypes.SELECT,
      raw: true,
    });

    await database.disconnect_db_metrica_op();

    if (data && data.length > 0) {
      return data[0];
    } else {
      return null;
    }
  } catch (error) {
    console.error("Error al obtener OT:", error);
    try {
      await database.disconnect_db_metrica_op();
    } catch (disconnectError) {
      console.error("Error al desconectar:", disconnectError);
    }
    throw error;
  }
}

module.exports = {
  get_ot_by_id,
};

