const database = require('../db/dbconf')



async function get_data_productor() {

    try {
        await database.connect_db()

        const data = await database.db.sequelize.query(`
            
                                                SELECT          
                                                Productor as 'productor',
                                                Nom_Etiqueta as 'producto',       
                                                Cod_Productor as 'codigo_productor',
                                                Cod_Prod_Pto as 'codigo_producto_productor'
                                                FROM [DATA_OPERACION].[dbo].[Pto_Mpa_Producto_Cliente]
                                                where act = 1 and Productor is not null and Nom_Etiqueta is not null and Nom_Etiqueta <> ''
                                                group by Nom_Etiqueta,Productor,Cod_Productor,Cod_Prod_Pto

                                    ` ,
            {
                type: database.db.queryTypes.SELECT,
                raw: true,
            }
        )

        const nombre_productores = [... new Set(data.map(x => x.productor))]
        let productores = []
        for (const nombre_proctor of nombre_productores) {
            productores.push({ nombre: nombre_proctor, codigo_productor: data.find(x => x.productor == nombre_proctor).codigo_productor })
        }

        await database.disconnect_db()


        return { productores, data }

    } catch (error) {
        return error
    }

}

module.exports = {
    get_data_productor
}