const database = require('../db/dbconf')



async function get_data_cliente() {

    try {
        await database.connect_db()

        const data = await database.db.sequelize.query(`
            
                                              
  	                                            SELECT 
                                                cliente as 'cliente',
                                                Tipo_Local as 'tipo_cliente',
                                                Productor as 'productor',
                                                Nom_Etiqueta as 'producto',
                                                DUN as 'dun',
                                                EAN as 'ean',
                                                cant_un as 'unidades',
                                                Cant_Kg as 'kilos',
                                                Umed_Pedido as 'Umed',
												Categoria as 'categoria',
												Cod_Prod_Cli as 'codigo_producto_cliente',
												Tipo_Prod as 'tipo_prod',
                                                [Durabilidad_Dia] as 'durabilidad_dias'
                                                FROM [DATA_OPERACION].[dbo].[Pto_Mpa_Producto_Cliente]
                                                where act = 1 and Productor is not null and Nom_Etiqueta is not null
                                                group by cliente,Tipo_Local,Nom_Etiqueta,Productor,DUN,EAN,cant_un,Cant_Kg,Umed_Pedido,Categoria,Cod_Prod_Cli,Tipo_Prod,Durabilidad_Dia

                                    ` ,
            {
                type: database.db.queryTypes.SELECT,
                raw: true,
            }
        )

        const tipo_cliente = [... new Set(data.map(x => x.tipo_cliente))]
        const _clientes = [... new Set(data.map(x => x.cliente))]
        const productores = [... new Set(data.map(x => x.productor))]
        const productos = [... new Set(data.map(x => x.producto))]
        let clientes = []
        for (const cli of _clientes) {
            if (!productores.includes(cli)) {
                clientes.push(cli)
            }
        }

        await database.disconnect_db()

        return { tipo_cliente, clientes, productores, productos, data }

    } catch (error) {
        return error
    }

}

module.exports = {
    get_data_cliente
}