const database = require('../db/dbconf')



async function get_data_oc(NumOc) {

    try {
        await database.connect_db_ptoazul()

        const data = await database.db.sequelize.query(`
                                        SELECT 
                                                OC.[NumInterOC] as 'numero_interno'
                                                ,[NumOC] as 'numero_oc'
                                                ,[FechaOC]   as 'fecha_oc'
                                                ,AUX.[CodAux] as 'codigo_auxiliar'
                                                ,CCOS.DescCC as 'cliente'
                                                ,AUX.NomAux as 'productor'
                                                ,DETOC.CodProd as 'codigo_producto'
                                                ,DETOC.DetProd as 'detalle_producto'
                                                ,DETOC.Cantidad as 'cantidad'
                                                ,DETOC.FechaEnt as 'fecha_elab'
                                                ,CCOS.DirCcos as 'rut_cliente'                                      
                                            FROM [PUNTOAZUL].[softland].[owordencom] OC
                                            INNER JOIN [PUNTOAZUL].[softland].[owordendet] DETOC
                                            ON DETOC.NumInterOC = OC.NumInterOC
                                            INNER JOIN [PUNTOAZUL].[softland].[cwtauxi] AUX
                                            ON OC.CodAux = AUX.CodAux
                                            INNER JOIN [PUNTOAZUL].[softland].[cwtccos] CCOS
                                            ON DETOC.CodiCC = CCOS.CodiCC
                                            WHERE NumOC = '${NumOc}'
                                            order by FecFinalOC desc

                                    ` ,
            {
                type: database.db.queryTypes.SELECT,
                raw: true,
            }
        )


        await database.disconnect_db_ptoazul()

        return { data }

    } catch (error) {
        return error
    }

}

module.exports = {
    get_data_oc
}