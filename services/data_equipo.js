const database = require('../db/dbconf');

/**
 * Obtiene el nombre de un equipo por su ID
 * @param {number} id_equipo - ID del equipo
 * @returns {Promise<object|null>} Datos del equipo o null si no se encuentra
 */
async function get_equipo_by_id(id_equipo) {
  try {
    console.log(`Obteniendo equipo con id: ${id_equipo}...`);
    await database.connect_db_metrica_op();

    const data = await database.db.sequelize.query(`
      SELECT 
        id_equipo,
        nombre
      FROM [DB_MANTPURAHOJA_DEV2].[dbo].[Equipos]
      WHERE id_equipo = ${id_equipo}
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
    console.error("Error al obtener equipo:", error);
    try {
      await database.disconnect_db_metrica_op();
    } catch (disconnectError) {
      console.error("Error al desconectar:", disconnectError);
    }
    throw error;
  }
}

module.exports = {
  get_equipo_by_id,
};

