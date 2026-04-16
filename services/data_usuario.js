const database = require('../db/dbconf');

async function get_usuario_by_id(id_usuario) {
  try {
    console.log(`Obteniendo usuario con id: ${id_usuario}...`);
    await database.connect_db_metrica_op();

    const data = await database.db.sequelize.query(`
      SELECT 
        id_usuario,
        nombre,
        apellido,
        username,
        correo,
        rol_name
      FROM [DB_MANTPURAHOJA_DEV2].[dbo].[Usuarios]
      WHERE id_usuario = ${id_usuario}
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
    console.error("Error al obtener usuario:", error);
    try {
      await database.disconnect_db_metrica_op();
    } catch (disconnectError) {
      console.error("Error al desconectar:", disconnectError);
    }
    throw error;
  }
}

module.exports = {
  get_usuario_by_id,
};

