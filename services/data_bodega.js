const database = require('../db/dbconf')

async function get_all_bodegas() {
    try {
        console.log("Obteniendo todas las bodegas...")
        await database.connect_db_metrica_op()

        const data = await database.db.sequelize.query(`
            SELECT id_bodega, nombre FROM [DB_MANTPURAHOJA_DEV2].[dbo].[Bodegas]
        `, {
            type: database.db.queryTypes.SELECT,
            raw: true,
        })

        await database.disconnect_db_metrica_op()

        return { bodegas: data }
    } catch (error) {
        console.error("Error al obtener las bodegas:", error)
        await database.disconnect_db_metrica_op()
        return error
    }
}

module.exports = {
    get_all_bodegas
}