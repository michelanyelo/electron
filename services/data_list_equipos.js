const database = require('../db/dbconf');

/**
 * Obtiene la lista de todos los equipos
 * @returns {Promise<Array>} Lista de equipos con id_equipo y nombre
 */
async function get_all_equipos() {
  try {
    console.log('Obteniendo lista de equipos...');
    await database.connect_db_metrica_op();

    const data = await database.db.sequelize.query(`
      SELECT 
        id_equipo,
        nombre
      FROM [DB_MANTPURAHOJA_DEV2].[dbo].[Equipos]
      WHERE estado = 1
      ORDER BY nombre ASC
    `, {
      type: database.db.queryTypes.SELECT,
      raw: true,
    });

    await database.disconnect_db_metrica_op();

    return data || [];
  } catch (error) {
    console.error("Error al obtener equipos:", error);
    try {
      await database.disconnect_db_metrica_op();
    } catch (disconnectError) {
      console.error("Error al desconectar:", disconnectError);
    }
    throw error;
  }
}

module.exports = {
  get_all_equipos,
};

